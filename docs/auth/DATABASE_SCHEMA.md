# Database schema

Source of truth: [`0001_identity.sql`](../../auth-platform/crates/auth-store/migrations/0001_identity.sql). Schema `iam`.

| Table | Purpose |
| --- | --- |
| users | UUID, email, username, hash, status, auth_version |
| sessions | One row per sign-in; unique index allows one unrevoked row per user |
| refresh_tokens | Digests; a session is the token family |
| one_time_tokens | Verification and reset digests |
| rate_hits | Sliding-window attempt counter |
| audit_events | Security events |

Not yet built: a cleanup job for old sessions, tokens, rate hits and audit events.
