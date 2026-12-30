//! Staff endpoints. Every one needs a session that passed two-step sign-in;
//! every change also needs a code entered within the last few minutes.
use crate::{
    http::{ApiError, Caller, SignedIn},
    routes::{notify, Reply},
    App,
};
use auth_core::roles::{Permission, Role};
use auth_store::{Action, Client, Outcome};
use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::IntoResponse,
    Json,
};
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

const FRESH_SECS: i32 = 10 * 60;

#[derive(Deserialize)]
pub struct Search {
    #[serde(default)]
    search: String,
}

#[derive(Deserialize)]
pub struct About {
    user_id: Option<Uuid>,
}

#[derive(Deserialize)]
pub struct NewRole {
    role: String,
}

async fn authorise(app: &App, signed: &SignedIn, needs: Permission, fresh: bool) -> Result<(), ApiError> {
    if !Role::parse(&signed.user.role).is_some_and(|r| r.can(needs)) {
        return Err(ApiError::Forbidden);
    }
    if !app.store.session_has_second_factor(signed.session, None).await? {
        return Err(ApiError::SecondFactorRequired);
    }
    if fresh
        && !app
            .store
            .session_has_second_factor(signed.session, Some(FRESH_SECS))
            .await?
    {
        return Err(ApiError::CodeNeeded);
    }
    Ok(())
}

pub async fn users(State(app): State<App>, signed: SignedIn, Query(query): Query<Search>) -> Reply {
    authorise(&app, &signed, Permission::ReadUsers, false).await?;
    let users = app.store.list_users(query.search.trim()).await?;
    Ok(Json(json!({ "users": users })).into_response())
}

pub async fn audit(State(app): State<App>, signed: SignedIn, Query(query): Query<About>) -> Reply {
    authorise(&app, &signed, Permission::ReadAudit, false).await?;
    let events = app.store.audit_events(query.user_id).await?;
    Ok(Json(json!({ "events": events })).into_response())
}

async fn perform(app: App, client: Client, signed: SignedIn, target: Uuid, needs: Permission, action: Action) -> Reply {
    authorise(&app, &signed, needs, true).await?;
    match app.store.act(signed.user.id, target, action, &client).await? {
        Outcome::Done => {
            if let Some(user) = app.store.user_by_id(target).await? {
                notify(
                    &app,
                    user.email,
                    "Your account was changed by staff",
                    "A staff member changed your account. Contact support if you did not expect this.",
                );
            }
            Ok(StatusCode::NO_CONTENT.into_response())
        }
        Outcome::Forbidden => Err(ApiError::Forbidden),
        Outcome::NotFound => Err(ApiError::NotFound),
        Outcome::TargetNeedsSecondFactor => Err(ApiError::TargetNeedsSecondFactor),
    }
}

pub async fn set_role(
    State(app): State<App>,
    Caller(client): Caller,
    signed: SignedIn,
    Path(target): Path<Uuid>,
    Json(input): Json<NewRole>,
) -> Reply {
    let role = Role::parse(&input.role).ok_or(ApiError::BadRequest("Unknown role."))?;
    perform(
        app,
        client,
        signed,
        target,
        Permission::AssignRoles,
        Action::SetRole(role),
    )
    .await
}

macro_rules! user_action {
    ($name:ident, $permission:ident, $action:ident) => {
        pub async fn $name(
            State(app): State<App>,
            Caller(client): Caller,
            signed: SignedIn,
            Path(target): Path<Uuid>,
        ) -> Reply {
            perform(
                app,
                client,
                signed,
                target,
                Permission::$permission,
                Action::$action,
            )
            .await
        }
    };
}

user_action!(suspend, SuspendUsers, Suspend);
user_action!(restore, SuspendUsers, Restore);
user_action!(sign_out, SignOutUsers, SignOut);
user_action!(reset_second_factor, ResetSecondFactor, ResetSecondFactor);
