//! The HTTP service.
mod admin;
mod gateway;
pub mod http;
pub mod mail;
mod routes;
mod second_factor;

use auth_core::{seal::Sealer, token::Signer};
use auth_store::Store;
use axum::{
    extract::DefaultBodyLimit,
    middleware,
    routing::{get, post},
    Router,
};
use std::sync::Arc;
use tokio::sync::Semaphore;

pub struct Config {
    /// The web application's origin, e.g. `https://example.com`. Also the base of mailed links.
    pub app_origin: String,
    pub trusted_ip_header: Option<String>,
    /// Serve the application's database functions at `/api/rpc`. Off unless asked for.
    pub data_gateway: bool,
}

#[derive(Clone)]
pub struct App {
    pub store: Store,
    pub signer: Arc<Signer>,
    pub notifier: Arc<dyn mail::Notifier>,
    pub config: Arc<Config>,
    sealer: Arc<Sealer>,
    hashing: Arc<Semaphore>,
    dummy_hash: Arc<str>,
}

impl App {
    pub fn new(
        store: Store,
        signer: Signer,
        sealer: Sealer,
        notifier: Arc<dyn mail::Notifier>,
        config: Config,
    ) -> Self {
        let dummy = auth_core::password::hash(&auth_core::secret::generate()).expect("hashing works");
        Self {
            store,
            signer: Arc::new(signer),
            notifier,
            config: Arc::new(config),
            sealer: Arc::new(sealer),
            // Argon2 is memory hungry; bound how many run at once.
            hashing: Arc::new(Semaphore::new(4)),
            dummy_hash: dummy.into(),
        }
    }
}

pub fn router(app: App) -> Router {
    let api = Router::new()
        .route("/register", post(routes::register))
        .route("/verify-email", post(routes::verify_email))
        .route("/resend-verification", post(routes::resend_verification))
        .route("/login", post(routes::login))
        .route("/refresh", post(routes::refresh))
        .route("/logout", post(routes::logout))
        .route("/forgot-password", post(routes::forgot_password))
        .route("/reset-password", post(routes::reset_password))
        .route("/change-password", post(routes::change_password))
        .route("/login/mfa", post(second_factor::finish_login))
        .route("/mfa", get(second_factor::status))
        .route("/mfa/step-up", post(second_factor::step_up))
        .route("/admin/users", get(admin::users))
        .route("/admin/users/{id}/role", post(admin::set_role))
        .route("/admin/users/{id}/suspend", post(admin::suspend))
        .route("/admin/users/{id}/restore", post(admin::restore))
        .route("/admin/users/{id}/sign-out", post(admin::sign_out))
        .route(
            "/admin/users/{id}/reset-second-factor",
            post(admin::reset_second_factor),
        )
        .route("/admin/audit", get(admin::audit))
        .route("/mfa/totp/setup", post(second_factor::setup))
        .route("/mfa/totp/confirm", post(second_factor::confirm))
        .route("/mfa/totp/disable", post(second_factor::disable))
        .route("/mfa/recovery-codes", post(second_factor::new_recovery_codes))
        .route("/me", get(routes::me).patch(routes::update_me))
        .layer(middleware::from_fn_with_state(app.clone(), http::same_origin))
        .layer(DefaultBodyLimit::max(16 * 1024));
    let mut router = Router::new().nest("/api/auth/v1", api);
    if app.config.data_gateway {
        let rpc = Router::new()
            .route("/{function}", post(gateway::call))
            // Question imports are far larger than sign-in requests.
            .layer(DefaultBodyLimit::max(2 * 1024 * 1024))
            .layer(middleware::from_fn_with_state(app.clone(), http::same_origin));
        router = router.nest("/api/rpc", rpc);
    }
    router
        .route("/health", get(routes::health))
        .route("/ready", get(routes::ready))
        .layer(middleware::from_fn(http::security_headers))
        .with_state(app)
}
