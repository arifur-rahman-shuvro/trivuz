# Testing

```sh
AUTH_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres cargo test
cargo fmt --check && cargo clippy --all-targets -- -D warnings
cargo deny check
```

- Unit tests (`auth-core`): hashing, bcrypt compatibility, tokens, key rotation.
- End to end (`apps/auth-api/tests`): real HTTP and PostgreSQL, a fresh database per test (left behind afterwards; use a disposable server). Covers single session under concurrency, rotation and replay, reset, enumeration, throttling, origin checks, suspension, expiry.
- CI: `.github/workflows/auth-platform.yml`.
- Missing: load tests, fuzzing, real SMTP, browser tests, penetration test.
