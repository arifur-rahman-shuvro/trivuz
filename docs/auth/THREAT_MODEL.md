# Threat model

| Threat | Mitigation | Remaining risk |
| --- | --- | --- |
| Password guessing | Argon2id, per account and address limits | Attacker can lock a victim out for 15 min; distributed guessing across many accounts |
| Credential stuffing | Limits, generic errors, optional second factor | No breached-password check; second factor is opt-in |
| Compromised staff account | Required second factor, rank limits, recent code, audit, owner notified | A live admin session can act for up to 10 minutes after a code |
| Phished one-time code | Single use, 30 s steps | Real-time phishing still works; passkeys would prevent it |
| Attacker with the password blocks the second step | Code limits | The owner is locked out until the window passes; reset the password |
| Stolen refresh token | HttpOnly cookie, rotation, replay detection, single session | A thief who refreshes first holds the session until the owner signs in again |
| Stolen access token | 10 min life, session check | Usable until expiry or next login |
| XSS in the web app | Refresh token unreadable by script | Script can act while the page is open |
| CSRF | SameSite=Strict, Origin check | None known |
| Pre-registering a victim's email | Verification needs the password; reset removes attacker's password | Attacker can cause unwanted mail (throttled) |
| Mail flooding | Per recipient limit | Attacker can use up a victim's hourly allowance, delaying their reset |
| Database leak | Argon2id, token digests | Emails and audit IPs are readable |
| Signing key leak | Rotate; session check still requires a real session ID | A key holder who also learns a live session ID can impersonate that user |
| Spoofed client address | Forwarded header trusted only when configured | Misconfiguration weakens address limits |
| Compromised dependency | Lockfile, cargo-deny in CI | Not all code is reviewed |

No independent security review or penetration test has been done.
