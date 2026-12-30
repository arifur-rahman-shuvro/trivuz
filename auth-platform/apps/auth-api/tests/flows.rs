//! End to end over real HTTP against a real PostgreSQL server.
//! Set AUTH_TEST_DATABASE_URL to a server URL whose user may create databases.
use async_trait::async_trait;
use auth_api::{mail::Notifier, router, App, Config};
use auth_core::{seal::Sealer, secret, token::Signer, totp};
use auth_store::{Client, Store};
use reqwest::{header, Method, StatusCode};
use serde_json::{json, Value};
use std::{net::SocketAddr, sync::Arc, sync::Mutex, time::Duration};

const ORIGIN: &str = "https://app.test";
const PASSWORD: &str = "a perfectly good passphrase";

#[derive(Default)]
struct Outbox(Mutex<Vec<(String, String)>>);

#[async_trait]
impl Notifier for Outbox {
    async fn send(&self, to: &str, _subject: &str, body: &str) -> Result<(), String> {
        self.0.lock().unwrap().push((to.into(), body.into()));
        Ok(())
    }
}

struct Server {
    base: String,
    store: Store,
    outbox: Arc<Outbox>,
    http: reqwest::Client,
}

#[derive(Debug, Clone)]
struct Signin {
    access: String,
    cookie: String,
}

struct Answer {
    status: StatusCode,
    body: Value,
    cookie: Option<String>,
}

impl Server {
    async fn start() -> Server {
        let admin = std::env::var("AUTH_TEST_DATABASE_URL").expect("AUTH_TEST_DATABASE_URL must be set");
        let name = format!("auth_test_{}", uuid::Uuid::new_v4().simple());
        let root = sqlx::PgPool::connect(&admin).await.unwrap();
        sqlx::raw_sql(sqlx::AssertSqlSafe(format!("create database {name}")))
            .execute(&root)
            .await
            .unwrap();
        let (server_url, _) = admin.rsplit_once('/').unwrap();
        let store = Store::connect(&format!("{server_url}/{name}"), 8).await.unwrap();
        store.migrate().await.unwrap();

        let outbox = Arc::new(Outbox::default());
        let signer = Signer::new(&auth_core::token::new_private_key(), &[], "https://auth.test", "app").unwrap();
        let config = Config {
            app_origin: ORIGIN.into(),
            trusted_ip_header: None,
            data_gateway: true,
        };
        let sealer = Sealer::new(&auth_core::seal::new_key()).unwrap();
        let app = App::new(store.clone(), signer, sealer, outbox.clone(), config);
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        tokio::spawn(async move {
            axum::serve(
                listener,
                router(app).into_make_service_with_connect_info::<SocketAddr>(),
            )
            .await
            .unwrap()
        });
        Server {
            base,
            store,
            outbox,
            http: reqwest::Client::builder().no_proxy().build().unwrap(),
        }
    }

    async fn call(
        &self,
        method: Method,
        path: &str,
        body: Value,
        access: Option<&str>,
        cookie: Option<&str>,
    ) -> Answer {
        let mut request = self
            .http
            .request(method, format!("{}/api/auth/v1{path}", self.base))
            .header(header::ORIGIN, ORIGIN);
        if !body.is_null() {
            request = request.json(&body);
        }
        if let Some(token) = access {
            request = request.bearer_auth(token);
        }
        if let Some(cookie) = cookie {
            request = request.header(header::COOKIE, cookie);
        }
        let response = request.send().await.unwrap();
        let status = response.status();
        let cookie = response
            .headers()
            .get(header::SET_COOKIE)
            .map(|v| v.to_str().unwrap().to_string());
        let body = serde_json::from_slice(&response.bytes().await.unwrap()).unwrap_or(Value::Null);
        Answer { status, body, cookie }
    }

    async fn post(&self, path: &str, body: Value) -> Answer {
        self.call(Method::POST, path, body, None, None).await
    }

    /// The token in the newest link mailed to an address, waiting for the detached send.
    async fn mailed_token(&self, to: &str, path: &str) -> String {
        for _ in 0..200 {
            let found = self.outbox.0.lock().unwrap().iter().rev().find_map(|(who, body)| {
                let marker = format!("{ORIGIN}/{path}#token=");
                (who == to).then(|| {
                    body.split_once(&marker)
                        .map(|(_, rest)| rest.lines().next().unwrap().to_string())
                })?
            });
            if let Some(token) = found {
                return token;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        panic!("no {path} mail for {to}");
    }

    async fn account(&self, email: &str) {
        let made = self
            .post("/register", json!({ "email": email, "password": PASSWORD }))
            .await;
        assert_eq!(made.status, StatusCode::ACCEPTED);
        let token = self.mailed_token(email, "verify-email").await;
        assert_eq!(
            self.post("/verify-email", json!({ "token": token, "password": PASSWORD }))
                .await
                .status,
            StatusCode::NO_CONTENT
        );
    }

    async fn login(&self, login: &str, password: &str) -> Answer {
        self.post("/login", json!({ "login": login, "password": password }))
            .await
    }

    async fn sign_in(&self, email: &str) -> Signin {
        signin(self.login(email, PASSWORD).await)
    }

    async fn me(&self, access: &str) -> Answer {
        self.call(Method::GET, "/me", Value::Null, Some(access), None).await
    }

    async fn refresh(&self, cookie: &str) -> Answer {
        self.call(Method::POST, "/refresh", Value::Null, None, Some(cookie))
            .await
    }

    async fn live_sessions(&self) -> i64 {
        let (n,): (i64,) = sqlx::query_as("select count(*) from iam.sessions where revoked_at is null")
            .fetch_one(self.store.pool())
            .await
            .unwrap();
        n
    }

    async fn run(&self, sql: &'static str) {
        sqlx::query(sql).execute(self.store.pool()).await.unwrap();
    }
}

fn signin(answer: Answer) -> Signin {
    assert_eq!(answer.status, StatusCode::OK, "{}", answer.body);
    let set = answer.cookie.expect("refresh cookie");
    for flag in ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api/auth/v1"] {
        assert!(set.contains(flag), "cookie lacks {flag}");
    }
    Signin {
        access: answer.body["access_token"].as_str().unwrap().into(),
        cookie: set.split(';').next().unwrap().into(),
    }
}

#[tokio::test]
async fn a_new_login_ends_the_previous_session_completely() {
    let s = Server::start().await;
    s.account("one@test.dev").await;
    let phone = s.sign_in("one@test.dev").await;
    assert_eq!(s.me(&phone.access).await.status, StatusCode::OK);

    let laptop = s.sign_in("one@test.dev").await;
    let old = s.me(&phone.access).await;
    assert_eq!(
        (old.status, old.body["error"].as_str()),
        (StatusCode::UNAUTHORIZED, Some("session_ended"))
    );
    assert_eq!(s.refresh(&phone.cookie).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(
        s.me(&laptop.access).await.status,
        StatusCode::OK,
        "a stale device must not end the new session"
    );
    assert_eq!(s.live_sessions().await, 1);
}

#[tokio::test]
async fn simultaneous_logins_leave_exactly_one_session() {
    let s = Arc::new(Server::start().await);
    s.account("race@test.dev").await;

    // Over HTTP: the per-account attempt limit admits five at a time.
    let tasks: Vec<_> = (0..5)
        .map(|_| {
            let s = s.clone();
            tokio::spawn(async move { s.sign_in("race@test.dev").await })
        })
        .collect();
    let mut signed = vec![];
    for t in tasks {
        signed.push(t.await.unwrap());
    }
    let mut working = 0;
    for one in &signed {
        working += (s.me(&one.access).await.status == StatusCode::OK) as i32;
    }
    assert_eq!((working, s.live_sessions().await), (1, 1));

    // At the database: ten truly parallel session openings, many rounds.
    let user = s.store.user_by_email("race@test.dev").await.unwrap().unwrap();
    for _ in 0..20 {
        let tasks: Vec<_> = (0..10)
            .map(|_| {
                let (store, id, version) = (s.store.clone(), user.id, user.auth_version);
                tokio::spawn(async move {
                    store
                        .open_session(
                            id,
                            version,
                            false,
                            &secret::digest(&secret::generate()),
                            &Client::default(),
                        )
                        .await
                })
            })
            .collect();
        for t in tasks {
            assert!(t.await.unwrap().unwrap().is_some(), "every transaction must succeed");
        }
        assert_eq!(s.live_sessions().await, 1);
    }
}

#[tokio::test]
async fn refresh_rotates_and_a_replay_ends_the_session() {
    let s = Server::start().await;
    s.account("r@test.dev").await;
    let first = s.sign_in("r@test.dev").await;
    let second = signin(s.refresh(&first.cookie).await);
    assert_ne!(first.cookie, second.cookie);
    assert_eq!(s.me(&second.access).await.status, StatusCode::OK);

    assert_eq!(s.refresh(&first.cookie).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.refresh(&second.cookie).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.me(&second.access).await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn the_same_refresh_token_cannot_be_used_twice_at_once() {
    let s = Arc::new(Server::start().await);
    s.account("c@test.dev").await;
    let first = s.sign_in("c@test.dev").await;
    let tasks: Vec<_> = (0..8)
        .map(|_| {
            let (s, cookie) = (s.clone(), first.cookie.clone());
            tokio::spawn(async move { s.refresh(&cookie).await.status })
        })
        .collect();
    let mut succeeded = 0;
    for t in tasks {
        succeeded += (t.await.unwrap() == StatusCode::OK) as i32;
    }
    assert_eq!(succeeded, 1);
    assert_eq!(s.live_sessions().await, 0, "a replay ends the family");
}

#[tokio::test]
async fn password_reset_is_single_use_and_signs_out_everywhere() {
    let s = Server::start().await;
    s.account("p@test.dev").await;
    let device = s.sign_in("p@test.dev").await;
    assert_eq!(
        s.post("/forgot-password", json!({ "email": "p@test.dev" }))
            .await
            .status,
        StatusCode::ACCEPTED
    );
    let token = s.mailed_token("p@test.dev", "reset-password").await;
    let body = json!({ "token": token, "password": "another fine passphrase" });
    assert_eq!(
        s.post("/reset-password", body.clone()).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(s.post("/reset-password", body).await.status, StatusCode::BAD_REQUEST);
    assert_eq!(s.me(&device.access).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.refresh(&device.cookie).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.login("p@test.dev", PASSWORD).await.status, StatusCode::UNAUTHORIZED);
    signin(s.login("p@test.dev", "another fine passphrase").await);
}

#[tokio::test]
async fn expired_links_are_refused() {
    let s = Server::start().await;
    s.account("e@test.dev").await;
    s.post("/forgot-password", json!({ "email": "e@test.dev" })).await;
    let token = s.mailed_token("e@test.dev", "reset-password").await;
    s.run("update iam.one_time_tokens set expires_at = now() - interval '1 second'")
        .await;
    let answer = s
        .post(
            "/reset-password",
            json!({ "token": token, "password": "another fine passphrase" }),
        )
        .await;
    assert_eq!(answer.status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn answers_do_not_reveal_who_has_an_account() {
    let s = Server::start().await;
    s.account("known@test.dev").await;

    let fresh = s
        .post("/register", json!({ "email": "new@test.dev", "password": PASSWORD }))
        .await;
    let taken = s
        .post("/register", json!({ "email": "KNOWN@test.dev", "password": PASSWORD }))
        .await;
    assert_eq!((fresh.status, fresh.body), (taken.status, taken.body));

    for path in ["/forgot-password", "/resend-verification"] {
        let a = s.post(path, json!({ "email": "known@test.dev" })).await;
        let b = s.post(path, json!({ "email": "nobody@test.dev" })).await;
        assert_eq!((a.status, a.body), (b.status, b.body));
    }

    let wrong = s.login("known@test.dev", "not the password").await;
    let unknown = s.login("nobody@test.dev", "not the password").await;
    assert_eq!((wrong.status, wrong.body), (unknown.status, unknown.body));
}

#[tokio::test]
async fn guessing_is_throttled() {
    let s = Server::start().await;
    s.account("t@test.dev").await;
    for _ in 0..5 {
        assert_eq!(
            s.login("t@test.dev", "wrong password").await.status,
            StatusCode::UNAUTHORIZED
        );
    }
    assert_eq!(
        s.login("t@test.dev", PASSWORD).await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
}

#[tokio::test]
async fn unverified_accounts_cannot_sign_in() {
    let s = Server::start().await;
    s.post("/register", json!({ "email": "u@test.dev", "password": PASSWORD }))
        .await;
    assert_eq!(s.login("u@test.dev", PASSWORD).await.status, StatusCode::FORBIDDEN);
    assert_eq!(s.live_sessions().await, 0);
}

#[tokio::test]
async fn a_link_alone_cannot_activate_an_account_someone_else_registered() {
    let s = Server::start().await;
    s.post(
        "/register",
        json!({ "email": "victim@test.dev", "password": "the attackers passphrase" }),
    )
    .await;
    let token = s.mailed_token("victim@test.dev", "verify-email").await;
    let guess = s
        .post("/verify-email", json!({ "token": token, "password": PASSWORD }))
        .await;
    assert_eq!(guess.status, StatusCode::BAD_REQUEST);
    // The owner of the mailbox takes the account over with a reset, which shuts the attacker out.
    s.post("/forgot-password", json!({ "email": "victim@test.dev" })).await;
    let reset = s.mailed_token("victim@test.dev", "reset-password").await;
    s.post("/reset-password", json!({ "token": reset, "password": PASSWORD }))
        .await;
    assert_eq!(
        s.login("victim@test.dev", "the attackers passphrase").await.status,
        StatusCode::UNAUTHORIZED
    );
    s.sign_in("victim@test.dev").await;
}

#[tokio::test]
async fn suspension_takes_effect_immediately() {
    let s = Server::start().await;
    s.account("s@test.dev").await;
    let device = s.sign_in("s@test.dev").await;
    s.run("update iam.users set status = 'suspended'").await;
    assert_eq!(s.me(&device.access).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.refresh(&device.cookie).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.login("s@test.dev", PASSWORD).await.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn idle_and_expired_sessions_end() {
    let s = Server::start().await;
    s.account("i@test.dev").await;
    for sql in [
        "update iam.sessions set last_seen_at = now() - interval '8 days'",
        "update iam.sessions set expires_at = now() - interval '1 second'",
    ] {
        let device = s.sign_in("i@test.dev").await;
        s.run(sql).await;
        assert_eq!(s.me(&device.access).await.status, StatusCode::UNAUTHORIZED);
        assert_eq!(s.refresh(&device.cookie).await.status, StatusCode::UNAUTHORIZED);
    }
}

#[tokio::test]
async fn changing_the_password_retires_old_access_tokens() {
    let s = Server::start().await;
    s.account("ch@test.dev").await;
    let device = s.sign_in("ch@test.dev").await;
    let wrong = json!({ "current_password": "nope nope nope", "new_password": "another fine passphrase" });
    assert_eq!(
        s.call(Method::POST, "/change-password", wrong, Some(&device.access), None)
            .await
            .status,
        StatusCode::BAD_REQUEST
    );
    let right = json!({ "current_password": PASSWORD, "new_password": "another fine passphrase" });
    let answer = s
        .call(Method::POST, "/change-password", right, Some(&device.access), None)
        .await;
    assert_eq!(answer.status, StatusCode::OK);
    assert_eq!(s.me(&device.access).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(
        s.me(answer.body["access_token"].as_str().unwrap()).await.status,
        StatusCode::OK
    );
    signin(s.refresh(&device.cookie).await);
}

#[tokio::test]
async fn logout_and_username_change() {
    let s = Server::start().await;
    s.account("l@test.dev").await;
    let device = s.sign_in("l@test.dev").await;
    let renamed = s
        .call(
            Method::PATCH,
            "/me",
            json!({ "username": "Rahim_1" }),
            Some(&device.access),
            None,
        )
        .await;
    assert_eq!(renamed.status, StatusCode::OK);
    let device = signin(s.login("rahim_1", PASSWORD).await);
    let out = s
        .call(Method::POST, "/logout", Value::Null, None, Some(&device.cookie))
        .await;
    assert_eq!(out.status, StatusCode::NO_CONTENT);
    assert!(out.cookie.unwrap().contains("Max-Age=0"));
    assert_eq!(s.me(&device.access).await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn other_origins_are_refused() {
    let s = Server::start().await;
    for origin in [None, Some("https://evil.test"), Some("https://app.test.evil.test")] {
        let mut request = s.http.post(format!("{}/api/auth/v1/logout", s.base));
        if let Some(origin) = origin {
            request = request.header(header::ORIGIN, origin);
        }
        assert_eq!(request.send().await.unwrap().status(), StatusCode::FORBIDDEN);
    }
}

#[tokio::test]
async fn migrated_accounts_keep_their_id_and_get_a_stronger_hash() {
    let s = Server::start().await;
    let id = uuid::Uuid::new_v4();
    sqlx::query(
        "insert into iam.users (id, email, username, password_hash, status, email_verified_at) \
         values ($1, 'old@test.dev', 'old_user', $2, 'active', now())",
    )
    .bind(id)
    .bind(bcrypt::hash(PASSWORD, 6).unwrap())
    .execute(s.store.pool())
    .await
    .unwrap();
    let device = s.sign_in("old@test.dev").await;
    assert_eq!(s.me(&device.access).await.body["id"], id.to_string());
    let user = s.store.user_by_id(id).await.unwrap().unwrap();
    assert!(user.password_hash.starts_with("$argon2id$"));
    s.sign_in("old@test.dev").await;
}

// ---- second factor ----

fn unix_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs()
}

fn base32_decode(text: &str) -> Vec<u8> {
    let (mut out, mut buffer, mut bits) = (vec![], 0u32, 0);
    for c in text.chars() {
        let v = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".find(c).unwrap() as u32;
        buffer = (buffer << 5) | v;
        bits += 5;
        if bits >= 8 {
            bits -= 8;
            out.push((buffer >> bits) as u8);
        }
    }
    out
}

struct Enrolled {
    seed: Vec<u8>,
    recovery: Vec<String>,
    device: Signin,
}

impl Server {
    async fn authed(&self, path: &str, body: Value, device: &Signin) -> Answer {
        self.call(Method::POST, path, body, Some(&device.access), None).await
    }

    async fn enrol(&self, email: &str) -> Enrolled {
        self.account(email).await;
        let device = self.sign_in(email).await;
        let setup = self
            .authed("/mfa/totp/setup", json!({ "password": PASSWORD }), &device)
            .await;
        assert_eq!(setup.status, StatusCode::OK, "{}", setup.body);
        let seed = base32_decode(setup.body["secret"].as_str().unwrap());
        // The previous step, so the current one is still unused for the test that follows.
        let code = totp::current_code(&seed, unix_now() - 30);
        let done = self.authed("/mfa/totp/confirm", json!({ "code": code }), &device).await;
        assert_eq!(done.status, StatusCode::OK, "{}", done.body);
        let recovery = serde_json::from_value(done.body["recovery_codes"].clone()).unwrap();
        Enrolled { seed, recovery, device }
    }

    async fn challenge(&self, email: &str) -> String {
        let answer = self.login(email, PASSWORD).await;
        assert_eq!(answer.status, StatusCode::OK);
        assert!(
            answer.cookie.is_none() && answer.body["access_token"].is_null(),
            "no session from a password alone"
        );
        answer.body["mfa_token"].as_str().unwrap().into()
    }

    async fn second(&self, token: &str, code: &str) -> Answer {
        self.post("/login/mfa", json!({ "mfa_token": token, "code": code }))
            .await
    }
}

#[tokio::test]
async fn the_password_alone_neither_signs_in_nor_ends_a_session() {
    let s = Server::start().await;
    let user = s.enrol("m@test.dev").await;
    assert_eq!(user.recovery.len(), 10);
    let token = s.challenge("m@test.dev").await;
    assert_eq!(
        s.me(&user.device.access).await.status,
        StatusCode::OK,
        "the old session survives"
    );

    let code = totp::current_code(&user.seed, unix_now());
    let device = signin(s.second(&token, &code).await);
    assert_eq!(s.me(&device.access).await.status, StatusCode::OK);
    assert_eq!(s.me(&user.device.access).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.live_sessions().await, 1);

    // Neither the challenge nor the code works a second time.
    assert_eq!(s.second(&token, &code).await.status, StatusCode::UNAUTHORIZED);
    let again = s.challenge("m@test.dev").await;
    assert_eq!(s.second(&again, &code).await.status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn recovery_codes_work_once() {
    let s = Server::start().await;
    let user = s.enrol("rc@test.dev").await;
    let typed = user.recovery[0].to_lowercase().replace('-', " ");
    let token = s.challenge("rc@test.dev").await;
    let device = signin(s.second(&token, &typed).await);
    let token = s.challenge("rc@test.dev").await;
    assert_eq!(
        s.second(&token, &user.recovery[0]).await.status,
        StatusCode::BAD_REQUEST
    );
    let status = s
        .call(Method::GET, "/mfa", Value::Null, Some(&device.access), None)
        .await;
    assert_eq!(status.body, json!({ "enabled": true, "recovery_codes_left": 9 }));
}

#[tokio::test]
async fn code_guessing_is_throttled_even_across_new_challenges() {
    let s = Server::start().await;
    let user = s.enrol("g@test.dev").await;
    for _ in 0..5 {
        let token = s.challenge("g@test.dev").await;
        assert_eq!(s.second(&token, "not-a-code").await.status, StatusCode::BAD_REQUEST);
    }
    let token = s.challenge("g@test.dev").await;
    assert_eq!(
        s.second(&token, &user.recovery[0]).await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
}

#[tokio::test]
async fn a_password_reset_keeps_the_second_factor_and_voids_the_challenge() {
    let s = Server::start().await;
    let user = s.enrol("pr@test.dev").await;
    let stale = s.challenge("pr@test.dev").await;
    s.post("/forgot-password", json!({ "email": "pr@test.dev" })).await;
    let link = s.mailed_token("pr@test.dev", "reset-password").await;
    s.post(
        "/reset-password",
        json!({ "token": link, "password": "another fine passphrase" }),
    )
    .await;
    assert_eq!(
        s.second(&stale, &user.recovery[0]).await.status,
        StatusCode::UNAUTHORIZED
    );
    let answer = s.login("pr@test.dev", "another fine passphrase").await;
    assert_eq!(answer.body["mfa_required"], true);
}

#[tokio::test]
async fn expired_challenges_are_refused() {
    let s = Server::start().await;
    let user = s.enrol("x@test.dev").await;
    let token = s.challenge("x@test.dev").await;
    s.run("update iam.one_time_tokens set expires_at = now() - interval '1 second'")
        .await;
    assert_eq!(
        s.second(&token, &user.recovery[0]).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[tokio::test]
async fn turning_it_off_needs_password_and_code_and_the_secret_is_encrypted() {
    let s = Server::start().await;
    let user = s.enrol("off@test.dev").await;
    let (stored,): (Vec<u8>,) = sqlx::query_as("select secret from iam.totp")
        .fetch_one(s.store.pool())
        .await
        .unwrap();
    assert!(!stored.windows(user.seed.len()).any(|w| w == user.seed.as_slice()));

    let again = s
        .authed("/mfa/totp/setup", json!({ "password": PASSWORD }), &user.device)
        .await;
    assert_eq!(
        again.status,
        StatusCode::CONFLICT,
        "an enabled factor cannot be silently replaced"
    );
    for body in [
        json!({ "password": "wrong password here", "code": user.recovery[1] }),
        json!({ "password": PASSWORD, "code": "000" }),
    ] {
        assert_eq!(
            s.authed("/mfa/totp/disable", body, &user.device).await.status,
            StatusCode::BAD_REQUEST
        );
    }
    let fresh = json!({ "password": PASSWORD, "code": user.recovery[1] });
    let replaced = s.authed("/mfa/recovery-codes", fresh, &user.device).await;
    assert_eq!(replaced.status, StatusCode::OK);
    let code = replaced.body["recovery_codes"][0].clone();
    let off = s
        .authed(
            "/mfa/totp/disable",
            json!({ "password": PASSWORD, "code": code }),
            &user.device,
        )
        .await;
    assert_eq!(off.status, StatusCode::NO_CONTENT);
    s.sign_in("off@test.dev").await;
}

// ---- roles and staff actions ----

struct Staff {
    id: String,
    device: Signin,
    recovery: Vec<String>,
}

impl Server {
    /// An account with two-step sign-in, given a role directly, signed in with a code.
    async fn staff(&self, email: &str, role: &str) -> Staff {
        let user = self.enrol(email).await;
        sqlx::query("update iam.users set role = $2 where email = $1")
            .bind(email)
            .bind(role)
            .execute(self.store.pool())
            .await
            .unwrap();
        let token = self.challenge(email).await;
        let device = signin(self.second(&token, &user.recovery[0]).await);
        let id = self.me(&device.access).await.body["id"].as_str().unwrap().into();
        Staff {
            id,
            device,
            recovery: user.recovery,
        }
    }

    async fn act(&self, actor: &Staff, target: &str, what: &str, body: Value) -> Answer {
        self.authed(&format!("/admin/users/{target}/{what}"), body, &actor.device)
            .await
    }

    async fn get_as(&self, path: &str, device: &Signin) -> Answer {
        self.call(Method::GET, path, Value::Null, Some(&device.access), None)
            .await
    }
}

fn error(answer: &Answer) -> (StatusCode, &str) {
    (answer.status, answer.body["error"].as_str().unwrap_or(""))
}

#[tokio::test]
async fn students_and_staff_without_a_code_session_are_kept_out() {
    let s = Server::start().await;
    s.account("kid@test.dev").await;
    let kid = s.sign_in("kid@test.dev").await;
    assert_eq!(
        error(&s.get_as("/admin/users", &kid).await),
        (StatusCode::FORBIDDEN, "forbidden")
    );

    // A role alone is not enough: this session never proved a second factor.
    s.run("update iam.users set role = 'super_admin'").await;
    assert_eq!(
        error(&s.get_as("/admin/users", &kid).await),
        (StatusCode::FORBIDDEN, "second_factor_required")
    );
}

#[tokio::test]
async fn a_staff_role_needs_two_step_sign_in_first_and_cannot_drop_it() {
    let s = Server::start().await;
    let boss = s.staff("boss@test.dev", "admin").await;
    s.account("new@test.dev").await;
    let plain = s.sign_in("new@test.dev").await;
    let id = s.me(&plain.access).await.body["id"].as_str().unwrap().to_string();
    let answer = s.act(&boss, &id, "role", json!({ "role": "editor" })).await;
    assert_eq!(error(&answer), (StatusCode::CONFLICT, "target_needs_second_factor"));

    let off = json!({ "password": PASSWORD, "code": boss.recovery[1] });
    let answer = s.authed("/mfa/totp/disable", off, &boss.device).await;
    assert_eq!(error(&answer), (StatusCode::FORBIDDEN, "second_factor_required"));
}

#[tokio::test]
async fn role_changes_follow_rank_and_end_the_targets_session() {
    let s = Server::start().await;
    let boss = s.staff("boss@test.dev", "admin").await;
    let peer = s.staff("peer@test.dev", "admin").await;
    let top = s.staff("top@test.dev", "super_admin").await;
    let helper = s.staff("help@test.dev", "support").await;

    for (target, role) in [
        (&peer.id, "student"),
        (&top.id, "student"),
        (&helper.id, "admin"),
        (&boss.id, "super_admin"),
    ] {
        let answer = s.act(&boss, target, "role", json!({ "role": role })).await;
        assert_eq!(answer.status, StatusCode::FORBIDDEN, "admin must not set {role} there");
    }
    assert_eq!(
        s.act(&boss, &helper.id, "role", json!({ "role": "moderator" }))
            .await
            .status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(s.me(&helper.device.access).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(
        s.act(&top, &boss.id, "role", json!({ "role": "student" })).await.status,
        StatusCode::NO_CONTENT
    );

    let events = s.get_as("/admin/audit", &top.device).await.body["events"].clone();
    assert!(events
        .as_array()
        .unwrap()
        .iter()
        .any(|e| e["event"] == "role_changed" && e["actor_id"] == top.id.as_str()));
}

#[tokio::test]
async fn two_super_admins_cannot_demote_each_other_at_once() {
    let s = Server::start().await;
    let a = s.staff("a@test.dev", "super_admin").await;
    let b = s.staff("b@test.dev", "super_admin").await;
    let (a_id, b_id): (uuid::Uuid, uuid::Uuid) = (a.id.parse().unwrap(), b.id.parse().unwrap());
    for _ in 0..20 {
        s.run("update iam.users set role = 'super_admin'").await;
        let demote = |from, to| {
            let store = s.store.clone();
            tokio::spawn(async move {
                let action = auth_store::Action::SetRole(auth_core::roles::Role::Student);
                store.act(from, to, action, &Client::default()).await.unwrap()
            })
        };
        let (x, y) = (demote(a_id, b_id), demote(b_id, a_id));
        let done = [x.await.unwrap(), y.await.unwrap()];
        assert_eq!(done.iter().filter(|o| **o == auth_store::Outcome::Done).count(), 1);
    }
}

#[tokio::test]
async fn sensitive_actions_need_a_recent_code() {
    let s = Server::start().await;
    let boss = s.staff("boss@test.dev", "admin").await;
    s.account("kid@test.dev").await;
    let kid = s.sign_in("kid@test.dev").await;
    let id = s.me(&kid.access).await.body["id"].as_str().unwrap().to_string();

    s.run("update iam.sessions set mfa_at = now() - interval '11 minutes' where mfa_at is not null")
        .await;
    assert_eq!(
        error(&s.act(&boss, &id, "suspend", Value::Null).await),
        (StatusCode::FORBIDDEN, "code_needed")
    );
    assert_eq!(
        s.get_as("/admin/users?search=kid", &boss.device).await.body["users"][0]["id"],
        id.as_str()
    );

    let proof = json!({ "code": boss.recovery[1] });
    assert_eq!(
        s.authed("/mfa/step-up", proof, &boss.device).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        s.act(&boss, &id, "suspend", Value::Null).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(s.me(&kid.access).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(s.login("kid@test.dev", PASSWORD).await.status, StatusCode::FORBIDDEN);
    assert_eq!(
        s.act(&boss, &id, "restore", Value::Null).await.status,
        StatusCode::NO_CONTENT
    );
    s.sign_in("kid@test.dev").await;
    assert_eq!(
        s.act(&boss, &id, "sign-out", Value::Null).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(s.live_sessions().await, 1, "only the admin remains");
}

#[tokio::test]
async fn support_cannot_suspend_and_only_super_admins_reset_a_second_factor() {
    let s = Server::start().await;
    let helper = s.staff("help@test.dev", "support").await;
    let boss = s.staff("boss@test.dev", "admin").await;
    let top = s.staff("top@test.dev", "super_admin").await;
    let editor = s.staff("ed@test.dev", "editor").await;
    assert_eq!(
        s.act(&helper, &editor.id, "suspend", Value::Null).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        s.act(&helper, &editor.id, "sign-out", Value::Null).await.status,
        StatusCode::FORBIDDEN,
        "equal rank"
    );
    assert_eq!(
        s.act(&boss, &editor.id, "reset-second-factor", Value::Null)
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        s.act(&top, &editor.id, "reset-second-factor", Value::Null).await.status,
        StatusCode::NO_CONTENT
    );
    let back = s.sign_in("ed@test.dev").await;
    assert_eq!(s.me(&back.access).await.body["role"], "student");
}

#[tokio::test]
async fn the_first_super_admin_is_made_once_and_only_with_two_step_on() {
    use auth_store::Outcome;
    let s = Server::start().await;
    s.account("plain@test.dev").await;
    let refused = s.store.first_super_admin("plain@test.dev").await.unwrap();
    assert_eq!(refused, Outcome::TargetNeedsSecondFactor);
    s.enrol("one@test.dev").await;
    s.enrol("two@test.dev").await;
    assert_eq!(s.store.first_super_admin("one@test.dev").await.unwrap(), Outcome::Done);
    assert_eq!(
        s.store.first_super_admin("two@test.dev").await.unwrap(),
        Outcome::Forbidden
    );
}

// ---- the application's own database functions, on a copy of its real schema ----

impl Server {
    /// Loads every application migration from the repository on top of the identity tables.
    async fn with_application() -> Server {
        let s = Server::start().await;
        let root = concat!(env!("CARGO_MANIFEST_DIR"), "/../../..");
        let mut files: Vec<_> = std::fs::read_dir(format!("{root}/supabase/migrations"))
            .unwrap()
            .map(|e| e.unwrap().path())
            .collect();
        files.sort();
        s.script(include_str!("support/supabase_stub.sql").to_string()).await;
        for file in files {
            // Hosted extensions are replaced by the stand-ins above.
            let sql: String = std::fs::read_to_string(&file)
                .unwrap()
                .lines()
                .filter(|l| !l.to_lowercase().starts_with("create extension"))
                .map(|l| format!("{l}\n"))
                .collect();
            s.script(sql).await;
        }
        s.script(include_str!("../../../supabase/bridge.sql").to_string()).await;
        s.script(std::fs::read_to_string(format!("{root}/supabase/tests/seed.sql")).unwrap())
            .await;
        s
    }

    async fn script(&self, sql: String) {
        sqlx::raw_sql(sqlx::AssertSqlSafe(sql))
            .execute(self.store.pool())
            .await
            .unwrap();
    }

    async fn rpc(&self, function: &str, args: Value, device: Option<&Signin>) -> Answer {
        let mut request = self
            .http
            .post(format!("{}/api/rpc/{function}", self.base))
            .header(header::ORIGIN, ORIGIN);
        if let Some(device) = device {
            request = request.bearer_auth(&device.access);
        }
        let response = request.json(&args).send().await.unwrap();
        let status = response.status();
        let body = serde_json::from_slice(&response.bytes().await.unwrap()).unwrap_or(Value::Null);
        Answer {
            status,
            body,
            cookie: None,
        }
    }

    async fn topics(&self) -> Value {
        let (topics,): (Value,) = sqlx::query_as("select jsonb_agg(id) from public.topics")
            .fetch_one(self.store.pool())
            .await
            .unwrap();
        topics
    }
}

#[tokio::test]
async fn a_rust_account_can_practise_with_the_existing_database_rules() {
    let s = Server::with_application().await;
    s.account("learner@test.dev").await;
    let me = s.sign_in("learner@test.dev").await;

    let made = s
        .rpc("create_session", json!({ "p_topics": s.topics().await, "p_filter": "all", "p_difficulty": ["easy","medium","hard"], "p_count": 5, "p_mode": "tutor" }), Some(&me))
        .await;
    assert_eq!(made.status, StatusCode::OK, "{}", made.body);
    let session = made.body.clone();
    let answered = s
        .rpc(
            "answer_question",
            json!({ "p_session": session, "p_position": 1, "p_selected": 0, "p_seconds": 5 }),
            Some(&me),
        )
        .await;
    assert_eq!((answered.status, answered.body), (StatusCode::OK, Value::Null));
    assert_eq!(
        s.rpc("finish_session", json!({ "p_session": session }), Some(&me))
            .await
            .status,
        StatusCode::OK
    );
    let mine = s.rpc("my_sessions", json!({}), Some(&me)).await;
    assert_eq!(mine.status, StatusCode::OK, "{}", mine.body);
    assert_eq!(
        (mine.body[0]["id"].clone(), mine.body[0]["finished"].clone()),
        (session.clone(), json!(true))
    );

    // Another learner cannot read it.
    s.account("other@test.dev").await;
    let other = s.sign_in("other@test.dev").await;
    let peek = s
        .rpc("get_session", json!({ "p_session": session }), Some(&other))
        .await;
    assert_eq!(peek.status, StatusCode::BAD_REQUEST, "{}", peek.body);
    assert_eq!(s.rpc("my_sessions", json!({}), Some(&other)).await.body, json!([]));
}

#[tokio::test]
async fn the_gateway_exposes_only_what_signed_in_users_may_run() {
    let s = Server::with_application().await;
    s.account("kid@test.dev").await;
    let kid = s.sign_in("kid@test.dev").await;

    assert_eq!(
        s.rpc("my_sessions", json!({}), None).await.status,
        StatusCode::UNAUTHORIZED
    );
    for hidden in [
        "handle_new_user",
        "no_such_thing",
        "pg_sleep",
        "my_sessions\"; drop table iam.users; --",
    ] {
        assert_eq!(
            s.rpc(&hidden.replace(' ', "%20"), json!({}), Some(&kid)).await.status,
            StatusCode::NOT_FOUND,
            "{hidden}"
        );
    }
    assert_eq!(
        s.rpc("my_sessions", json!({ "extra": 1 }), Some(&kid)).await.status,
        StatusCode::NOT_FOUND
    );
    let bad = s
        .rpc(
            "get_session",
            json!({ "p_session": "x'); drop table iam.users; --" }),
            Some(&kid),
        )
        .await;
    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
    let admin_only = s
        .rpc(
            "admin_import_questions",
            json!({ "p_items": [], "p_publish": false, "p_dry_run": true }),
            Some(&kid),
        )
        .await;
    assert!(admin_only.status.is_client_error(), "{}", admin_only.body);
    assert_eq!(s.rpc("is_admin", json!({}), Some(&kid)).await.body, json!(false));

    // Neither identity data nor migration bookkeeping is readable by application roles.
    for role in ["anon", "authenticated"] {
        let (iam, ledger): (bool, bool) = sqlx::query_as(
            "select has_schema_privilege($1, 'iam', 'usage'), has_table_privilege($1, 'public._sqlx_migrations', 'select')",
        )
        .bind(role)
        .fetch_one(s.store.pool())
        .await
        .unwrap();
        assert!(!iam && !ledger, "{role}");
    }

    // A newer sign-in closes the gateway to the old device as well.
    s.sign_in("kid@test.dev").await;
    assert_eq!(
        s.rpc("my_sessions", json!({}), Some(&kid)).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[tokio::test]
async fn application_admin_powers_require_two_step_sign_in() {
    let s = Server::with_application().await;
    let user = s.enrol("admin@test.dev").await;
    s.run("update public.profiles set role = 'admin'").await;
    // `enrol` signed in with a password only.
    let answer = s.rpc("is_admin", json!({}), Some(&user.device)).await;
    assert_eq!(error(&answer), (StatusCode::FORBIDDEN, "second_factor_required"));
    let token = s.challenge("admin@test.dev").await;
    let device = signin(s.second(&token, &user.recovery[0]).await);
    assert_eq!(s.rpc("is_admin", json!({}), Some(&device)).await.body, json!(true));
}

#[tokio::test]
async fn an_imported_account_keeps_its_id_password_and_history() {
    let s = Server::with_application().await;
    let id = uuid::Uuid::new_v4();
    sqlx::query(
        "insert into auth.users (id, email, encrypted_password, email_confirmed_at) values ($1, 'old@test.dev', $2, now())",
    )
    .bind(id)
    .bind(bcrypt::hash(PASSWORD, 6).unwrap())
    .execute(s.store.pool())
    .await
    .unwrap();
    s.script(include_str!("../../../supabase/import_accounts.sql").to_string())
        .await;
    let device = s.sign_in("old@test.dev").await;
    assert_eq!(s.me(&device.access).await.body["id"], id.to_string());
    assert_eq!(
        s.rpc("my_sessions", json!({}), Some(&device)).await.status,
        StatusCode::OK
    );
}
