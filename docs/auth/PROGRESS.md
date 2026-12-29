# Progress (2026-12-30)

| Feature | Status |
| --- | --- |
| Register, email verification (link + password), resend | Fully implemented |
| Login by email or username, logout | Fully implemented |
| One active session per account | Fully implemented |
| Access tokens (Ed25519), rotating refresh tokens, replay detection | Fully implemented |
| Forgot, reset and change password | Fully implemented |
| Profile read, username change | Fully implemented |
| Two-step sign-in: authenticator app and recovery codes | Fully implemented (opt-in; not yet mandatory for admins) |
| Attempt throttling, origin check, security headers | Fully implemented |
| Audit events | Partially implemented (recorded; no viewer, no retention job) |
| Signing key rotation | Foundation prepared (retired keys verify; manual) |
| Moving old accounts (bcrypt, same user ID) | Foundation prepared (hashes accepted; no import tool) |
| Passkeys, Google sign-in | Not implemented |
| Encryption key rotation for authenticator secrets | Not implemented |
| Roles and permissions, admin platform | Not implemented |
| Risk engine, security centre UI, frontend integration | Not implemented |
| Application data API, file storage, push (replacing Supabase) | Not implemented |
| Hosting and production cutover | Not implemented (needs owner authorisation) |

"Fully implemented" means covered by tests against a real local PostgreSQL 16 server.
It does not mean deployed, load tested or independently reviewed. SMTP delivery has not been
tried against a real mail server.
