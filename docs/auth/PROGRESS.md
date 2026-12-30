# Progress (2026-12-30)

| Feature | Status |
| --- | --- |
| Register, email verification (link + password), resend | Fully implemented |
| Login by email or username, logout | Fully implemented |
| One active session per account | Fully implemented |
| Access tokens (Ed25519), rotating refresh tokens, replay detection | Fully implemented |
| Forgot, reset and change password | Fully implemented |
| Profile read, username change | Fully implemented |
| Two-step sign-in: authenticator app and recovery codes | Fully implemented (opt-in for students, required for staff) |
| Attempt throttling, origin check, security headers | Fully implemented |
| Audit events | Partially implemented (recorded, latest 100 readable; no retention job) |
| Signing key rotation | Foundation prepared (retired keys verify; manual) |
| Moving old accounts (bcrypt, same user ID) | Foundation prepared (hashes accepted; no import tool) |
| Passkeys, Google sign-in | Not implemented |
| Encryption key rotation for authenticator secrets | Not implemented |
| Roles, permissions and staff API (list, role, suspend, sign out, reset second factor, audit) | Fully implemented |
| Admin screens; enforcing permissions on application content | Not implemented |
| Risk engine, security centre UI, frontend integration | Not implemented |
| Calling the app's database functions from Rust ([gateway](DATA_GATEWAY.md)) | Foundation prepared (prototype) |
| Direct table queries, file storage, push through Rust | Not implemented |
| Hosting and production cutover | Not implemented (needs owner authorisation) |

"Fully implemented" means covered by tests against a real local PostgreSQL 16 server.
It does not mean deployed, load tested or independently reviewed. SMTP delivery has not been
tried against a real mail server.
