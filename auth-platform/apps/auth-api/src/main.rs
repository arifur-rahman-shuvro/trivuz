use auth_api::{mail, router, App, Config};
use auth_core::{seal::Sealer, token::Signer};
use auth_store::{Outcome, Store};
use std::{env, net::SocketAddr, sync::Arc};

fn var(name: &str) -> Option<String> {
    env::var(name).ok().filter(|v| !v.is_empty())
}

fn required(name: &str) -> Result<String, String> {
    var(name).ok_or_else(|| format!("{name} is not set"))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let command = env::args().nth(1).unwrap_or_else(|| "serve".into());
    if command == "keygen" {
        println!("{}", auth_core::token::new_private_key());
        return Ok(());
    }
    if command == "secretkey" {
        println!("{}", auth_core::seal::new_key());
        return Ok(());
    }
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let store = Store::connect(&required("AUTH_DATABASE_URL")?, 10).await?;
    match command.as_str() {
        "migrate" => return Ok(store.migrate().await?),
        "serve" => {}
        "first-super-admin" => {
            let email = env::args().nth(2).ok_or("usage: first-super-admin <email>")?;
            return match store.first_super_admin(&email).await? {
                Outcome::Done => {
                    println!("done; sign in again");
                    Ok(())
                }
                Outcome::NotFound => Err("no account with that email".into()),
                Outcome::TargetNeedsSecondFactor => Err("that account must turn on two-step sign-in first".into()),
                Outcome::Forbidden => Err("refused: a super admin exists already, or the account is not active".into()),
            };
        }
        other => {
            return Err(
                format!("unknown command {other}; use serve, migrate, first-super-admin, keygen or secretkey").into(),
            )
        }
    }

    let app_origin = required("AUTH_APP_ORIGIN")?.trim_end_matches('/').to_string();
    let local = app_origin.starts_with("http://localhost");
    if !local && !app_origin.starts_with("https://") {
        return Err("AUTH_APP_ORIGIN must use https".into());
    }
    let retired = var("AUTH_RETIRED_KEYS").unwrap_or_default();
    let retired: Vec<&str> = retired.split(',').filter(|k| !k.trim().is_empty()).collect();
    let signer = Signer::new(
        &required("AUTH_SIGNING_KEY")?,
        &retired,
        &required("AUTH_ISSUER")?,
        &required("AUTH_AUDIENCE")?,
    )
    .map_err(|_| "AUTH_SIGNING_KEY or AUTH_RETIRED_KEYS is not a base64 PKCS#8 Ed25519 key")?;

    let sealer = Sealer::new(&required("AUTH_ENCRYPTION_KEY")?)
        .map_err(|_| "AUTH_ENCRYPTION_KEY is not a base64 32-byte key")?;

    let notifier: Arc<dyn mail::Notifier> = match var("AUTH_SMTP_URL") {
        Some(url) => Arc::new(mail::Smtp::new(&url, &required("AUTH_MAIL_FROM")?)?),
        // Printing links is allowed only for an application running on this machine.
        None if local && var("AUTH_DEV_MAIL").is_some() => Arc::new(mail::Console),
        None => return Err("AUTH_SMTP_URL is not set".into()),
    };

    let config = Config {
        app_origin,
        trusted_ip_header: var("AUTH_TRUSTED_IP_HEADER"),
        data_gateway: var("AUTH_DATA_GATEWAY").is_some_and(|v| v == "1"),
    };
    let app = App::new(store, signer, sealer, notifier, config);
    let address = var("AUTH_BIND").unwrap_or_else(|| "127.0.0.1:8080".into());
    let listener = tokio::net::TcpListener::bind(&address).await?;
    tracing::info!(%address, "listening");
    axum::serve(
        listener,
        router(app).into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(async {
        let _ = tokio::signal::ctrl_c().await;
    })
    .await?;
    Ok(())
}
