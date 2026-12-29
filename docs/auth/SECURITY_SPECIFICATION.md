# Security specification

- **Passwords:** 10 characters minimum, 1024 bytes maximum, no composition rules. Argon2id with the library's default parameters.
- **Tokens:** 256 random bits; only SHA-256 digests stored. Verify link 24 h, reset link 30 min, both single use, newest replaces older. Links carry the token in the URL fragment.
- **Cookie:** `__Secure-refresh`; HttpOnly, Secure, SameSite=Strict, Path=/api/auth/v1.
- **CSRF:** every state-changing request must carry the exact application `Origin`. There is no CORS support.
- **Enumeration:** register, resend and forgot answer identically; unknown and wrong-password logins match and both do Argon2 work. Response timing is not formally measured.
- **Throttling:** 5 failed logins per account per 15 min; 30 per address; mail 3 per recipient and 20 per address per hour; registration 10 per address per hour.
- **Logging:** no passwords or tokens. The development console mailer prints links and only starts for a `http://localhost` app origin without SMTP.
- **Transport:** TLS ends at the proxy. Use `sslmode=verify-full` for a remote database. SMTP must use TLS.
