# Architecture

A modular monolith: one binary, three crates.

```
apps/auth-api      HTTP (Axum): routes, cookies, origin check, mail
crates/auth-store  PostgreSQL (SQLx): users, sessions, tokens, throttling, audit
crates/auth-core   No I/O: Argon2id, random tokens, Ed25519 access tokens
```

- PostgreSQL is the only authority. No Redis: one less thing to run at this size.
- Every authenticated request verifies the signature **and** reads the session row, so revocation is immediate.
- Argon2 runs on blocking threads, at most four at once.
- Mail is sent in a detached task, so response time does not depend on mail delivery. A failed message is logged and not retried (the user can ask again).
- The server is a long-running process. It cannot run on Cloudflare Workers, where the web app is hosted; it needs a host that runs containers or Linux binaries, plus PostgreSQL.
- Cookies are `SameSite=Strict`, so the API must be served from the same site as the web app (same domain or a subdomain of a domain we own; `workers.dev` subdomains do not count as the same site).
