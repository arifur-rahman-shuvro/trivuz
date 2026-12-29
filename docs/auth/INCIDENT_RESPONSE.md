# Incident response

1. Record the time and what was seen; keep `iam.audit_events` and server logs.
2. Contain:
   - One account: suspend it and revoke its session ([OPERATIONS](OPERATIONS.md)).
   - Signing key: rotate without retaining the old key.
   - Database credentials or contents: rotate credentials, revoke all sessions, delete all one-time tokens, require password resets.
3. Fix the cause and add a test.
4. Tell affected users and meet any legal notice duty. Bulk messages to real users need the owner's authorisation.
5. Write down what happened and what changes.
