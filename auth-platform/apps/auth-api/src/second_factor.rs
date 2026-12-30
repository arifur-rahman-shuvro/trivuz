//! Authenticator app and recovery codes.
use crate::{
    http::{ApiError, Caller, SignedIn},
    routes::{check, ip, limit, notify, signed_in, Reply},
    App,
};
use auth_core::{password, roles::Role, secret, totp};
use auth_store::{Client, User};
use axum::{extract::State, http::StatusCode, response::IntoResponse, Json};
use serde::Deserialize;
use serde_json::json;
use std::time::{SystemTime, UNIX_EPOCH};

const CODES: usize = 10;
const ISSUER: &str = "Trivuz";

#[derive(Deserialize)]
pub struct Password {
    password: String,
}

#[derive(Deserialize)]
pub struct Code {
    code: String,
}

#[derive(Deserialize)]
pub struct Proof {
    password: String,
    code: String,
}

#[derive(Deserialize)]
pub struct Challenge {
    mfa_token: String,
    code: String,
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).expect("clock").as_secs()
}

fn wrong_code() -> ApiError {
    ApiError::BadRequest("That code is not valid.")
}

/// Two windows: six digits are few, so also cap guesses over a whole day.
async fn limit_codes(app: &App, user: &User) -> Result<(), ApiError> {
    limit(app, format!("code:{}", user.id), 5, 15 * 60).await?;
    limit(app, format!("code-day:{}", user.id), 20, 24 * 3600).await
}

async fn forgive_codes(app: &App, user: &User) -> Result<(), ApiError> {
    app.store.forget_hits(&format!("code:{}", user.id)).await?;
    Ok(app.store.forget_hits(&format!("code-day:{}", user.id)).await?)
}

/// The step a code belongs to, for a stored (encrypted) secret.
fn step_of(app: &App, user: &User, sealed: &[u8], code: &str) -> Result<Option<i64>, ApiError> {
    let seed = app
        .sealer
        .open(sealed, user.id.as_bytes())
        .map_err(|_| ApiError::Internal("an authenticator secret could not be decrypted".into()))?;
    Ok(totp::matching_step(&seed, code.trim(), now()).map(|s| s as i64))
}

/// Accepts a fresh authenticator code or an unused recovery code, and spends it.
async fn accept(app: &App, user: &User, code: &str, client: &Client) -> Result<(), ApiError> {
    limit_codes(app, user).await?;
    let factor = app
        .store
        .totp(user.id)
        .await?
        .filter(|t| t.confirmed)
        .ok_or_else(wrong_code)?;
    let trimmed = code.trim();
    let accepted = if trimmed.len() == 6 && trimmed.bytes().all(|b| b.is_ascii_digit()) {
        match step_of(app, user, &factor.secret, trimmed)? {
            Some(step) => app.store.use_totp_step(user.id, step).await?,
            None => false,
        }
    } else {
        let digest = secret::digest(&totp::normalise_recovery_code(trimmed));
        app.store.use_recovery_code(user.id, &digest, client).await?
    };
    if !accepted {
        app.store.record("second_factor_failed", Some(user.id), client).await?;
        return Err(wrong_code());
    }
    forgive_codes(app, user).await
}

async fn confirm_password(app: &App, user: &User, plain: String) -> Result<(), ApiError> {
    let key = format!("password-check:{}", user.id);
    limit(app, key.clone(), 5, 15 * 60).await?;
    if check(app, plain, user.password_hash.clone()).await? == password::Verdict::Wrong {
        return Err(ApiError::BadRequest("The current password is incorrect."));
    }
    Ok(app.store.forget_hits(&key).await?)
}

fn new_codes() -> (Vec<String>, Vec<Vec<u8>>) {
    let codes: Vec<String> = (0..CODES).map(|_| totp::new_recovery_code()).collect();
    let digests = codes
        .iter()
        .map(|c| secret::digest(&totp::normalise_recovery_code(c)))
        .collect();
    (codes, digests)
}

/// Second half of signing in. Only now is a session opened and any older one ended.
pub async fn finish_login(State(app): State<App>, Caller(client): Caller, Json(input): Json<Challenge>) -> Reply {
    limit(&app, format!("login-ip:{}", ip(&client)), 30, 15 * 60).await?;
    let digest = secret::digest(&input.mfa_token);
    let user = app
        .store
        .challenge_user(&digest)
        .await?
        .ok_or(ApiError::Unauthenticated)?;
    accept(&app, &user, &input.code, &client).await?;
    if !app.store.spend_challenge(&digest).await? {
        return Err(ApiError::Unauthenticated);
    }
    let refresh = secret::generate();
    let session = app
        .store
        .open_session(user.id, user.auth_version, true, &secret::digest(&refresh), &client)
        .await?
        .ok_or(ApiError::Unauthenticated)?;
    Ok(signed_in(&app, session, &refresh))
}

/// Proves the second factor again inside a live session, before a sensitive action.
pub async fn step_up(
    State(app): State<App>,
    Caller(client): Caller,
    signed: SignedIn,
    Json(input): Json<Code>,
) -> Reply {
    accept(&app, &signed.user, &input.code, &client).await?;
    app.store.mark_second_factor(signed.session).await?;
    Ok(StatusCode::NO_CONTENT.into_response())
}

pub async fn status(State(app): State<App>, signed: SignedIn) -> Reply {
    let enabled = app.store.totp(signed.user.id).await?.is_some_and(|t| t.confirmed);
    let left = app.store.recovery_codes_left(signed.user.id).await?;
    Ok(Json(json!({ "enabled": enabled, "recovery_codes_left": left })).into_response())
}

pub async fn setup(State(app): State<App>, signed: SignedIn, Json(input): Json<Password>) -> Reply {
    let user = signed.user;
    confirm_password(&app, &user, input.password).await?;
    let seed = totp::new_secret();
    if !app
        .store
        .begin_totp(user.id, &app.sealer.seal(&seed, user.id.as_bytes()))
        .await?
    {
        return Err(ApiError::AlreadyEnabled);
    }
    let secret = totp::base32(&seed);
    // The label is the username, which is limited to characters that are safe in a URI.
    let uri = format!(
        "otpauth://totp/{ISSUER}:{}?secret={secret}&issuer={ISSUER}",
        user.username
    );
    Ok(Json(json!({ "secret": secret, "otpauth_uri": uri })).into_response())
}

pub async fn confirm(
    State(app): State<App>,
    Caller(client): Caller,
    signed: SignedIn,
    Json(input): Json<Code>,
) -> Reply {
    let user = signed.user;
    limit_codes(&app, &user).await?;
    let pending = app
        .store
        .totp(user.id)
        .await?
        .filter(|t| !t.confirmed)
        .ok_or_else(wrong_code)?;
    let step = step_of(&app, &user, &pending.secret, &input.code)?.ok_or_else(wrong_code)?;
    let (codes, digests) = new_codes();
    if !app
        .store
        .confirm_totp(user.id, &pending.secret, step, &digests, &client)
        .await?
    {
        return Err(wrong_code());
    }
    forgive_codes(&app, &user).await?;
    notify(
        &app,
        user.email,
        "Two-step sign-in is on",
        "Two-step sign-in was turned on. If this was not you, reset your password and contact support.",
    );
    Ok(Json(json!({ "recovery_codes": codes })).into_response())
}

pub async fn disable(
    State(app): State<App>,
    Caller(client): Caller,
    signed: SignedIn,
    Json(input): Json<Proof>,
) -> Reply {
    let user = signed.user;
    if Role::parse(&user.role).is_none_or(Role::is_staff) {
        return Err(ApiError::SecondFactorRequired);
    }
    confirm_password(&app, &user, input.password).await?;
    accept(&app, &user, &input.code, &client).await?;
    app.store.disable_totp(user.id, &client).await?;
    notify(
        &app,
        user.email,
        "Two-step sign-in is off",
        "Two-step sign-in was turned off. If this was not you, reset your password and contact support.",
    );
    Ok(StatusCode::NO_CONTENT.into_response())
}

pub async fn new_recovery_codes(
    State(app): State<App>,
    Caller(client): Caller,
    signed: SignedIn,
    Json(input): Json<Proof>,
) -> Reply {
    let user = signed.user;
    confirm_password(&app, &user, input.password).await?;
    accept(&app, &user, &input.code, &client).await?;
    let (codes, digests) = new_codes();
    app.store.replace_recovery_codes(user.id, &digests, &client).await?;
    Ok(Json(json!({ "recovery_codes": codes })).into_response())
}
