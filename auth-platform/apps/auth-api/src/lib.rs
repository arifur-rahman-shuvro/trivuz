//! The HTTP service.
pub mod http;
pub mod mail;
mod routes;

use auth_core::token::Signer;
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
}

#[derive(Clone)]
pub struct App {
    pub store: Store,
    pub signer: Arc<Signer>,
    pub notifier: Arc<dyn mail::Notifier>,
    pub config: Arc<Config>,
    hashing: Arc<Semaphore>,
    dummy_hash: Arc<str>,
}

impl App {
    pub fn new(store: Store, signer: Signer, notifier: Arc<dyn mail::Notifier>, config: Config) -> Self {
        let dummy = auth_core::password::hash(&auth_core::secret::generate()).expect("hashing works");
        Self {
            store,
            signer: Arc::new(signer),
            notifier,
            config: Arc::new(config),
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
        .route("/me", get(routes::me).patch(routes::update_me))
        .layer(middleware::from_fn_with_state(app.clone(), http::same_origin));
    Router::new()
        .nest("/api/auth/v1", api)
        .route("/health", get(routes::health))
        .route("/ready", get(routes::ready))
        .layer(DefaultBodyLimit::max(16 * 1024))
        .layer(middleware::from_fn(http::security_headers))
        .with_state(app)
}
