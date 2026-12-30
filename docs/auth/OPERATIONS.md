# Operations

**First super admin.** The person registers, verifies and turns on two-step sign-in; then on the server run `auth-api first-super-admin their@email`. It works only while no super admin exists. Create a second one as a backup.

**Administration.** No admin screens yet; use the staff API. In an emergency, to suspend a user as a database operator:
`update iam.users set status = 'suspended' where lower(email) = lower('...');` (effective on the next request).

**Sign one user out.** `update iam.sessions set revoked_at = now(), revoked_reason = 'operator' where user_id = '...' and revoked_at is null;`

**Lost authenticator and recovery codes.** After confirming identity by a separate, agreed process:
`delete from iam.totp where user_id = '...'; delete from iam.recovery_codes where user_id = '...';`

**Encryption key.** Back up `AUTH_ENCRYPTION_KEY` separately from the database. It cannot yet be rotated without users setting up two-step sign-in again.

**Key rotation.** Run `auth-api keygen`; set the new key as `AUTH_SIGNING_KEY`, the old one in `AUTH_RETIRED_KEYS`; restart; after 15 minutes remove the old one. For a leaked key, do not retain it.

**Backup.** `pg_dump --format=custom` on a schedule, stored encrypted and off the host.
**Restore.** `pg_restore` into an empty database, start the server, check `/ready`. Then revoke all sessions, because a restore can bring back revoked ones. Restores have not been rehearsed.

**Troubleshooting.**

| Symptom | Check |
| --- | --- |
| Every POST gets 403 | `AUTH_APP_ORIGIN` must equal the browser's origin exactly |
| Signed out repeatedly | Parallel refreshes, or the account is used elsewhere |
| No mail | SMTP settings and `mail delivery failed` in logs |
| 429 for many users | Proxy address is being used; set `AUTH_TRUSTED_IP_HEADER` |
