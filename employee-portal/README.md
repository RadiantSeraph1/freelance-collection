# Employee self-service portal

An internal tool where an employee enters their own details, confirms ownership
of their email with a one-time code, and the verified record is stored for HR to
review in an admin dashboard.

No external dependencies — Node.js standard library only (Node 20+).

## Fields collected

Employee name · employee number · employee hobby · age · phone number · email ·
secret employee code.

## Flow

1. **Enrol** (`/`) — the employee fills in the 7 fields.
2. **Verify** (`/verify`) — the server generates a 6-digit code, "sends" it to
   the employee's own email, and the employee enters it to prove the address is
   theirs. The record is saved only after the code checks out.
3. **Dashboard** (`/admin`) — HR signs in and sees the verified records.

## Run

```bash
ADMIN_PASSWORD='choose-a-long-password' node server.mjs
```

Then open:

- Form: http://127.0.0.1:3000/
- Admin: http://127.0.0.1:3000/admin (username `admin`, or set `ADMIN_USER`)

### Environment variables

| Variable         | Purpose                                                        |
| ---------------- | -------------------------------------------------------------- |
| `ADMIN_PASSWORD` | **Required**, 12+ characters. Admin dashboard password.        |
| `ADMIN_USER`     | Admin username (default `admin`).                              |
| `PORT` / `HOST`  | Listen address (default `127.0.0.1:3000`).                     |
| `SECURE_COOKIE`  | Set to `1` when served over HTTPS so cookies get `Secure`.     |
| `DEV_SHOW_OTP`   | Set to `1` to show the code on screen for local testing only.  |

### Connecting your own OTP system

The verify step is an **App-Store-style segmented code entry** (six auto-advancing
digit boxes). To plug in your own OTP system, replace the bodies of the two
functions in the `OTP INTEGRATION SEAM` block in `server.mjs`:

- `sendOtp(email)` — called when the employee reaches the verify step. Trigger
  your system to send the code. Return any state you want handed back at verify
  time (or `{}` if none).
- `verifyOtp(state, code, email)` — called when the employee submits the code.
  Ask your system whether it's valid and return `true`/`false`.

Keep the contract: **the system that sends the code must be the one that verifies
it**, and the entered code is never stored or logged. Both functions may be
`async`. Nothing else needs to change.

Out of the box (before you wire yours in) a built-in default generates the code,
prints it to the server console, and shows it on screen if `DEV_SHOW_OTP=1`, so
the flow is testable immediately.

## How the data is handled

- The **secret employee code** is stored only as a salted scrypt hash and is
  never displayed to anyone — the dashboard shows just "set ✓".
- The **one-time code** is generated here, verified here, and discarded. It is
  never stored.
- Verified records are written to `data/records.json`, which is git-ignored.
- The admin dashboard is password-protected with an in-memory session, login
  rate-limiting, timing-safe credential comparison, `HttpOnly`/`SameSite=Strict`
  cookies, a same-origin check on POSTs, and all output HTML-escaped.

## Before production

This is a self-contained starting point. For real use, review: moving records
to a proper database, HTTPS with `SECURE_COOKIE=1`, a real email/SMS provider,
per-account (not shared) admin credentials, data-retention and privacy policy
for the PII collected, and backups.
