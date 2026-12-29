# Roadmap

Each phase ships with tests and leaves the live application working.

1. **Core identity** (done): accounts, sessions, tokens, password recovery.
2. **Second factors**: TOTP with encrypted secrets and single-use recovery codes (done). Still to do: step-up for sensitive actions; mandatory for administrators (with phase 3).
3. **Roles and administration**: Student, Moderator, Content Editor, Support, Admin, Super Admin; permission checks in the server; audited admin actions.
4. **Application data in Rust**: replace Supabase's data API, file storage and push function. Intended approach: keep the existing PostgreSQL functions, provide our own `auth.uid()` set per transaction by the Rust server, and expose an allow-list of them over `/api/rpc`. Needs a prototype before commitment.
5. **Frontend switch**: sign-in screens use this API; access token in memory; single shared refresh across tabs; security page.
6. **Migration rehearsal**: import a copy of the data into staging, compare, test rollback.
7. **Passkeys, Google sign-in, risk signals, breached-password check.**
8. **Cutover** (owner authorisation required): see [MIGRATION_PLAN](MIGRATION_PLAN.md).
