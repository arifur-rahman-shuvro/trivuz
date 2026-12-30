# Security specification

- **Passwords:** 10 characters minimum, 1024 bytes maximum, no composition rules. Argon2id with the library's default parameters.
- **Tokens:** 256 random bits; only SHA-256 digests stored. Verify link 24 h, reset link 30 min, both single use, newest replaces older. Links carry the token in the URL fragment.
- **Cookie:** `__Secure-refresh`; HttpOnly, Secure, SameSite=Strict, Path=/api/auth/v1.
- **Second factor:** RFC 6238 (SHA-1, 6 digits, 30 s, one step of drift); each code is accepted once. Secrets are AES-256-GCM encrypted with a key outside the database, bound to the user ID. Recovery codes: 80 bits, stored as digests, single use. 5 code attempts per 15 min and 20 per day per account.
- **Staff:** role read from the database on every request, never from the token; two-step session required; code from the last 10 minutes for changes; actor authority re-checked under row locks; role changes end the target's session.
- **CSRF:** every state-changing request must carry the exact application `Origin`. There is no CORS support.
- **Enumeration:** register, resend and forgot answer identically; unknown and wrong-password logins match and both do Argon2 work. Response timing is not formally measured.
- **Throttling:** 5 failed logins per account per 15 min; 30 per address; mail 3 per recipient and 20 per address per hour; registration 10 per address per hour.
- **Logging:** no passwords or tokens. The development console mailer prints links and only starts for a `http://localhost` app origin without SMTP.
- **Transport:** TLS ends at the proxy. Use `sslmode=verify-full` for a remote database. SMTP must use TLS.
