# Session policy

**One account has at most one active interactive session.**

- Signing in revokes the previous session in the same transaction that creates the new one.
- The old access token is refused on its next request; the old refresh token cannot be used.
- Access token: 10 minutes. Refresh: rotates on every use, works once.
- A session ends after 30 days, or 7 days without use.
- Also ended by: logout, password reset, refresh replay, account suspension.
- Password change keeps the current session and invalidates earlier access tokens.

Frontend rule: all tabs must share one refresh call (for example with the Web Locks API).
Two parallel refreshes look like theft and sign the user out. A lost refresh response has the same effect.
