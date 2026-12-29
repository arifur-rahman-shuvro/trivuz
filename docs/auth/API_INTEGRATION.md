# Frontend integration

- Keep the access token in memory only. After a reload, call `POST /refresh` (`credentials: "include"`).
- On `401 session_ended`, drop the token and show "Your session has ended".
- On `401 unauthenticated` with an expired token, refresh once, then retry.
- Allow only one refresh at a time across tabs (`navigator.locks.request("auth-refresh", ...)`).
- After `POST /login`, if `mfa_required` is true, ask for the code and call `/login/mfa`. Show `otpauth_uri` as a QR code (generate it in the browser) with the secret as text.
- Pages `/verify-email` and `/reset-password` read `#token=` from the URL, then clear it with `history.replaceState`.
- The web app and API must share a site and, without CORS support, an origin: put a reverse proxy route `/api/auth/*` in front of this server.

Not implemented: none of the current web screens call this API yet.
