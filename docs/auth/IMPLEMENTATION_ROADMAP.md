# Roadmap

Each phase ships with tests and leaves the live application working.

1. **Core identity** (done): accounts, sessions, tokens, password recovery.
2. **Second factors**: TOTP with encrypted secrets and single-use recovery codes (done). Step-up for staff actions and mandatory use for staff are done.
3. **Roles and administration** (server done): roles, permission checks and audited staff actions. Admin screens are still to do.
4. **Application backend in Rust** (prototype done): data and files stay in Supabase; the app reaches them only through our server. See [DATA_GATEWAY](DATA_GATEWAY.md). Next: table queries, storage, push.
5. **Frontend switch**: sign-in screens use this API; access token in memory; single shared refresh across tabs; security page.
6. **Migration rehearsal**: import a copy of the data into staging, compare, test rollback.
7. **Passkeys, Google sign-in, risk signals, breached-password check.**
8. **Cutover** (owner authorisation required): see [MIGRATION_PLAN](MIGRATION_PLAN.md).
