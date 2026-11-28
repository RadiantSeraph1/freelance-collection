// Employee self-service onboarding portal
// ----------------------------------------
// An INTERNAL tool: an employee knowingly enters their own details, confirms
// ownership of their email/phone via a one-time code, and the record is stored
// for HR to review in an admin dashboard.
//
// OTP model (keep this contract if you swap in your own system):
//   The SAME system that SENDS the one-time code is the one that VERIFIES it.
//   The code is single-use, time-limited, and never stored or logged in clear
//   text. This is what keeps the flow a legitimate verification step and not a
//   mechanism for capturing a code some *other* service issued.
//
// To plug in your own OTP system, replace the bodies of sendOtp() and
// verifyOtp() below (see the "OTP INTEGRATION SEAM" block). Nothing else needs
// to change.
//
// Other privacy choices:
//   - The employee "secret code" is stored only as a salted scrypt hash and is
//     never shown back to anyone, including the admin.
//   - The admin dashboard shows the HR fields, never the secret code and never
//     any one-time code.
//
// No external dependencies — Node's standard library only. Node 20+.
//
// Run:
//   ADMIN_PASSWORD='choose-a-long-password' node server.mjs
// then open http://127.0.0.1:3000  (form)  and  /admin  (dashboard).

import http from 'node:http';
import { randomBytes, randomInt, timingSafeEqual, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ---------- configuration ----------
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SECURE = process.env.SECURE_COOKIE === '1' ? '; Secure' : '';
// Dev convenience: with DEV_SHOW_OTP=1 the generated code is shown on the verify
// page so you can test without a real provider. NEVER enable in production, and
// it only applies to the built-in default OTP implementation.
const DEV_SHOW_OTP = process.env.DEV_SHOW_OTP === '1';

if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  throw new Error('Set ADMIN_PASSWORD to at least 12 characters before starting.');
}

const OTP_TTL_MS = 10 * 60 * 1000;      // code valid for 10 minutes (default impl)
const OTP_MAX_ATTEMPTS = 5;             // wrong tries before the code is burned
const PENDING_TTL_MS = 20 * 60 * 1000;  // unfinished registrations expire
const ADMIN_TTL_MS = 30 * 60 * 1000;    // admin session length
const OTP_LENGTH = 6;
const DATA_DIR = join(__dirname, 'data');
const DATA_FILE = join(DATA_DIR, 'records.json');

// ---------- storage ----------
mkdirSync(DATA_DIR, { recursive: true });
/** @type {Array<object>} verified employee records (persisted) */
let records = [];
if (existsSync(DATA_FILE)) {
  try { records = JSON.parse(readFileSync(DATA_FILE, 'utf8')); }
  catch { records = []; }
}
function persist() {
  writeFileSync(DATA_FILE, JSON.stringify(records, null, 2));
}

const pending = new Map();       // token -> { record, otpState, expiry, attempts }
const adminSessions = new Map(); // sid -> expiry
const loginAttempts = new Map(); // ip  -> { count, until }

// ---------- small helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function hash(value, salt) {
  const s = salt || randomBytes(16).toString('hex');
  return { salt: s, hash: scryptSync(value, s, 32).toString('hex') };
}
function hashMatches(value, salt, expectedHex) {
  const got = scryptSync(value, salt, 32);
  const exp = Buffer.from(expectedHex, 'hex');
  return got.length === exp.length && timingSafeEqual(got, exp);
}
function constEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
function maskEmail(email) {
  const [user, domain] = String(email).split('@');
  if (!domain) return email;
  const head = user.slice(0, 1);
  return `${head}${'*'.repeat(Math.max(1, user.length - 1))}@${domain}`;
}

// =====================================================================
// OTP INTEGRATION SEAM
// ---------------------------------------------------------------------
// Replace the bodies of these two functions to connect your own OTP system.
// Keep the contract:
//   - sendOtp(email)            is called when the employee reaches the verify
//                               step. Trigger YOUR system to send the code.
//                               Return any per-registration state you want handed
//                               back at verify time (kept server-side, keyed to
//                               the pending token). Return {} if you need none.
//   - verifyOtp(state, code, email)  is called when the employee submits the code.
//                               Ask YOUR system whether `code` is valid and
//                               return true/false.
// Rules: the system that sends must be the one that verifies; never store or log
// the code the employee types. Both may be async (the callers await them).
// =====================================================================

async function sendOtp(email) {
  // --- built-in default (swap for your system) ---
  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
  const { salt, hash: h } = hash(code);
  deliverOtp(email, code);                         // dev "delivery" — see below
  return { otpSalt: salt, otpHash: h, otpExpiry: Date.now() + OTP_TTL_MS, devCode: DEV_SHOW_OTP ? code : null };
  // --- with your own system, e.g.:
  // await yourOtpSystem.send(email);
  // return {};                                    // nothing to keep locally
}

async function verifyOtp(state, code, email) {
  // --- built-in default (swap for your system) ---
  if (state.otpExpiry && Date.now() > state.otpExpiry) return false;
  return hashMatches(code, state.otpSalt, state.otpHash);
  // --- with your own system, e.g.:
  // return await yourOtpSystem.verify(email, code);
}

// "Delivery" stand-in for the built-in default. Not used once you call your own
// system from sendOtp(). Replace with a real email/SMS provider otherwise.
function deliverOtp(email, code) {
  console.log(`[otp] one-time code for ${email}: ${code} (valid ${OTP_TTL_MS / 60000} min)`);
}

// ---------- validation ----------
function validate(f) {
  const errors = [];
  const name = (f.get('name') || '').trim();
  const employeeNumber = (f.get('employeeNumber') || '').trim();
  const hobby = (f.get('hobby') || '').trim();
  const ageRaw = (f.get('age') || '').trim();
  const phone = (f.get('phone') || '').trim();
  const email = (f.get('email') || '').trim();
  const secretCode = f.get('secretCode') || '';

  if (name.length < 1 || name.length > 100) errors.push('Employee name is required (max 100 characters).');
  if (!/^[A-Za-z0-9/\-]{1,40}$/.test(employeeNumber)) errors.push('Employee number must be 1–40 letters, digits, "-" or "/".');
  if (hobby.length < 1 || hobby.length > 100) errors.push('Employee hobby is required (max 100 characters).');
  const age = Number(ageRaw);
  if (!Number.isInteger(age) || age < 16 || age > 100) errors.push('Age must be a whole number between 16 and 100.');
  if (!/^[0-9+\-()\s]{5,30}$/.test(phone)) errors.push('Phone number must be 5–30 characters (digits, spaces, + - ( ) ).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) errors.push('A valid email address is required.');
  if (secretCode.length < 6 || secretCode.length > 64) errors.push('Secret employee code must be 6–64 characters.');

  return { errors, value: { name, employeeNumber, hobby, age, phone, email, secretCode } };
}

// ---------- shared layout ----------
const layout = (title, body, extraHead = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/styles.css">
${extraHead}
</head>
<body>
<header class="topbar">
  <div class="brand"><span class="dot"></span> Acme Inc · Employee Portal</div>
  <nav><a href="/">Enrol</a><a href="/admin">Admin</a></nav>
</header>
<main>${body}</main>
<footer>Internal self-service tool. Enter only your own details.</footer>
</body>
</html>`;

// ---------- pages ----------
function formPage(errors = [], values = {}) {
  const v = (k) => esc(values[k] ?? '');
  const errHtml = errors.length
    ? `<div class="alert" role="alert"><strong>Please fix the following:</strong><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>`
    : '';
  return layout('Employee enrolment', `
  <section class="card">
    <h1>Employee enrolment</h1>
    <p class="lede">Enter your own details. We'll send you a ${OTP_LENGTH}-digit code to confirm it's you before your record is saved.</p>
    ${errHtml}
    <form method="post" action="/register" autocomplete="on" novalidate>
      <div class="field">
        <label for="name">Employee name</label>
        <input id="name" name="name" value="${v('name')}" maxlength="100" required>
      </div>
      <div class="field">
        <label for="employeeNumber">Employee number</label>
        <input id="employeeNumber" name="employeeNumber" value="${v('employeeNumber')}" maxlength="40" required>
      </div>
      <div class="field">
        <label for="hobby">Employee hobby</label>
        <input id="hobby" name="hobby" value="${v('hobby')}" maxlength="100" required>
      </div>
      <div class="field">
        <label for="age">Age</label>
        <input id="age" name="age" type="number" inputmode="numeric" min="16" max="100" value="${v('age')}" required>
      </div>
      <div class="field">
        <label for="phone">Phone number</label>
        <input id="phone" name="phone" type="tel" value="${v('phone')}" maxlength="30" required>
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" value="${v('email')}" maxlength="160" required>
      </div>
      <div class="field">
        <label for="secretCode">Secret employee code</label>
        <input id="secretCode" name="secretCode" type="password" minlength="6" maxlength="64" required>
        <small class="help">A private code you choose for your account. Stored encrypted (hashed) — it is never shown to anyone, including HR.</small>
      </div>
      <button type="submit" class="btn">Continue to verification</button>
    </form>
  </section>`);
}

// App-Store-style segmented code entry (generic verification-code UX).
function verifyPage(email, message = '', devCode = null) {
  const dev = devCode
    ? `<div class="alert dev">Dev mode: your code is <strong>${esc(devCode)}</strong>. (Built-in default only; disable in production.)</div>`
    : '';
  const msg = message ? `<div class="alert" role="alert">${esc(message)}</div>` : '';
  const boxes = Array.from({ length: OTP_LENGTH }, (_, i) =>
    `<input class="otp-box" name="otp${i}" inputmode="numeric" autocomplete="${i === 0 ? 'one-time-code' : 'off'}" maxlength="1" aria-label="Digit ${i + 1}">`
  ).join('');
  return layout('Verify your identity', `
  <section class="card narrow otp-card">
    <div class="otp-glyph" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
    </div>
    <h1>Enter verification code</h1>
    <p class="lede">We sent a ${OTP_LENGTH}-digit code to <strong>${esc(maskEmail(email))}</strong>. Enter it below to finish enrolment.</p>
    ${dev}${msg}
    <form method="post" action="/verify" autocomplete="off" novalidate>
      <div class="otp-row">${boxes}</div>
      <input type="hidden" id="otp" name="otp">
      <button type="submit" class="btn full">Verify</button>
    </form>
    <p class="muted"><a href="/">Start over</a></p>
  </section>`, '<script src="/otp.js" defer></script>');
}

function donePage() {
  return layout('Enrolment complete', `
  <section class="card narrow">
    <h1>You're enrolled ✓</h1>
    <p class="lede">Your identity has been verified and your details are saved. HR can now see your record.</p>
    <p><a class="btn" href="/">Enrol another employee</a></p>
  </section>`);
}

const adminLoginPage = (error = false) => layout('Admin sign in', `
  <section class="card narrow">
    <h1>Admin sign in</h1>
    <p class="lede">HR dashboard — restricted access.</p>
    ${error ? '<div class="alert" role="alert">Invalid credentials.</div>' : ''}
    <form method="post" action="/admin/login">
      <div class="field"><label for="u">Username</label><input id="u" name="username" autocomplete="username" required></div>
      <div class="field"><label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required></div>
      <button type="submit" class="btn">Sign in</button>
    </form>
  </section>`);

function adminDashboardPage() {
  const verified = records.length;
  const rows = [...records].reverse().map((r) => `
    <tr>
      <td>${esc(r.name)}</td>
      <td>${esc(r.employeeNumber)}</td>
      <td>${esc(r.hobby)}</td>
      <td>${esc(r.age)}</td>
      <td>${esc(r.phone)}</td>
      <td>${esc(r.email)}</td>
      <td><span class="pill">set ✓</span></td>
      <td>${esc(new Date(r.verifiedAt).toLocaleString())}</td>
    </tr>`).join('');
  const table = records.length
    ? `<div class="scroll"><table>
        <thead><tr><th>Name</th><th>Emp #</th><th>Hobby</th><th>Age</th><th>Phone</th><th>Email</th><th>Secret code</th><th>Verified at</th></tr></thead>
        <tbody>${rows}</tbody></table></div>`
    : '<p class="muted">No verified employees yet.</p>';
  return layout('HR dashboard', `
    <section class="card">
      <div class="dash-head">
        <div><h1>HR dashboard</h1><p class="lede">Verified employee records.</p></div>
        <form method="post" action="/admin/logout"><button class="btn ghost">Sign out</button></form>
      </div>
      <div class="metrics">
        <div class="metric"><span class="num">${verified}</span><span class="lbl">Verified employees</span></div>
      </div>
      <p class="muted">The secret employee code is stored only as a salted hash and is never displayed. One-time codes are never stored.</p>
      ${table}
    </section>`);
}

// ---------- request parsing ----------
async function readBody(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/x-www-form-urlencoded')) {
    return { tooLarge: false, badType: true, params: null };
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) return { tooLarge: true, badType: false, params: null };
  }
  return { tooLarge: false, badType: false, params: new URLSearchParams(body) };
}
const cookie = (req, name) =>
  (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([a-f0-9]{64})(?:;|$)`))?.[1];

// Read the submitted code from the hidden field (JS-assembled) or, if JS is off,
// by concatenating the individual digit boxes.
function readCode(params) {
  const combined = (params.get('otp') || '').trim();
  if (combined) return combined;
  let s = '';
  for (let i = 0; i < OTP_LENGTH; i++) s += (params.get('otp' + i) || '').trim();
  return s;
}

// ---------- server ----------
http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");

  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  const now = Date.now();

  // expire stale entries
  for (const [k, v] of pending) if (v.expiry < now) pending.delete(k);
  for (const [k, v] of adminSessions) if (v < now) adminSessions.delete(k);
  for (const [k, v] of loginAttempts) if (v.until < now) loginAttempts.delete(k);

  const html = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(body); };
  const redirect = (to) => { res.writeHead(303, { Location: to }); res.end(); };

  // same-origin guard for state-changing requests
  if (req.method === 'POST' && req.headers.origin) {
    try { if (new URL(req.headers.origin).host !== req.headers.host) return html(403, 'Forbidden'); }
    catch { return html(403, 'Forbidden'); }
  }

  // static assets
  if (req.method === 'GET' && path === '/styles.css') {
    res.statusCode = 200; res.setHeader('Content-Type', 'text/css; charset=utf-8'); return res.end(STYLES);
  }
  if (req.method === 'GET' && path === '/otp.js') {
    res.statusCode = 200; res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); return res.end(OTP_JS);
  }

  // ----- enrolment form -----
  if (req.method === 'GET' && path === '/') return html(200, formPage());

  if (req.method === 'POST' && path === '/register') {
    const { tooLarge, badType, params } = await readBody(req);
    if (badType) return html(415, 'Unsupported content type');
    if (tooLarge) return html(413, 'Request too large');
    const { errors, value } = validate(params);
    if (errors.length) return html(400, formPage(errors, value));

    // Hand off to the OTP system to send the code (your system plugs in here).
    const otpState = await sendOtp(value.email);
    const secret = hash(value.secretCode);
    const record = {
      id: randomBytes(8).toString('hex'),
      name: value.name,
      employeeNumber: value.employeeNumber,
      hobby: value.hobby,
      age: value.age,
      phone: value.phone,
      email: value.email,
      secretCodeSalt: secret.salt,
      secretCodeHash: secret.hash,
    };
    const token = randomBytes(32).toString('hex');
    pending.set(token, { record, otpState, expiry: now + PENDING_TTL_MS, attempts: 0 });
    res.setHeader('Set-Cookie', `ep_pending=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${PENDING_TTL_MS / 1000}${SECURE}`);
    return html(200, verifyPage(value.email, '', otpState.devCode || null));
  }

  // ----- OTP verification -----
  if (req.method === 'GET' && path === '/verify') {
    const token = cookie(req, 'ep_pending');
    const entry = token && pending.get(token);
    if (!entry) return redirect('/');
    return html(200, verifyPage(entry.record.email));
  }

  if (req.method === 'POST' && path === '/verify') {
    const token = cookie(req, 'ep_pending');
    const entry = token && pending.get(token);
    if (!entry) return redirect('/');
    const { tooLarge, badType, params } = await readBody(req);
    if (badType) return html(415, 'Unsupported content type');
    if (tooLarge) return html(413, 'Request too large');

    if (entry.attempts >= OTP_MAX_ATTEMPTS) {
      pending.delete(token);
      return html(429, verifyPage(entry.record.email, 'Too many incorrect attempts. Please start over.'));
    }
    const submitted = readCode(params);
    const ok = await verifyOtp(entry.otpState, submitted, entry.record.email);
    if (!ok) {
      entry.attempts++;
      return html(400, verifyPage(entry.record.email, `Incorrect or expired code. ${OTP_MAX_ATTEMPTS - entry.attempts} attempt(s) left.`));
    }

    // success: persist the verified record. The one-time code is never stored.
    pending.delete(token);
    const r = entry.record;
    records.push({
      id: r.id,
      name: r.name,
      employeeNumber: r.employeeNumber,
      hobby: r.hobby,
      age: r.age,
      phone: r.phone,
      email: r.email,
      secretCodeSalt: r.secretCodeSalt,
      secretCodeHash: r.secretCodeHash,
      verifiedAt: new Date().toISOString(),
    });
    persist();
    res.setHeader('Set-Cookie', `ep_pending=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${SECURE}`);
    return html(200, donePage());
  }

  // ----- admin -----
  const adminSid = cookie(req, 'ep_admin');
  const isAdmin = adminSid && adminSessions.has(adminSid);

  if (req.method === 'GET' && (path === '/admin' || path === '/admin/')) {
    return isAdmin ? redirect('/admin/dashboard') : html(200, adminLoginPage());
  }
  if (req.method === 'GET' && path === '/admin/dashboard') {
    return isAdmin ? html(200, adminDashboardPage()) : redirect('/admin');
  }
  if (req.method === 'POST' && path === '/admin/logout') {
    if (adminSid) adminSessions.delete(adminSid);
    res.setHeader('Set-Cookie', `ep_admin=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${SECURE}`);
    return redirect('/admin');
  }
  if (req.method === 'POST' && path === '/admin/login') {
    const ip = req.socket.remoteAddress || 'unknown';
    const rec = loginAttempts.get(ip) || { count: 0, until: now + 60000 };
    if (rec.count >= 5) return html(429, 'Too many attempts. Try again in a minute.');
    const { tooLarge, badType, params } = await readBody(req);
    if (badType) return html(415, 'Unsupported content type');
    if (tooLarge) return html(413, 'Request too large');
    const okUser = constEqual(params.get('username') || '', ADMIN_USER);
    const okPass = constEqual(params.get('password') || '', ADMIN_PASSWORD);
    if (!okUser || !okPass) {
      rec.count++; loginAttempts.set(ip, rec);
      return html(401, adminLoginPage(true));
    }
    loginAttempts.delete(ip);
    const sid = randomBytes(32).toString('hex');
    adminSessions.set(sid, now + ADMIN_TTL_MS);
    res.setHeader('Set-Cookie', `ep_admin=${sid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${ADMIN_TTL_MS / 1000}${SECURE}`);
    return redirect('/admin/dashboard');
  }

  return html(404, 'Not found');
}).listen(PORT, HOST, () => {
  console.log(`Employee portal running at http://${HOST}:${PORT}`);
  console.log(`  Form:  http://${HOST}:${PORT}/`);
  console.log(`  Admin: http://${HOST}:${PORT}/admin  (user: ${ADMIN_USER})`);
  if (DEV_SHOW_OTP) console.log('  DEV_SHOW_OTP is ON — codes are shown on screen. Do not use in production.');
});

// ---------- client script (served at /otp.js) ----------
const OTP_JS = `(function () {
  var boxes = Array.prototype.slice.call(document.querySelectorAll('.otp-box'));
  var hidden = document.getElementById('otp');
  if (!boxes.length || !hidden) return;
  function sync() { hidden.value = boxes.map(function (b) { return b.value; }).join(''); }
  boxes.forEach(function (box, i) {
    box.addEventListener('input', function () {
      box.value = box.value.replace(/\\D/g, '').slice(0, 1);
      if (box.value && i < boxes.length - 1) boxes[i + 1].focus();
      sync();
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && !box.value && i > 0) { boxes[i - 1].focus(); }
    });
    box.addEventListener('paste', function (e) {
      e.preventDefault();
      var text = (e.clipboardData || window.clipboardData).getData('text') || '';
      var digits = text.replace(/\\D/g, '').slice(0, boxes.length).split('');
      digits.forEach(function (d, j) { if (boxes[j]) boxes[j].value = d; });
      sync();
      boxes[Math.min(digits.length, boxes.length - 1)].focus();
    });
  });
  boxes[0].focus();
})();`;

// ---------- styles (served at /styles.css) ----------
const STYLES = `
*{box-sizing:border-box}
:root{--bg:#eef1f5;--card:#fff;--ink:#1f2a37;--muted:#64748b;--line:#e2e8f0;--brand:#2563eb;--brand-ink:#fff;--ok:#059669}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.topbar{display:flex;align-items:center;justify-content:space-between;background:#0f172a;color:#fff;padding:14px 20px}
.topbar .brand{font-weight:700;display:flex;align-items:center;gap:8px}
.topbar .dot{width:10px;height:10px;border-radius:50%;background:var(--brand)}
.topbar nav a{color:#cbd5e1;text-decoration:none;margin-left:16px;font-weight:600}
.topbar nav a:hover{color:#fff}
main{max-width:720px;margin:32px auto;padding:0 16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px}
.card.narrow{max-width:460px;margin:0 auto}
h1{margin:0 0 6px;font-size:26px;line-height:1.2}
.lede{color:var(--muted);margin:0 0 20px}
.field{margin-bottom:16px}
label{display:block;font-weight:600;margin-bottom:6px}
input{width:100%;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;font:inherit;background:#fff}
input:focus{outline:2px solid var(--brand);outline-offset:1px;border-color:var(--brand)}
.help{display:block;color:var(--muted);font-size:13px;margin-top:6px}
.btn{display:inline-block;background:var(--brand);color:var(--brand-ink);border:0;border-radius:10px;padding:12px 20px;font:inherit;font-weight:700;cursor:pointer;text-decoration:none}
.btn:hover{filter:brightness(1.05)}
.btn.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
.btn.full{width:100%}
.alert{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:10px;padding:12px 14px;margin-bottom:18px}
.alert ul{margin:8px 0 0;padding-left:20px}
.alert.dev{background:#fffbeb;border-color:#fde68a;color:#92400e}
.muted{color:var(--muted)}
.muted a{color:var(--brand)}
footer{max-width:720px;margin:24px auto 48px;padding:0 16px;color:var(--muted);font-size:13px;text-align:center}
.dash-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}
.metrics{display:flex;gap:14px;margin:8px 0 18px}
.metric{background:#f8fafc;border:1px solid var(--line);border-radius:12px;padding:16px 20px;min-width:140px}
.metric .num{display:block;font-size:30px;font-weight:750}
.metric .lbl{color:var(--muted);font-size:13px}
.pill{background:#ecfdf5;color:var(--ok);border:1px solid #a7f3d0;border-radius:999px;padding:2px 10px;font-size:13px;font-weight:600}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap}
th{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em}
tr:hover td{background:#f8fafc}
/* App-Store-style verification code entry */
.otp-card{text-align:center}
.otp-card .lede{margin-left:auto;margin-right:auto;max-width:34ch}
.otp-glyph{width:54px;height:54px;margin:4px auto 14px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:#eff4ff;color:var(--brand)}
.otp-glyph svg{width:28px;height:28px}
.otp-row{display:flex;gap:10px;justify-content:center;margin:8px 0 22px}
.otp-box{width:52px;height:62px;padding:0;text-align:center;font-size:28px;font-weight:700;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;caret-color:var(--brand)}
.otp-box:focus{outline:none;border-color:var(--brand);background:#fff;box-shadow:0 0 0 3px rgba(37,99,235,.18)}
@media (max-width:420px){.otp-box{width:44px;height:54px;font-size:24px}.otp-row{gap:7px}}
`;
