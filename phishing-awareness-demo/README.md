# Phishing Awareness Demo

An interactive, **educational** recreation of a bank-impersonation phishing page,
built for security-awareness training and as a portfolio piece.

It mimics the look of the real scams across the **two steps they actually use** —
a credential-harvest form (`index.html`) that advances to a fake OTP "verify it's
you" screen (`otp.html`) — and then **turns on the lights**: completing the OTP
step opens a teardown that names each red flag and explains exactly what a victim
would have handed over.

## Ground rules this demo follows

- **Fictional brand.** "NorthBay" is invented. It does not impersonate Fidelity,
  Fidimobile, or any real institution.
- **Clearly labeled.** A persistent banner marks it as a training simulation.
- **Inert.** Neither page has a backend. Field values and OTP digits are never
  read, stored, or transmitted — step 1 just navigates to step 2, and step 2 only
  triggers the educational overlay. `noindex` is set on both.

## What it teaches

- Check the address bar — scams live on lookalike / throwaway domains.
- Banks never ask for your password, PIN, or full account number on a form.
- Your OTP is for the official app only — never type it into a page or read it out.
- Urgency, badges, and padlock *emojis* are manufactured trust, not proof.

## Run

Open `index.html` in a browser and click through to `otp.html`. No build step,
no dependencies.
