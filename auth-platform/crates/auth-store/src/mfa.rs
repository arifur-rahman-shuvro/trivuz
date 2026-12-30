//! Second factor: authenticator secrets, recovery codes and the half-finished sign-in.
use crate::{audit, users::lock_user, Client, Result, Store, Tx, User};
use uuid::Uuid;

#[derive(Debug, Clone, sqlx::FromRow)]
pub struct Totp {
    pub secret: Vec<u8>,
    pub confirmed: bool,
}

const CHALLENGE_SECS: i32 = 5 * 60;

impl Store {
    pub async fn totp(&self, user: Uuid) -> Result<Option<Totp>> {
        sqlx::query_as("select secret, confirmed_at is not null as confirmed from iam.totp where user_id = $1")
            .bind(user)
            .fetch_optional(&self.pool)
            .await
    }

    /// Stores a secret awaiting confirmation. False if a second factor is already on.
    pub async fn begin_totp(&self, user: Uuid, sealed: &[u8]) -> Result<bool> {
        let done = sqlx::query(
            "insert into iam.totp (user_id, secret) values ($1, $2) on conflict (user_id) \
             do update set secret = excluded.secret, created_at = now() where iam.totp.confirmed_at is null",
        )
        .bind(user)
        .bind(sealed)
        .execute(&self.pool)
        .await?;
        Ok(done.rows_affected() == 1)
    }

    /// Turns the second factor on, provided the pending secret is still the one just proven.
    pub async fn confirm_totp(
        &self,
        user: Uuid,
        sealed: &[u8],
        step: i64,
        recovery: &[Vec<u8>],
        client: &Client,
    ) -> Result<bool> {
        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        let done = sqlx::query(
            "update iam.totp set confirmed_at = now(), last_step = $3 \
             where user_id = $1 and secret = $2 and confirmed_at is null",
        )
        .bind(user)
        .bind(sealed)
        .bind(step)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        if done == 0 {
            return Ok(false);
        }
        store_codes(&mut tx, user, recovery).await?;
        audit(&mut tx, "mfa_enabled", user, None, client).await?;
        tx.commit().await?;
        Ok(true)
    }

    /// Accepts a time step once; atomic, so two requests cannot both use one code.
    pub async fn use_totp_step(&self, user: Uuid, step: i64) -> Result<bool> {
        let done = sqlx::query(
            "update iam.totp set last_step = $2 where user_id = $1 and confirmed_at is not null and last_step < $2",
        )
        .bind(user)
        .bind(step)
        .execute(&self.pool)
        .await?;
        Ok(done.rows_affected() == 1)
    }

    pub async fn use_recovery_code(&self, user: Uuid, digest: &[u8], client: &Client) -> Result<bool> {
        let mut tx = self.pool.begin().await?;
        let done = sqlx::query(
            "update iam.recovery_codes set used_at = now() where user_id = $1 and digest = $2 and used_at is null",
        )
        .bind(user)
        .bind(digest)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        if done == 1 {
            audit(&mut tx, "recovery_code_used", user, None, client).await?;
        }
        tx.commit().await?;
        Ok(done == 1)
    }

    pub async fn recovery_codes_left(&self, user: Uuid) -> Result<i64> {
        let (n,): (i64,) =
            sqlx::query_as("select count(*) from iam.recovery_codes where user_id = $1 and used_at is null")
                .bind(user)
                .fetch_one(&self.pool)
                .await?;
        Ok(n)
    }

    pub async fn replace_recovery_codes(&self, user: Uuid, recovery: &[Vec<u8>], client: &Client) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        store_codes(&mut tx, user, recovery).await?;
        audit(&mut tx, "recovery_codes_replaced", user, None, client).await?;
        tx.commit().await
    }

    pub async fn disable_totp(&self, user: Uuid, client: &Client) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        sqlx::query("delete from iam.totp where user_id = $1")
            .bind(user)
            .execute(&mut *tx)
            .await?;
        store_codes(&mut tx, user, &[]).await?;
        audit(&mut tx, "mfa_disabled", user, None, client).await?;
        tx.commit().await
    }

    /// Remembers that the password was right. No session exists, and none is ended, until the code is too.
    pub async fn open_challenge(&self, user: Uuid, auth_version: i32, digest: &[u8]) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        sqlx::query("delete from iam.one_time_tokens where user_id = $1 and purpose = 'mfa_login'")
            .bind(user)
            .execute(&mut *tx)
            .await?;
        sqlx::query(
            "insert into iam.one_time_tokens (digest, user_id, purpose, expires_at, auth_version) \
             values ($1, $2, 'mfa_login', now() + make_interval(secs => $3::int), $4)",
        )
        .bind(digest)
        .bind(user)
        .bind(CHALLENGE_SECS)
        .bind(auth_version)
        .execute(&mut *tx)
        .await?;
        tx.commit().await
    }

    /// The user behind a challenge, unless it expired, was spent or the password has since changed.
    pub async fn challenge_user(&self, digest: &[u8]) -> Result<Option<User>> {
        let found: Option<(Uuid, i32)> = sqlx::query_as(
            "select user_id, auth_version from iam.one_time_tokens \
             where digest = $1 and purpose = 'mfa_login' and used_at is null and expires_at > now()",
        )
        .bind(digest)
        .fetch_optional(&self.pool)
        .await?;
        let Some((id, version)) = found else { return Ok(None) };
        Ok(self
            .user_by_id(id)
            .await?
            .filter(|u| u.auth_version == version && u.status == "active"))
    }

    pub async fn spend_challenge(&self, digest: &[u8]) -> Result<bool> {
        let done = sqlx::query(
            "update iam.one_time_tokens set used_at = now() \
             where digest = $1 and purpose = 'mfa_login' and used_at is null and expires_at > now()",
        )
        .bind(digest)
        .execute(&self.pool)
        .await?;
        Ok(done.rows_affected() == 1)
    }
}

async fn store_codes(tx: &mut Tx<'_>, user: Uuid, recovery: &[Vec<u8>]) -> Result<()> {
    sqlx::query("delete from iam.recovery_codes where user_id = $1")
        .bind(user)
        .execute(&mut **tx)
        .await?;
    for digest in recovery {
        sqlx::query("insert into iam.recovery_codes (user_id, digest) values ($1, $2)")
            .bind(user)
            .bind(digest)
            .execute(&mut **tx)
            .await?;
    }
    Ok(())
}
