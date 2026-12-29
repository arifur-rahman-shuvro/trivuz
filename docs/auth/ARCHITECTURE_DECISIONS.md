# Decisions

| # | Decision | Reason | Cost |
| - | --- | --- | --- |
| 1 | Rust, Axum, SQLx, PostgreSQL | Owner requirement: self-built, no hosted auth | We own patching, hosting and on-call |
| 2 | Session row checked on every request | A signed token alone cannot be revoked | One query per request |
| 3 | Partial unique index: one live session per user | The database enforces the rule even if code is wrong | Multi-device needs a schema change |
| 4 | Lock the user row first in every session transaction | Serialises login, refresh and reset without deadlocks | Per-account operations queue |
| 5 | A replayed refresh token ends the session | Assume theft | Clients must never refresh twice in parallel |
| 6 | Ed25519 tokens, 10 minutes, key ID in header | Small, fast, rotatable | Rotation is manual for now |
| 7 | Random username at registration, chosen later | Asking for one would reveal whether an email is registered | One extra step for the user |
| 8 | Verification needs link **and** password | Stops someone pre-registering another person's email | One extra field |
| 9 | Accept bcrypt, rehash on login | Move existing users without resets | bcrypt code stays until all have signed in |
