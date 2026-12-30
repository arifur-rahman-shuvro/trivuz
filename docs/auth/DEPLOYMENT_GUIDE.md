# Deployment (not done yet)

Choosing and paying for a host needs the owner's authorisation.

1. Provision PostgreSQL with backups, and a host for a Linux binary.
2. `cargo build --release --locked`; artefact `target/release/auth-api`.
3. Set secrets in the host's secret store, never in the repository.
4. Run `auth-api migrate` with a schema-owner role; run `serve` with a role limited to reading and writing `iam`.
5. Put an HTTPS reverse proxy in front, on the web app's origin; set `AUTH_TRUSTED_IP_HEADER` to the header it overwrites.
6. Check `/health` and `/ready`; test registration with a real mailbox.

No Dockerfile or infrastructure code exists yet.
