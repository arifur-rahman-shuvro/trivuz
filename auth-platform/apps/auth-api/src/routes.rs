use crate::{
    http::{ApiError, Caller, SignedIn},
    App,
};
use auth_core::{password, roles::Role, secret};
use auth_store::{Client, Purpose, Refreshed, Registered, Session, User};
use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;
use serde_json::json;

const COOKIE: &str = "__Secure-refresh";
const COOKIE_PATH: &str = "/api/auth/v1";
const COOKIE_SECS: u32 = 30 * 24 * 3600;
const QUARTER_HOUR: i64 = 15 * 60;
const HOUR: i64 = 3600;

pub(crate) type Reply = Result<Response, ApiError>;

#[derive(Deserialize)]
pub struct Credentials {
    email: String,
    password: String,
}

#[derive(Deserialize)]
pub struct Login {
    login: String,
    password: String,
}

#[derive(Deserialize)]
pub struct Email {
    email: String,
}

#[derive(Deserialize)]
pub struct Verify {
    token: String,
    password: String,
}

#[derive(Deserialize)]
pub struct Reset {
    token: String,
    password: String,
}

#[derive(Deserialize)]
pub struct Change {
    current_password: String,
    new_password: String,
}

#[derive(Deserialize)]
pub struct Profile {
    username: String,
}

fn email_of(raw: &str) -> Result<String, ApiError> {
    let email = raw.trim().to_lowercase();
    let well_formed = email.len() <= 254
        && !email.chars().any(|c| c.is_whitespace() || c.is_control())
        && email
            .split_once('@')
            .is_some_and(|(local, domain)| !local.is_empty() && domain.contains('.') && !domain.contains('@'));
    if well_formed {
        Ok(email)
    } else {
        Err(ApiError::BadRequest("Enter a valid email address."))
    }
}

fn password_ok(candidate: &str) -> Result<(), ApiError> {
    if password::acceptable(candidate) {
        Ok(())
    } else {
        Err(ApiError::BadRequest("Use a password of at least 10 characters."))
    }
}

async fn hash(app: &App, plain: String) -> Result<String, ApiError> {
    let _permit = app
        .hashing
        .acquire()
        .await
        .map_err(|e| ApiError::Internal(e.to_string()))?;
    tokio::task::spawn_blocking(move || password::hash(&plain))
        .await
        .map_err(|e| ApiError::Internal(e.to_string()))?
        .map_err(|e| ApiError::Internal(e.to_string()))
}

pub(crate) async fn check(app: &App, plain: String, stored: String) -> Result<password::Verdict, ApiError> {
    let _permit = app
        .hashing
        .acquire()
        .await
        .map_err(|e| ApiError::Internal(e.to_string()))?;
    tokio::task::spawn_blocking(move || password::verify(&plain, &stored))
        .await
        .map_err(|e| ApiError::Internal(e.to_string()))
}

pub(crate) async fn limit(app: &App, key: String, max: i64, window: i64) -> Result<(), ApiError> {
    if app.store.allow(&key, max, window).await? {
        Ok(())
    } else {
        Err(ApiError::TooManyRequests)
    }
}

pub(crate) fn ip(client: &Client) -> &str {
    client.ip.as_deref().unwrap_or("unknown")
}

fn accepted() -> Response {
    let body = json!({ "message": "If the address can receive it, an email is on its way." });
    (StatusCode::ACCEPTED, Json(body)).into_response()
}

/// Mails a fresh one-time link. Runs detached so response time says nothing about the account.
async fn send_link(app: App, user: User, purpose: Purpose) {
    let (ttl, path, subject) = match purpose {
        Purpose::VerifyEmail => (24 * 3600, "verify-email", "Verify your email"),
        Purpose::ResetPassword => (30 * 60, "reset-password", "Reset your password"),
    };
    let token = secret::generate();
    if let Err(error) = app
        .store
        .issue_one_time(user.id, purpose, &secret::digest(&token), ttl)
        .await
    {
        tracing::error!(%error, "could not store a one-time token");
        return;
    }
    // The fragment never reaches server or proxy logs.
    let link = format!("{}/{path}#token={token}", app.config.app_origin);
    let body = format!("{subject}:\n\n{link}\n\nIf you did not ask for this, ignore this email.\n");
    deliver(&app, &user.email, subject, &body).await;
}

async fn deliver(app: &App, to: &str, subject: &str, body: &str) {
    if let Err(error) = app.notifier.send(to, subject, body).await {
        tracing::error!(%error, "mail delivery failed");
    }
}

pub(crate) fn notify(app: &App, to: String, subject: &'static str, body: &'static str) {
    let app = app.clone();
    tokio::spawn(async move { deliver(&app, &to, subject, body).await });
}

pub async fn register(State(app): State<App>, Caller(client): Caller, Json(input): Json<Credentials>) -> Reply {
    limit(&app, format!("register-ip:{}", ip(&client)), 10, HOUR).await?;
    let email = email_of(&input.email)?;
    password_ok(&input.password)?;
    let hashed = hash(&app, input.password).await?;
    // The username starts as a random one; asking for one here would reveal who has an account.
    let username = format!("user_{}", &uuid::Uuid::new_v4().simple().to_string()[..20]);
    let outcome = app.store.register(&email, &username, &hashed, &client).await?;
    if app.store.allow(&format!("mail:{email}"), 3, HOUR).await? {
        match outcome {
            Registered::Created(id) => {
                if let Some(user) = app.store.user_by_id(id).await? {
                    tokio::spawn(send_link(app.clone(), user, Purpose::VerifyEmail));
                }
            }
            Registered::EmailExists => notify(
                &app,
                email,
                "You already have an account",
                "Someone tried to register with this address. You already have an account: sign in or reset your password.",
            ),
        }
    }
    Ok(accepted())
}

pub async fn resend_verification(State(app): State<App>, Caller(client): Caller, Json(input): Json<Email>) -> Reply {
    limit(&app, format!("mail-ip:{}", ip(&client)), 20, HOUR).await?;
    let email = email_of(&input.email)?;
    if app.store.allow(&format!("mail:{email}"), 3, HOUR).await? {
        let app = app.clone();
        tokio::spawn(async move {
            match app.store.user_by_email(&email).await {
                Ok(Some(user)) if !user.email_verified => send_link(app, user, Purpose::VerifyEmail).await,
                Ok(_) => {}
                Err(error) => tracing::error!(%error, "lookup failed"),
            }
        });
    }
    Ok(accepted())
}

pub async fn forgot_password(State(app): State<App>, Caller(client): Caller, Json(input): Json<Email>) -> Reply {
    limit(&app, format!("mail-ip:{}", ip(&client)), 20, HOUR).await?;
    let email = email_of(&input.email)?;
    if app.store.allow(&format!("mail:{email}"), 3, HOUR).await? {
        let app = app.clone();
        tokio::spawn(async move {
            match app.store.user_by_email(&email).await {
                Ok(Some(user)) if user.status == "active" || user.status == "pending" => {
                    send_link(app, user, Purpose::ResetPassword).await
                }
                Ok(_) => {}
                Err(error) => tracing::error!(%error, "lookup failed"),
            }
        });
    }
    Ok(accepted())
}

pub async fn verify_email(State(app): State<App>, Caller(client): Caller, Json(input): Json<Verify>) -> Reply {
    limit(&app, format!("token-ip:{}", ip(&client)), 30, QUARTER_HOUR).await?;
    let invalid = || ApiError::BadRequest("This link or password is not valid.");
    let digest = secret::digest(&input.token);
    let user = app
        .store
        .one_time_owner(&digest, Purpose::VerifyEmail)
        .await?
        .ok_or_else(invalid)?;
    // The password proves the person opening the link is the one who registered. Otherwise someone
    // could register another person's address and wait for them to activate it.
    limit(&app, format!("password-check:{}", user.id), 5, QUARTER_HOUR).await?;
    if check(&app, input.password, user.password_hash).await? == password::Verdict::Wrong {
        return Err(invalid());
    }
    app.store.forget_hits(&format!("password-check:{}", user.id)).await?;
    if app.store.verify_email(&digest, &client).await? {
        Ok(StatusCode::NO_CONTENT.into_response())
    } else {
        Err(invalid())
    }
}

pub async fn reset_password(State(app): State<App>, Caller(client): Caller, Json(input): Json<Reset>) -> Reply {
    limit(&app, format!("token-ip:{}", ip(&client)), 30, QUARTER_HOUR).await?;
    password_ok(&input.password)?;
    let hashed = hash(&app, input.password).await?;
    let Some(id) = app
        .store
        .reset_password(&secret::digest(&input.token), &hashed, &client)
        .await?
    else {
        return Err(ApiError::BadRequest("This link is invalid or has expired."));
    };
    if let Some(user) = app.store.user_by_id(id).await? {
        app.store.forget_hits(&format!("login:{id}")).await?;
        notify(
            &app,
            user.email,
            "Your password was reset",
            "Your password was reset and you were signed out. If this was not you, contact support.",
        );
    }
    Ok(StatusCode::NO_CONTENT.into_response())
}

/// The access token goes in the body (keep it in memory); the refresh token only in the cookie.
pub(crate) fn signed_in(app: &App, session: Session, refresh: &str) -> Response {
    let cookie =
        format!("{COOKIE}={refresh}; Path={COOKIE_PATH}; Max-Age={COOKIE_SECS}; HttpOnly; Secure; SameSite=Strict");
    let body = json!({
        "access_token": app.signer.issue(session.user_id, session.id, session.auth_version),
        "token_type": "Bearer",
        "expires_in": auth_core::token::LIFETIME_SECS,
    });
    ([(header::SET_COOKIE, cookie)], Json(body)).into_response()
}

fn clear_cookie(status: StatusCode) -> Response {
    let cookie = format!("{COOKIE}=; Path={COOKIE_PATH}; Max-Age=0; HttpOnly; Secure; SameSite=Strict");
    (status, [(header::SET_COOKIE, cookie)]).into_response()
}

fn refresh_cookie(headers: &HeaderMap) -> Option<&str> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .find_map(|pair| {
            pair.trim()
                .split_once('=')
                .filter(|(name, _)| *name == COOKIE)
                .map(|(_, value)| value)
        })
}

pub async fn login(State(app): State<App>, Caller(client): Caller, Json(input): Json<Login>) -> Reply {
    limit(&app, format!("login-ip:{}", ip(&client)), 30, QUARTER_HOUR).await?;
    let name = input.login.trim().to_lowercase();
    if name.is_empty() || name.len() > 254 || input.password.len() > password::MAX_BYTES {
        return Err(ApiError::InvalidCredentials);
    }
    let user = app.store.user_by_login(&name).await?;
    let key = match &user {
        Some(u) => format!("login:{}", u.id),
        None => format!("login:{name}"),
    };
    limit(&app, key.clone(), 5, QUARTER_HOUR).await?;

    // Unknown accounts cost the same Argon2 work as known ones.
    let stored = user
        .as_ref()
        .map_or_else(|| app.dummy_hash.to_string(), |u| u.password_hash.clone());
    let verdict = check(&app, input.password.clone(), stored).await?;
    let Some(user) = user.filter(|_| verdict != password::Verdict::Wrong) else {
        app.store.record("sign_in_failed", None, &client).await?;
        return Err(ApiError::InvalidCredentials);
    };
    app.store.forget_hits(&key).await?;
    match user.status.as_str() {
        "active" => {}
        "pending" => return Err(ApiError::EmailUnverified),
        _ => return Err(ApiError::AccountUnavailable),
    }
    if verdict == password::Verdict::RightButOutdated {
        let upgraded = hash(&app, input.password).await?;
        app.store.replace_hash(user.id, &user.password_hash, &upgraded).await?;
    }
    if app.store.totp(user.id).await?.is_some_and(|t| t.confirmed) {
        let challenge = secret::generate();
        app.store
            .open_challenge(user.id, user.auth_version, &secret::digest(&challenge))
            .await?;
        return Ok(Json(json!({ "mfa_required": true, "mfa_token": challenge })).into_response());
    }
    let refresh = secret::generate();
    let session = app
        .store
        .open_session(user.id, user.auth_version, false, &secret::digest(&refresh), &client)
        .await?
        .ok_or(ApiError::InvalidCredentials)?;
    Ok(signed_in(&app, session, &refresh))
}

pub async fn refresh(State(app): State<App>, Caller(client): Caller, headers: HeaderMap) -> Reply {
    limit(&app, format!("refresh-ip:{}", ip(&client)), 120, QUARTER_HOUR).await?;
    let old = refresh_cookie(&headers).ok_or(ApiError::Unauthenticated)?;
    let next = secret::generate();
    match app
        .store
        .refresh(&secret::digest(old), &secret::digest(&next), &client)
        .await?
    {
        Refreshed::Rotated(session) => Ok(signed_in(&app, session, &next)),
        Refreshed::Reused | Refreshed::Refused => {
            let mut response = clear_cookie(StatusCode::UNAUTHORIZED);
            *response.body_mut() = ApiError::SessionEnded.into_response().into_body();
            response.headers_mut().insert(
                header::CONTENT_TYPE,
                header::HeaderValue::from_static("application/json"),
            );
            Ok(response)
        }
    }
}

pub async fn logout(State(app): State<App>, Caller(client): Caller, headers: HeaderMap) -> Reply {
    if let Some(token) = refresh_cookie(&headers) {
        app.store.sign_out(&secret::digest(token), &client).await?;
    }
    Ok(clear_cookie(StatusCode::NO_CONTENT))
}

fn profile(user: &User) -> Response {
    Json(json!({
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "email_verified": user.email_verified,
        "role": user.role,
        "permissions": Role::parse(&user.role).map_or(&[][..], Role::permissions).iter().map(|p| p.name()).collect::<Vec<_>>(),
    }))
    .into_response()
}

pub async fn me(signed: SignedIn) -> Reply {
    Ok(profile(&signed.user))
}

pub async fn update_me(State(app): State<App>, signed: SignedIn, Json(input): Json<Profile>) -> Reply {
    let name = input.username.trim().to_string();
    let valid =
        (3..=30).contains(&name.len()) && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.');
    if !valid {
        return Err(ApiError::BadRequest(
            "Use 3 to 30 letters, numbers, dots or underscores.",
        ));
    }
    if !app.store.rename(signed.user.id, &name).await? {
        return Err(ApiError::UsernameTaken);
    }
    Ok(profile(&User {
        username: name,
        ..signed.user
    }))
}

pub async fn change_password(
    State(app): State<App>,
    Caller(client): Caller,
    signed: SignedIn,
    Json(input): Json<Change>,
) -> Reply {
    let SignedIn { user, session } = signed;
    let key = format!("password-check:{}", user.id);
    limit(&app, key.clone(), 5, QUARTER_HOUR).await?;
    password_ok(&input.new_password)?;
    if check(&app, input.current_password, user.password_hash.clone()).await? == password::Verdict::Wrong {
        return Err(ApiError::BadRequest("The current password is incorrect."));
    }
    app.store.forget_hits(&key).await?;
    let hashed = hash(&app, input.new_password).await?;
    if !app
        .store
        .change_password(user.id, user.auth_version, &hashed, &client)
        .await?
    {
        return Err(ApiError::SessionEnded);
    }
    notify(
        &app,
        user.email,
        "Your password was changed",
        "Your password was changed. If this was not you, reset it now.",
    );
    let version = user.auth_version + 1;
    Ok(Json(json!({
        "access_token": app.signer.issue(user.id, session, version),
        "token_type": "Bearer",
        "expires_in": auth_core::token::LIFETIME_SECS,
    }))
    .into_response())
}

pub async fn health() -> StatusCode {
    StatusCode::OK
}

pub async fn ready(State(app): State<App>) -> StatusCode {
    if app.store.ping().await.is_ok() {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    }
}
