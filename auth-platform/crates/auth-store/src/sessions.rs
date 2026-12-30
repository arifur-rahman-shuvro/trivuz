use crate::{audit, users::lock_user, users::revoke_all, Client, Result, Store};
use uuid::Uuid;

/// A session ends after this long no matter what.
const ABSOLUTE_SECS: i32 = 30 * 24 * 3600;
/// And earlier if it sits unused this long.
const IDLE_SECS: i32 = 7 * 24 * 3600;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Session {
    pub id: Uuid,
    pub user_id: Uuid,
    pub auth_version: i32,
}

#[derive(Debug, PartialEq)]
pub enum Refreshed {
    Rotated(Session),
    /// An already used token came back: the session has now been ended.
    Reused,
    Refused,
}

impl Store {
    /// Signs a user in and ends whatever session they had, in one transaction.
    /// The password must already have been checked against `auth_version`.
    pub async fn open_session(
        &self,
        user: Uuid,
        auth_version: i32,
        second_factor: bool,
        refresh_digest: &[u8],
        client: &Client,
    ) -> Result<Option<Session>> {
        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        // Re-read under the lock: a reset or suspension may have happened meanwhile.
        let ok: Option<(i32,)> = sqlx::query_as(
            "select auth_version from iam.users where id = $1 and status = 'active' and auth_version = $2",
        )
        .bind(user)
        .bind(auth_version)
        .fetch_optional(&mut *tx)
        .await?;
        if ok.is_none() {
            return Ok(None);
        }
        revoke_all(&mut tx, user, "signed_in_elsewhere").await?;
        let id = Uuid::new_v4();
        sqlx::query(
            "insert into iam.sessions (id, user_id, expires_at, user_agent, ip, mfa_at) \
             values ($1, $2, now() + make_interval(secs => $3::int), $4, $5, case when $6 then now() end)",
        )
        .bind(id)
        .bind(user)
        .bind(ABSOLUTE_SECS)
        .bind(client.user_agent.as_deref())
        .bind(client.ip.as_deref())
        .bind(second_factor)
        .execute(&mut *tx)
        .await?;
        sqlx::query("insert into iam.refresh_tokens (digest, session_id) values ($1, $2)")
            .bind(refresh_digest)
            .bind(id)
            .execute(&mut *tx)
            .await?;
        audit(&mut tx, "signed_in", user, Some(id), client).await?;
        tx.commit().await?;
        Ok(Some(Session {
            id,
            user_id: user,
            auth_version,
        }))
    }

    /// Exchanges a refresh token for the next one. Each token works exactly once;
    /// a client with several tabs must make them share a single refresh call.
    pub async fn refresh(&self, old: &[u8], new: &[u8], client: &Client) -> Result<Refreshed> {
        let owner: Option<(Uuid, Uuid)> = sqlx::query_as(
            "select s.user_id, s.id from iam.refresh_tokens t join iam.sessions s on s.id = t.session_id where t.digest = $1",
        )
        .bind(old)
        .fetch_optional(&self.pool)
        .await?;
        let Some((user, session)) = owner else {
            return Ok(Refreshed::Refused);
        };

        let mut tx = self.pool.begin().await?;
        lock_user(&mut tx, user).await?;
        let live: Option<(i32,)> = sqlx::query_as(
            "select u.auth_version from iam.sessions s join iam.users u on u.id = s.user_id \
             where s.id = $1 and s.revoked_at is null and u.status = 'active' \
             and s.expires_at > now() and s.last_seen_at > now() - make_interval(secs => $2::int)",
        )
        .bind(session)
        .bind(IDLE_SECS)
        .fetch_optional(&mut *tx)
        .await?;
        let Some((auth_version,)) = live else {
            return Ok(Refreshed::Refused);
        };

        let spent = sqlx::query("update iam.refresh_tokens set used_at = now() where digest = $1 and used_at is null")
            .bind(old)
            .execute(&mut *tx)
            .await?
            .rows_affected();
        if spent == 0 {
            revoke_all(&mut tx, user, "refresh_reuse").await?;
            audit(&mut tx, "refresh_reuse_detected", user, Some(session), client).await?;
            tx.commit().await?;
            return Ok(Refreshed::Reused);
        }
        sqlx::query("insert into iam.refresh_tokens (digest, session_id) values ($1, $2)")
            .bind(new)
            .bind(session)
            .execute(&mut *tx)
            .await?;
        sqlx::query("update iam.sessions set last_seen_at = now() where id = $1")
            .bind(session)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(Refreshed::Rotated(Session {
            id: session,
            user_id: user,
            auth_version,
        }))
    }

    /// The check behind every authenticated request.
    pub async fn session_is_live(&self, session: Uuid, user: Uuid, auth_version: i32) -> Result<bool> {
        let found: Option<(bool,)> = sqlx::query_as(
            "select s.last_seen_at < now() - interval '1 minute' \
             from iam.sessions s join iam.users u on u.id = s.user_id \
             where s.id = $1 and s.user_id = $2 and s.revoked_at is null and u.status = 'active' and u.auth_version = $3 \
             and s.expires_at > now() and s.last_seen_at > now() - make_interval(secs => $4::int)",
        )
        .bind(session)
        .bind(user)
        .bind(auth_version)
        .bind(IDLE_SECS)
        .fetch_optional(&self.pool)
        .await?;
        if let Some((true,)) = found {
            sqlx::query("update iam.sessions set last_seen_at = now() where id = $1")
                .bind(session)
                .execute(&self.pool)
                .await?;
        }
        Ok(found.is_some())
    }

    /// Whether this session proved the second factor, at all or within `within_secs`.
    pub async fn session_has_second_factor(&self, session: Uuid, within_secs: Option<i32>) -> Result<bool> {
        let (found,): (bool,) = sqlx::query_as(
            "select exists (select 1 from iam.sessions s join iam.totp t on t.user_id = s.user_id \
             where s.id = $1 and t.confirmed_at is not null and s.mfa_at is not null \
             and ($2::int is null or s.mfa_at > now() - make_interval(secs => $2::int)))",
        )
        .bind(session)
        .bind(within_secs)
        .fetch_one(&self.pool)
        .await?;
        Ok(found)
    }

    pub async fn mark_second_factor(&self, session: Uuid) -> Result<()> {
        sqlx::query("update iam.sessions set mfa_at = now() where id = $1 and revoked_at is null")
            .bind(session)
            .execute(&self.pool)
            .await
            .map(drop)
    }

    /// Ends the session a refresh token belongs to, if it is still open.
    pub async fn sign_out(&self, refresh_digest: &[u8], client: &Client) -> Result<()> {
        let mut tx = self.pool.begin().await?;
        let ended: Option<(Uuid, Uuid)> = sqlx::query_as(
            "update iam.sessions set revoked_at = now(), revoked_reason = 'signed_out' \
             where revoked_at is null and id = (select session_id from iam.refresh_tokens where digest = $1) \
             returning user_id, id",
        )
        .bind(refresh_digest)
        .fetch_optional(&mut *tx)
        .await?;
        if let Some((user, session)) = ended {
            audit(&mut tx, "signed_out", user, Some(session), client).await?;
        }
        tx.commit().await
    }
}
