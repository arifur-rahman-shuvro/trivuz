# Data gateway (prototype)

Decision (2026-12-30): **data stays in Supabase (PostgreSQL and file storage); the backend is our own, in Rust.**

`POST /api/rpc/{function}` takes named arguments as JSON and runs the existing database function as the signed-in user: the same role and claims Supabase's API would set, so permission checks and row-level security are unchanged. Off unless `AUTH_DATA_GATEWAY=1`. Staff profiles need a two-step session. Refusals return `{"error":"refused","code","message"}`.

`supabase/bridge.sql` adds the `auth.users` anchor row the application tables require; `supabase/import_accounts.sql` copies existing accounts. Both live in `auth-platform/`.

## Proven, on plain PostgreSQL with stand-ins for Supabase's schemas
All application migrations load; a Rust account practises a question set; other users cannot read it; hidden functions are refused; an imported account keeps its ID and password.

## Not proven or not built
- Nothing has run against a real Supabase project, including inserting into its real `auth.users`.
- Only a few of the roughly 90 functions the app calls were exercised.
- About 60 direct table queries in the web app still need functions or endpoints.
- File upload/download (Storage) and push notifications.
- Request limits on the gateway.
- The web app still uses Supabase directly. Roles in `profiles` and `iam.users` are not kept in step after import.
- A least-privilege database role for the service.
