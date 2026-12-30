use crate::{audit, Client, Result, Store, Tx};
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub username: String,
    pub password_hash: String,
    pub status: String,
    pub role: String,
    pub auth_version: i32,
    pub email_verified: bool,
}

macro_rules! select_user {
    ($tail:literal) => {
        concat!(
            "select id, email, username, password_hash, status, role, auth_version, ",
            "email_verified_at is not null as email_verified from iam.users where ",
            $tail
        )
    };
}

#[derive(Debug, Clone, Copy)]
pub enum Purpose {
    VerifyEmail,
    ResetPassword,
}

impl Purpose {
    fn name(self) -> &'static str {
        match self {
            Purpose::VerifyEmail => "verify_email",
            Purpose::ResetPassword => "reset_password",
        }
    }
}

#[derive(Debug, PartialEq)]
pub enum Registered {
    Created(Uuid),
    EmailExists,
}

impl Store {
    pub async fn register(
        &self,
        email: &str,
        username: &str,
        password_hash: &str,
        client: &Client,
    ) -> Result<Registered> {
        let id = Uuid::new_v4();
        let mut tx = self.pool.begin().await?;
        let inserted = sqlx::query(
            "insert into iam.users (id, email, username, password_hash) values ($1, $2, $3, $4) on conflict do nothing",
        )
        .bind(id)
        .bind(email)
        .bind(username)
        .bind(password_hash)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        if inserted == 0 {
            tx.rollback().await?;
            return match self.user_by_email(email).await? {
                Some(_) => Ok(Registered::EmailExists),
                None => Err(sqlx::Error::Protocol("generated username collided".into())),
            };
        }
        audit(&mut tx, "registered", id, None, client).await?;
        tx.commit().await?;
        Ok(Registered::Created(id))
    }

    pub async fn user_by_email(&self, email: &str) -> Result<Option<User>> {
        sqlx::query_as(select_user!("lower(email) = lower($1)"))
            .bind(email)
            .fetch_optional(&self.pool)
            .await
    }

    /// Sign-in identifier: usernames cannot contain '@', so the two never collide.
    pub async fn user_by_login(&self, login: &str) -> Result<Option<User>> {
        let sql = if login.contains('@') {
            select_user!("lower(email) = lower($1)")
        } else {
            select_user!("lower(username) = lower($1)")
        };
        sqlx::query_as(sql).bind(login).fetch_optional(&self.pool).await
    }

    pub async fn user_by_id(&self, id: Uuid) -> Result<Option<User>> {
        sqlx::query_as(select_user!("id = $1"))
            .bind(id)
            .fetch_optional(&self.pool)
            .await
    }

    /// Returns false if the new name is taken.
    pub async fn rename(&self, id: Uuid, username: &str) -> Result<bool> {
        let done = sqlx::query("update iam.users set username = $2, updated_at = now() where id = $1")
            .bind(id)
            .bind(username)
            .execute(&self.pool)
            .await;
        match done {
            Ok(_) => Ok(true),
            Err(e) if e.as_database_error().is_some_and(|d| d.is_unique_violation()) => Ok(false),
            Err(e) => Err(e),
        }
    }

    /// A new link of one kind replaces any earlier one.
    pub async fn issue_one_time(&self, user: Uuid, purpose: Purpose, digest: &[u8], ttl_secs: i32) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        sqlx::query("delete from iam.one_time_tokens where user_id = $1 and purpose = $2")
            .bind(user)
            .bind(purpose.name())
            .execute(&mut *tx)
            .await?;
        sqlx::query(
            "insert into iam.one_time_tokens (digest, user_id, purpose, expires_at) \
             values ($1, $2, $3, now() + make_interval(secs => $4::int))",
        )
        .bind(digest)
        .bind(user)
        .bind(purpose.name())
        .bind(ttl_secs)
        .execute(&mut *tx)
        .await?;
        tx.commit().await
    }

    /// Who an unspent, unexpired link belongs to. Does not spend it.
    pub async fn one_time_owner(&self, digest: &[u8], purpose: Purpose) -> Result<Option<User>> {
        sqlx::query_as(select_user!(
            "id = (select user_id from iam.one_time_tokens \
             where digest = $1 and purpose = $2 and used_at is null and expires_at > now())"
        ))
        .bind(digest)
        .bind(purpose.name())
        .fetch_optional(&self.pool)
        .await
    }

    pub async fn verify_email(&self, digest: &[u8], client: &Client) -> Result<bool> {
        let mut tx = self.pool.begin().await?;
        let Some(user) = consume(&mut tx, digest, Purpose::VerifyEmail).await? else {
            return Ok(false);
        };
        sqlx::query(
            "update iam.users set email_verified_at = coalesce(email_verified_at, now()), \
             status = case when status = 'pending' then 'active' else status end, updated_at = now() where id = $1",
        )
        .bind(user)
        .execute(&mut *tx)
        .await?;
        audit(&mut tx, "email_verified", user, None, client).await?;
        tx.commit().await?;
        Ok(true)
    }

    /// Spends a reset link, stores the new hash and ends every session.
    pub async fn reset_password(&self, digest: &[u8], new_hash: &str, client: &Client) -> Result<Option<Uuid>> {
        let mut tx = self.pool.begin().await?;
        let Some(user) = consume(&mut tx, digest, Purpose::ResetPassword).await? else {
            return Ok(None);
        };
        // Receiving the link also proves the address.
        sqlx::query(
            "update iam.users set password_hash = $2, auth_version = auth_version + 1, \
             email_verified_at = coalesce(email_verified_at, now()), \
             status = case when status = 'pending' then 'active' else status end, updated_at = now() where id = $1",
        )
        .bind(user)
        .bind(new_hash)
        .execute(&mut *tx)
        .await?;
        revoke_all(&mut tx, user, "password_reset").await?;
        audit(&mut tx, "password_reset", user, None, client).await?;
        tx.commit().await?;
        Ok(Some(user))
    }

    /// Replaces a password from inside a live session, which is the only one that survives.
    /// `expected_version` stops a stale request from overwriting a newer password.
    pub async fn change_password(
        &self,
        user: Uuid,
        expected_version: i32,
        new_hash: &str,
        client: &Client,
    ) -> Result<bool> {
        let mut tx = self.pool.begin().await?;
        let done = sqlx::query(
            "update iam.users set password_hash = $3, auth_version = auth_version + 1, updated_at = now() \
             where id = $1 and auth_version = $2",
        )
        .bind(user)
        .bind(expected_version)
        .bind(new_hash)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        if done == 0 {
            return Ok(false);
        }
        sqlx::query("delete from iam.one_time_tokens where user_id = $1 and purpose = 'reset_password'")
            .bind(user)
            .execute(&mut *tx)
            .await?;
        audit(&mut tx, "password_changed", user, None, client).await?;
        tx.commit().await?;
        Ok(true)
    }

    /// Quietly upgrades an old hash after a successful sign-in; no sessions are touched.
    pub async fn replace_hash(&self, user: Uuid, old_hash: &str, new_hash: &str) -> Result<()> {
        sqlx::query("update iam.users set password_hash = $3 where id = $1 and password_hash = $2")
            .bind(user)
            .bind(old_hash)
            .bind(new_hash)
            .execute(&self.pool)
            .await
            .map(drop)
    }
}

pub(crate) async fn lock_user(tx: &mut Tx<'_>, user: Uuid) -> Result<()> {
    sqlx::query("select 1 from iam.users where id = $1 for update")
        .bind(user)
        .execute(&mut **tx)
        .await
        .map(drop)
}

pub(crate) async fn revoke_all(tx: &mut Tx<'_>, user: Uuid, reason: &str) -> Result<()> {
    sqlx::query(
        "update iam.sessions set revoked_at = now(), revoked_reason = $2 where user_id = $1 and revoked_at is null",
    )
    .bind(user)
    .bind(reason)
    .execute(&mut **tx)
    .await
    .map(drop)
}

/// Marks a one-time token used, once. Takes the user lock before touching the token.
async fn consume(tx: &mut Tx<'_>, digest: &[u8], purpose: Purpose) -> Result<Option<Uuid>> {
    let owner: Option<(Uuid,)> =
        sqlx::query_as("select user_id from iam.one_time_tokens where digest = $1 and purpose = $2")
            .bind(digest)
            .bind(purpose.name())
            .fetch_optional(&mut **tx)
            .await?;
    let Some((user,)) = owner else { return Ok(None) };
    lock_user(tx, user).await?;
    let spent = sqlx::query(
        "update iam.one_time_tokens set used_at = now() \
         where digest = $1 and used_at is null and expires_at > now()",
    )
    .bind(digest)
    .execute(&mut **tx)
    .await?
    .rows_affected();
    Ok((spent == 1).then_some(user))
}
