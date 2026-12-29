# API

Base path `/api/auth/v1`, JSON, bodies up to 16 KB. Non-GET requests need the application's `Origin`.

| Method, path | Body | Success |
| --- | --- | --- |
| POST /register | email, password | 202 |
| POST /verify-email | token, password | 204 |
| POST /resend-verification | email | 202 |
| POST /login | login (email or username), password | 200 access token + cookie |
| POST /refresh | cookie | 200 access token + new cookie |
| POST /logout | cookie | 204 |
| POST /forgot-password | email | 202 |
| POST /reset-password | token, password | 204 |
| POST /change-password (Bearer) | current_password, new_password | 200 new access token |
| GET /me (Bearer) | | id, email, username, email_verified |
| PATCH /me (Bearer) | username (3-30: letters, digits, `.` `_`) | profile |

### Two-step sign-in

When it is on, `POST /login` returns `{"mfa_required": true, "mfa_token"}` with no cookie, and no session is ended. The challenge lasts 5 minutes. `code` is a 6-digit authenticator code or a recovery code.

| Method, path | Body | Success |
| --- | --- | --- |
| POST /login/mfa | mfa_token, code | 200 access token + cookie |
| GET /mfa (Bearer) | | enabled, recovery_codes_left |
| POST /mfa/totp/setup (Bearer) | password | secret, otpauth_uri |
| POST /mfa/totp/confirm (Bearer) | code | 10 recovery codes, shown once |
| POST /mfa/totp/disable (Bearer) | password, code | 204 |
| POST /mfa/recovery-codes (Bearer) | password, code | 10 new codes |

Setup while already on returns 409 `already_enabled`.

`GET /health`, `GET /ready` (checks the database).

Errors: `{"error": code, "message": text}` with codes `invalid_request` 400, `invalid_credentials`, `unauthenticated`, `session_ended` 401, `email_unverified`, `account_unavailable`, `forbidden` 403, `username_taken` 409, `too_many_requests` 429, `internal` 500. A body that is not valid JSON gets the framework's plain-text 400, 415 or 422.
