//! Outgoing mail. Links carry secrets, so nothing here may be logged in production.
use async_trait::async_trait;
use lettre::{message::Mailbox, AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};

#[async_trait]
pub trait Notifier: Send + Sync {
    async fn send(&self, to: &str, subject: &str, body: &str) -> Result<(), String>;
}

pub struct Smtp {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
}

impl Smtp {
    /// `url` is for example `smtps://user:password@host:465`.
    pub fn new(url: &str, from: &str) -> Result<Self, String> {
        if !(url.starts_with("smtps://") || url.contains("tls=required")) {
            return Err("the SMTP URL must use smtps:// or tls=required".into());
        }
        Ok(Self {
            transport: AsyncSmtpTransport::<Tokio1Executor>::from_url(url)
                .map_err(|e| e.to_string())?
                .build(),
            from: from
                .parse()
                .map_err(|_| "AUTH_MAIL_FROM is not an address".to_string())?,
        })
    }
}

#[async_trait]
impl Notifier for Smtp {
    async fn send(&self, to: &str, subject: &str, body: &str) -> Result<(), String> {
        let message = Message::builder()
            .from(self.from.clone())
            .to(to.parse().map_err(|_| "bad recipient".to_string())?)
            .subject(subject)
            .body(body.to_string())
            .map_err(|e| e.to_string())?;
        self.transport.send(message).await.map(drop).map_err(|e| e.to_string())
    }
}

/// Local development only: prints mail to the terminal.
pub struct Console;

#[async_trait]
impl Notifier for Console {
    async fn send(&self, to: &str, subject: &str, body: &str) -> Result<(), String> {
        println!("--- dev mail to {to}: {subject}\n{body}\n---");
        Ok(())
    }
}
