# Local setup

Needs Rust (stable), a C compiler and PostgreSQL 16 or newer.

```sh
cd auth-platform
createdb trivuz_auth
export AUTH_DATABASE_URL=postgresql://localhost/trivuz_auth
export AUTH_SIGNING_KEY=$(cargo run -q -- keygen)
export AUTH_ENCRYPTION_KEY=$(cargo run -q -- secretkey)
export AUTH_ISSUER=http://localhost AUTH_AUDIENCE=trivuz
export AUTH_APP_ORIGIN=http://localhost:3000 AUTH_DEV_MAIL=1
cargo run -- migrate
cargo run -- serve
```

## Environment variables

| Name | Meaning |
| --- | --- |
| AUTH_DATABASE_URL | PostgreSQL URL (secret) |
| AUTH_SIGNING_KEY | base64 PKCS#8 Ed25519 key (secret) |
| AUTH_RETIRED_KEYS | Comma-separated old keys still accepted (secret) |
| AUTH_ENCRYPTION_KEY | base64 32-byte key for authenticator secrets (secret; losing it breaks two-step sign-in) |
| AUTH_ISSUER, AUTH_AUDIENCE | Token claims |
| AUTH_APP_ORIGIN | Web app origin, https except localhost |
| AUTH_SMTP_URL | `smtps://user:pass@host:465` (secret) |
| AUTH_MAIL_FROM | Sender address |
| AUTH_DEV_MAIL | Print mail to the terminal; localhost only |
| AUTH_DATA_GATEWAY | `1` serves `/api/rpc` (prototype) |
| AUTH_BIND | Default `127.0.0.1:8080` |
| AUTH_TRUSTED_IP_HEADER | Client address header set by your proxy |
| RUST_LOG | Log filter, default `info` |
