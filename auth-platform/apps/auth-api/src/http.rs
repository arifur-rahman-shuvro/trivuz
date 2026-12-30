//! Request plumbing: errors, client details, origin check, headers and the signed-in extractor.
use crate::App;
use auth_store::{Client, User};
use axum::{
    extract::{ConnectInfo, FromRequestParts, Request, State},
    http::{header, request::Parts, HeaderName, HeaderValue, Method, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
    Json,
};
use std::{convert::Infallible, net::SocketAddr};
use uuid::Uuid;

#[derive(Debug)]
pub enum ApiError {
    BadRequest(&'static str),
    InvalidCredentials,
    Unauthenticated,
    SessionEnded,
    EmailUnverified,
    AccountUnavailable,
    Forbidden,
    UsernameTaken,
    AlreadyEnabled,
    SecondFactorRequired,
    CodeNeeded,
    TargetNeedsSecondFactor,
    NotFound,
    TooManyRequests,
    Internal(String),
}

impl From<auth_store::Error> for ApiError {
    fn from(e: auth_store::Error) -> Self {
        ApiError::Internal(e.to_string())
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        use ApiError::*;
        let (status, code, message) = match self {
            BadRequest(m) => (StatusCode::BAD_REQUEST, "invalid_request", m),
            InvalidCredentials => (
                StatusCode::UNAUTHORIZED,
                "invalid_credentials",
                "Email, username or password is incorrect.",
            ),
            Unauthenticated => (StatusCode::UNAUTHORIZED, "unauthenticated", "Please sign in."),
            SessionEnded => (
                StatusCode::UNAUTHORIZED,
                "session_ended",
                "Your session has ended. Please sign in again.",
            ),
            EmailUnverified => (
                StatusCode::FORBIDDEN,
                "email_unverified",
                "Please verify your email first.",
            ),
            AccountUnavailable => (
                StatusCode::FORBIDDEN,
                "account_unavailable",
                "This account is not available.",
            ),
            Forbidden => (StatusCode::FORBIDDEN, "forbidden", "Request refused."),
            UsernameTaken => (StatusCode::CONFLICT, "username_taken", "That username is taken."),
            AlreadyEnabled => (
                StatusCode::CONFLICT,
                "already_enabled",
                "Two-step sign-in is already on.",
            ),
            SecondFactorRequired => (
                StatusCode::FORBIDDEN,
                "second_factor_required",
                "This account role requires two-step sign-in.",
            ),
            CodeNeeded => (
                StatusCode::FORBIDDEN,
                "code_needed",
                "Enter a two-step code to continue.",
            ),
            TargetNeedsSecondFactor => (
                StatusCode::CONFLICT,
                "target_needs_second_factor",
                "That account must turn on two-step sign-in first.",
            ),
            NotFound => (StatusCode::NOT_FOUND, "not_found", "Not found."),
            TooManyRequests => (
                StatusCode::TOO_MANY_REQUESTS,
                "too_many_requests",
                "Too many attempts. Please wait and try again.",
            ),
            Internal(detail) => {
                tracing::error!(%detail, "request failed");
                (StatusCode::INTERNAL_SERVER_ERROR, "internal", "Something went wrong.")
            }
        };
        (status, Json(serde_json::json!({ "error": code, "message": message }))).into_response()
    }
}

/// Network address and browser of the caller.
pub struct Caller(pub Client);

impl FromRequestParts<App> for Caller {
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self, Infallible> {
        // A forwarded header is believed only when the operator names it, i.e. a proxy overwrites it.
        let forwarded = app
            .config
            .trusted_ip_header
            .as_deref()
            .and_then(|name| parts.headers.get(name))
            .and_then(|v| v.to_str().ok())
            .map(|v| v.rsplit(',').next().unwrap_or(v).trim().to_string());
        let ip = forwarded.or_else(|| {
            parts
                .extensions
                .get::<ConnectInfo<SocketAddr>>()
                .map(|c| c.0.ip().to_string())
        });
        let user_agent = parts
            .headers
            .get(header::USER_AGENT)
            .and_then(|v| v.to_str().ok())
            .map(|v| v.chars().take(300).collect());
        Ok(Caller(Client { ip, user_agent }))
    }
}

/// A valid access token whose session is still live, checked in the database every time.
pub struct SignedIn {
    pub user: User,
    pub session: Uuid,
}

impl FromRequestParts<App> for SignedIn {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self, ApiError> {
        let token = parts
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .ok_or(ApiError::Unauthenticated)?;
        let claims = app.signer.verify(token).map_err(|_| ApiError::Unauthenticated)?;
        if !app
            .store
            .session_is_live(claims.sid, claims.sub, claims.auth_version)
            .await?
        {
            return Err(ApiError::SessionEnded);
        }
        let user = app.store.user_by_id(claims.sub).await?.ok_or(ApiError::SessionEnded)?;
        Ok(SignedIn {
            user,
            session: claims.sid,
        })
    }
}

/// CSRF defence: anything that changes state must come from the application's own origin.
pub async fn same_origin(State(app): State<App>, request: Request, next: Next) -> Response {
    let safe = matches!(*request.method(), Method::GET | Method::HEAD);
    let origin = request.headers().get(header::ORIGIN).and_then(|v| v.to_str().ok());
    if !safe && origin != Some(app.config.app_origin.as_str()) {
        return ApiError::Forbidden.into_response();
    }
    next.run(request).await
}

pub async fn security_headers(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    for (name, value) in [
        ("cache-control", "no-store"),
        ("x-content-type-options", "nosniff"),
        ("referrer-policy", "no-referrer"),
        ("content-security-policy", "default-src 'none'; frame-ancestors 'none'"),
        ("strict-transport-security", "max-age=31536000; includeSubDomains"),
    ] {
        response
            .headers_mut()
            .insert(HeaderName::from_static(name), HeaderValue::from_static(value));
    }
    response
}
