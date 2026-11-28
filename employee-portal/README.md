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

### Email delivery

Out of the box the one-time code is printed to the server console (and shown on
screen if `DEV_SHOW_OTP=1`). Replace `deliverOtp()` in `server.mjs` with your
real email or SMS provider for production.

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
