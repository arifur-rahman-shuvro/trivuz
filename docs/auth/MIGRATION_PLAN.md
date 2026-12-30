# Migration from Supabase Auth

Nothing here has been run. Production changes need the owner's authorisation.

Role names match the current app's, plus moderator and super_admin. Imported staff must turn on two-step sign-in before using the staff API.

1. Finish roadmap phases 4 and 5; the application's database rules depend on Supabase Auth until then.
2. On a staging copy, import into `iam.users`: the same `id`, email, bcrypt hash, confirmation time, and the username from the profile. No import tool exists yet.
3. Verify counts and that every ID matches its profile; test sign-in with test accounts.
4. Back up production. Announce that everyone must sign in again.
5. Switch the frontend. Keep Supabase intact and unchanged for rollback.
6. Rollback: redeploy the previous frontend. Password changes made after the switch are not copied back, so affected users would reset.
7. Remove the old system only after a stable period and separate authorisation.
