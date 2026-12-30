//! Staff actions. Authority is re-read inside the transaction that uses it.
use crate::{users::lock_user, users::revoke_all, Client, Result, Store, Tx};
use auth_core::roles::{Permission, Role};
use uuid::Uuid;

#[derive(Debug, Clone, Copy)]
pub enum Action {
    SetRole(Role),
    Suspend,
    Restore,
    SignOut,
    /// Removes a lost authenticator. The account drops to student until it is set up again.
    ResetSecondFactor,
}

impl Action {
    fn needs(self) -> Permission {
        match self {
            Action::SetRole(_) => Permission::AssignRoles,
            Action::Suspend | Action::Restore => Permission::SuspendUsers,
            Action::SignOut => Permission::SignOutUsers,
            Action::ResetSecondFactor => Permission::ResetSecondFactor,
        }
    }

    fn event(self) -> &'static str {
        match self {
            Action::SetRole(_) => "role_changed",
            Action::Suspend => "suspended",
            Action::Restore => "restored",
            Action::SignOut => "signed_out_by_staff",
            Action::ResetSecondFactor => "second_factor_reset",
        }
    }
}

#[derive(Debug, PartialEq)]
pub enum Outcome {
    Done,
    Forbidden,
    NotFound,
    /// A staff role can only be given to an account that already has two-step sign-in.
    TargetNeedsSecondFactor,
}

#[derive(Debug, Clone, sqlx::FromRow, serde::Serialize)]
pub struct Listed {
    pub id: Uuid,
    pub email: String,
    pub username: String,
    pub role: String,
    pub status: String,
    pub two_step: bool,
}

#[derive(Debug, Clone, sqlx::FromRow, serde::Serialize)]
pub struct Event {
    pub id: i64,
    /// Seconds since 1970.
    pub at: i64,
    pub user_id: Option<Uuid>,
    pub actor_id: Option<Uuid>,
    pub event: String,
    pub ip: Option<String>,
    pub detail: Option<String>,
}

async fn role_and_status(tx: &mut Tx<'_>, id: Uuid) -> Result<Option<(Role, String)>> {
    let row: Option<(String, String)> = sqlx::query_as("select role, status from iam.users where id = $1")
        .bind(id)
        .fetch_optional(&mut **tx)
        .await?;
    Ok(row.and_then(|(role, status)| Role::parse(&role).map(|r| (r, status))))
}

async fn has_second_factor(tx: &mut Tx<'_>, id: Uuid) -> Result<bool> {
    let (found,): (bool,) =
        sqlx::query_as("select exists (select 1 from iam.totp where user_id = $1 and confirmed_at is not null)")
            .bind(id)
            .fetch_one(&mut **tx)
            .await?;
    Ok(found)
}

async fn set_role(tx: &mut Tx<'_>, id: Uuid, role: Role) -> Result<()> {
    sqlx::query("update iam.users set role = $2, updated_at = now() where id = $1")
        .bind(id)
        .bind(role.name())
        .execute(&mut **tx)
        .await
        .map(drop)
}

impl Store {
    pub async fn act(&self, actor: Uuid, target: Uuid, action: Action, client: &Client) -> Result<Outcome> {
        if actor == target {
            return Ok(Outcome::Forbidden);
        }
        let mut tx = self.pool.begin().await?;
        // Both rows, in a fixed order, so two admins acting on each other cannot both win.
        lock_user(&mut tx, actor.min(target)).await?;
        lock_user(&mut tx, actor.max(target)).await?;

        let Some((actor_role, actor_status)) = role_and_status(&mut tx, actor).await? else {
            return Ok(Outcome::Forbidden);
        };
        if actor_status != "active" || !actor_role.can(action.needs()) {
            return Ok(Outcome::Forbidden);
        }
        let Some((target_role, _)) = role_and_status(&mut tx, target).await? else {
            return Ok(Outcome::NotFound);
        };
        if !actor_role.outranks(target_role) {
            return Ok(Outcome::Forbidden);
        }

        let mut detail = None;
        match action {
            Action::SetRole(role) => {
                if !actor_role.outranks(role) {
                    return Ok(Outcome::Forbidden);
                }
                if role.is_staff() && !has_second_factor(&mut tx, target).await? {
                    return Ok(Outcome::TargetNeedsSecondFactor);
                }
                set_role(&mut tx, target, role).await?;
                detail = Some(format!("{} -> {}", target_role.name(), role.name()));
                revoke_all(&mut tx, target, "role_changed").await?;
            }
            Action::Suspend => {
                sqlx::query("update iam.users set status = 'suspended', updated_at = now() where id = $1")
                    .bind(target)
                    .execute(&mut *tx)
                    .await?;
                revoke_all(&mut tx, target, "suspended").await?;
            }
            Action::Restore => {
                sqlx::query(
                    "update iam.users set updated_at = now(), \
                     status = case when email_verified_at is null then 'pending' else 'active' end \
                     where id = $1 and status = 'suspended'",
                )
                .bind(target)
                .execute(&mut *tx)
                .await?;
            }
            Action::SignOut => revoke_all(&mut tx, target, "staff").await?,
            Action::ResetSecondFactor => {
                sqlx::query("delete from iam.totp where user_id = $1")
                    .bind(target)
                    .execute(&mut *tx)
                    .await?;
                sqlx::query("delete from iam.recovery_codes where user_id = $1")
                    .bind(target)
                    .execute(&mut *tx)
                    .await?;
                set_role(&mut tx, target, Role::Student).await?;
                revoke_all(&mut tx, target, "second_factor_reset").await?;
            }
        }
        sqlx::query("insert into iam.audit_events (user_id, actor_id, event, ip, detail) values ($1, $2, $3, $4, $5)")
            .bind(target)
            .bind(actor)
            .bind(action.event())
            .bind(client.ip.as_deref())
            .bind(detail)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(Outcome::Done)
    }

    /// Creates the first super admin from the server's command line. Refused once one exists.
    pub async fn first_super_admin(&self, email: &str) -> Result<Outcome> {
        let Some(user) = self.user_by_email(email).await? else {
            return Ok(Outcome::NotFound);
        };
        let mut tx = self.pool.begin().await?;
        sqlx::query("select pg_advisory_xact_lock(hashtextextended('first_super_admin', 0))")
            .execute(&mut *tx)
            .await?;
        lock_user(&mut tx, user.id).await?;
        let (exists,): (bool,) = sqlx::query_as("select exists (select 1 from iam.users where role = 'super_admin')")
            .fetch_one(&mut *tx)
            .await?;
        if exists || user.status != "active" {
            return Ok(Outcome::Forbidden);
        }
        if !has_second_factor(&mut tx, user.id).await? {
            return Ok(Outcome::TargetNeedsSecondFactor);
        }
        set_role(&mut tx, user.id, Role::SuperAdmin).await?;
        revoke_all(&mut tx, user.id, "role_changed").await?;
        crate::audit(&mut tx, "first_super_admin", user.id, None, &Client::default()).await?;
        tx.commit().await?;
        Ok(Outcome::Done)
    }

    /// Up to 50 accounts whose email or username contains `search`.
    pub async fn list_users(&self, search: &str) -> Result<Vec<Listed>> {
        sqlx::query_as(
            "select u.id, u.email, u.username, u.role, u.status, t.confirmed_at is not null as two_step \
             from iam.users u left join iam.totp t on t.user_id = u.id \
             where strpos(lower(u.email), lower($1)) > 0 or strpos(lower(u.username), lower($1)) > 0 or $1 = '' \
             order by u.created_at desc limit 50",
        )
        .bind(search)
        .fetch_all(&self.pool)
        .await
    }

    /// The latest 100 events, optionally about or by one account.
    pub async fn audit_events(&self, user: Option<Uuid>) -> Result<Vec<Event>> {
        sqlx::query_as(
            "select id, extract(epoch from at)::bigint as at, user_id, actor_id, event, ip, detail \
             from iam.audit_events where $1::uuid is null or user_id = $1 or actor_id = $1 order by id desc limit 100",
        )
        .bind(user)
        .fetch_all(&self.pool)
        .await
    }
}
