//! All database access. PostgreSQL is the only authority on who is signed in.
//!
//! Lock order everywhere: the user row first, then anything belonging to it.
use sqlx::{postgres::PgPoolOptions, PgPool, Postgres, Transaction};
use uuid::Uuid;

mod admin;
mod mfa;
mod rpc;
mod sessions;
mod users;

pub use admin::{Action, Event, Listed, Outcome};
pub use mfa::Totp;
pub use rpc::Called;
pub use sessions::{Refreshed, Session};
pub use users::{Purpose, Registered, User};

pub type Error = sqlx::Error;
pub type Result<T> = std::result::Result<T, Error>;
type Tx<'a> = Transaction<'a, Postgres>;

pub static MIGRATOR: sqlx::migrate::Migrator = sqlx::migrate!("./migrations");

/// Where a request came from, kept for the audit trail and the session list.
#[derive(Debug, Clone, Default)]
pub struct Client {
    pub ip: Option<String>,
    pub user_agent: Option<String>,
}

#[derive(Clone)]
pub struct Store {
    pool: PgPool,
}

impl Store {
    pub async fn connect(url: &str, max_connections: u32) -> Result<Self> {
        let pool = PgPoolOptions::new()
            .max_connections(max_connections)
            .acquire_timeout(std::time::Duration::from_secs(10))
            .connect(url)
            .await?;
        Ok(Self { pool })
    }

    pub async fn migrate(&self) -> std::result::Result<(), sqlx::migrate::MigrateError> {
        MIGRATOR.run(&self.pool).await
    }

    pub async fn ping(&self) -> Result<()> {
        sqlx::query("select 1").execute(&self.pool).await.map(drop)
    }

    pub fn pool(&self) -> &PgPool {
        &self.pool
    }

    /// Records an attempt and reports whether the key is still within `limit` per `window_secs`.
    pub async fn allow(&self, key: &str, limit: i64, window_secs: i64) -> Result<bool> {
        let mut tx = self.pool.begin().await?;
        sqlx::query("select pg_advisory_xact_lock(hashtextextended($1, 0))")
            .bind(key)
            .execute(&mut *tx)
            .await?;
        sqlx::query("delete from iam.rate_hits where key = $1 and at < now() - make_interval(secs => $2::int)")
            .bind(key)
            .bind(window_secs as i32)
            .execute(&mut *tx)
            .await?;
        let (used,): (i64,) = sqlx::query_as("select count(*) from iam.rate_hits where key = $1")
            .bind(key)
            .fetch_one(&mut *tx)
            .await?;
        let allowed = used < limit;
        if allowed {
            sqlx::query("insert into iam.rate_hits (key) values ($1)")
                .bind(key)
                .execute(&mut *tx)
                .await?;
        }
        tx.commit().await?;
        Ok(allowed)
    }

    pub async fn forget_hits(&self, key: &str) -> Result<()> {
        sqlx::query("delete from iam.rate_hits where key = $1")
            .bind(key)
            .execute(&self.pool)
            .await
            .map(drop)
    }

    pub async fn record(&self, event: &str, user: Option<Uuid>, client: &Client) -> Result<()> {
        sqlx::query("insert into iam.audit_events (user_id, event, ip) values ($1, $2, $3)")
            .bind(user)
            .bind(event)
            .bind(client.ip.as_deref())
            .execute(&self.pool)
            .await
            .map(drop)
    }
}

async fn audit(tx: &mut Tx<'_>, event: &str, user: Uuid, session: Option<Uuid>, client: &Client) -> Result<()> {
    sqlx::query("insert into iam.audit_events (user_id, event, session_id, ip) values ($1, $2, $3, $4)")
        .bind(user)
        .bind(event)
        .bind(session)
        .bind(client.ip.as_deref())
        .execute(&mut **tx)
        .await
        .map(drop)
}
