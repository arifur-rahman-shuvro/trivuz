# Database schema

Source of truth: [`migrations/`](../../auth-platform/crates/auth-store/migrations). Schema `iam`.

| Table | Purpose |
| --- | --- |
| users | UUID, email, username, hash, status, role, auth_version |
| sessions | One row per sign-in; unique index allows one unrevoked row per user |
| refresh_tokens | Digests; a session is the token family |
| one_time_tokens | Verification and reset digests |
| totp | Encrypted authenticator secret, last accepted time step |
| recovery_codes | Digests of single-use codes |
| rate_hits | Sliding-window attempt counter |
| audit_events | Security events |

Not yet built: a cleanup job for old sessions, tokens, rate hits and audit events.
