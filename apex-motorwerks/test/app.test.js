const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');

const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apx-uploads-'));
let server, base, db;
const form = (data) => ({
  method: 'POST', redirect: 'manual',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(data._headers || {}) },
  body: new URLSearchParams(Object.fromEntries(Object.entries(data).filter(([k]) => k !== '_headers'))),
});

test.before(async () => {
  const app = createApp({ dbPath: ':memory:', env: { ADMIN_PASSWORD: 'test-pass', SESSION_SECRET: 's3cret', UPLOAD_DIR: uploadDir } });
  db = app.locals.db;
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

async function login() {
  const res = await fetch(`${base}/admin/login`, form({ username: 'admin', password: 'test-pass' }));
  assert.equal(res.status, 303);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const page = await (await fetch(`${base}/admin`, { headers: { cookie } })).text();
  const csrf = page.match(/name="_csrf" value="([0-9a-f]+)"/)[1];
  return { cookie, csrf };
}

test('health check and home page respond', async () => {
  assert.equal((await (await fetch(`${base}/healthz`)).json()).status, 'ok');
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /911 GT3 RS/);
  assert.match(html, /525/); // verified spec figure present
});

test('inventory lists cars and filters by make', async () => {
  const all = await (await fetch(`${base}/inventory`)).text();
  assert.match(all, /APX-901/);
  const toyota = await (await fetch(`${base}/inventory?make=Toyota`)).text();
  assert.match(toyota, /APX-905/);      // RAV4 is a Toyota
  assert.doesNotMatch(toyota, /APX-901/); // GT3 RS (Porsche) excluded
});

test('inventory search narrows results', async () => {
  const res = await (await fetch(`${base}/inventory?q=Wrangler`)).text();
  assert.match(res, /APX-906/);          // Jeep Wrangler
  assert.doesNotMatch(res, /APX-903/);   // GLE excluded
});

test('vehicle detail shows verified specs for the GT3 RS', async () => {
  const gt3 = db.prepare("SELECT id FROM vehicles WHERE ref='APX-901'").get();
  const res = await fetch(`${base}/inventory/${gt3.id}`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /386 kW \/ 525 PS/);
  assert.match(html, /9,000 rpm/);
  assert.match(html, /Full technical specification/);
});

test('about and contact pages render', async () => {
  assert.equal((await fetch(`${base}/about`)).status, 200);
  assert.equal((await fetch(`${base}/contact`)).status, 200);
});

test('public enquiry creates a record that reaches the dashboard', async () => {
  const gt3 = db.prepare("SELECT id FROM vehicles WHERE ref='APX-901'").get();
  const before = db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n;
  const res = await fetch(`${base}/enquiries`, form({ vehicle_id: gt3.id, name: 'Test Buyer', phone: '+233200000001', message: 'Viewing please' }));
  assert.equal(res.status, 303);
  assert.match(res.headers.get('location'), /thanks/);
  const after = db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n;
  assert.equal(after, before + 1);
  const { cookie } = await login();
  const enq = await (await fetch(`${base}/admin/enquiries`, { headers: { cookie } })).text();
  assert.match(enq, /Test Buyer/);
});

test('enquiry validation rejects a missing contact method', async () => {
  const res = await fetch(`${base}/enquiries`, form({ name: 'No Contact' }));
  assert.equal(res.status, 400);
  assert.match(await res.text(), /phone number or an email/);
});

test('admin is protected', async () => {
  const res = await fetch(`${base}/admin`, { redirect: 'manual' });
  assert.equal(res.status, 302);
  assert.match(res.headers.get('location'), /login/);
});

test('staff can create a vehicle', async () => {
  const { cookie, csrf } = await login();
  const res = await fetch(`${base}/admin/vehicles`, {
    ...form({ _csrf: csrf, make: 'Porsche', model: '718 Cayman GT4', year: '2022', body: 'coupe', transmission: 'manual', drivetrain: 'rwd', fuel: 'petrol', power_ps: '420', status: 'available', _headers: { cookie } }),
  });
  assert.equal(res.status, 303);
  const row = db.prepare("SELECT * FROM vehicles WHERE model = '718 Cayman GT4'").get();
  assert.ok(row, 'vehicle was inserted');
  assert.match(row.ref, /^APX-\d+$/);

  // SH-08: an out-of-range model year is rejected, not saved.
  const bad = await fetch(`${base}/admin/vehicles`, {
    ...form({ _csrf: csrf, make: 'Toyota', model: 'Future Concept', year: '3000', body: 'coupe', transmission: 'manual', drivetrain: 'rwd', fuel: 'petrol', status: 'available', _headers: { cookie } }),
  });
  assert.equal(bad.status, 400);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM vehicles WHERE model = 'Future Concept'").get().n, 0);
});

test('staff can edit a vehicle and remove a gallery photo', async () => {
  const { cookie, csrf } = await login();
  const v = db.prepare("SELECT * FROM vehicles WHERE ref='APX-901'").get();
  const gallery = v.gallery.split('\n').filter(Boolean);
  assert.ok(gallery.length >= 2);
  const removeOne = gallery[0];
  const res = await fetch(`${base}/admin/vehicles/${v.id}`, {
    ...form({
      _csrf: csrf, make: v.make, model: v.model, variant: v.variant, year: String(v.year),
      body: v.body, transmission: v.transmission, drivetrain: v.drivetrain, fuel: v.fuel,
      status: v.status, remove_gallery: removeOne, _headers: { cookie },
    }),
  });
  assert.equal(res.status, 303);
  const after = db.prepare('SELECT gallery FROM vehicles WHERE id = ?').get(v.id).gallery.split('\n').filter(Boolean);
  assert.equal(after.length, gallery.length - 1);
  assert.ok(!after.includes(removeOne));
});

test('staff can update an enquiry status and it persists with a note', async () => {
  const { cookie, csrf } = await login();
  const e = db.prepare('SELECT * FROM enquiries LIMIT 1').get();
  const res = await fetch(`${base}/admin/enquiries/${e.id}`, {
    ...form({ _csrf: csrf, status: 'contacted', assigned_to: 'Sam', note: 'Called back', _headers: { cookie } }),
  });
  assert.equal(res.status, 303);
  const updated = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(e.id);
  assert.equal(updated.status, 'contacted');
  const notes = db.prepare('SELECT * FROM enquiry_notes WHERE enquiry_id = ?').all(e.id);
  assert.ok(notes.some((n) => /Called back/.test(n.note)));
});

test('staff can change the flagship campaign and the home hero follows', async () => {
  const { cookie, csrf } = await login();
  const corolla = db.prepare("SELECT id FROM vehicles WHERE ref='APX-908'").get();
  const res = await fetch(`${base}/admin/campaign`, {
    ...form({
      _csrf: csrf, vehicle_id: String(corolla.id), eyebrow: 'Deal of the month',
      headline: 'Toyota Corolla', subhead: 'A sensible first car.', cta_label: 'See the Corolla',
      claims: 'Low running costs\nEasy to service', _headers: { cookie },
    }),
  });
  assert.equal(res.status, 303);
  const home = await (await fetch(`${base}/`)).text();
  assert.match(home, /Deal of the month/);
  assert.match(home, /Toyota Corolla/);
  const camp = db.prepare('SELECT vehicle_id FROM campaign WHERE id = 1').get();
  assert.equal(camp.vehicle_id, corolla.id);
});

test('APX-02: switching the flagship vehicle drops the previous car\'s image and copy', async () => {
  const { cookie, csrf } = await login();
  const h = { cookie };
  const gt3 = db.prepare("SELECT * FROM vehicles WHERE ref='APX-901'").get();
  const corolla = db.prepare("SELECT * FROM vehicles WHERE ref='APX-908'").get();
  // Campaign set to the GT3 RS with a bespoke track image and GT3 copy.
  await fetch(`${base}/admin/campaign`, form({
    _csrf: csrf, vehicle_id: String(gt3.id), eyebrow: 'This month', headline: '911 GT3 RS',
    subhead: 'The pinnacle of the range.', cta_label: 'Explore the GT3 RS',
    claims: '4.0-litre flat-six', hero_image: 'https://example.com/gt3-track.jpg', _headers: h,
  }));
  assert.equal(db.prepare('SELECT hero_image FROM campaign WHERE id = 1').get().hero_image, 'https://example.com/gt3-track.jpg');
  assert.match(await (await fetch(`${base}/`)).text(), /Downforce you can feel/); // GT3-only engineering section

  // Switch to the Corolla, carelessly submitting the SAME (now stale) GT3 copy the
  // form would pre-fill, and no new image — exactly the APX-02 failure scenario.
  await fetch(`${base}/admin/campaign`, form({
    _csrf: csrf, vehicle_id: String(corolla.id), eyebrow: 'This month', headline: '911 GT3 RS',
    subhead: 'The pinnacle of the range.', cta_label: 'Explore the GT3 RS',
    claims: '4.0-litre flat-six', _headers: h,
  }));
  const camp = db.prepare('SELECT * FROM campaign WHERE id = 1').get();
  assert.equal(camp.vehicle_id, corolla.id);
  assert.equal(camp.hero_image, '', 'stale GT3 hero image must be dropped on a vehicle switch');
  assert.equal(camp.headline, '', 'stale GT3 headline is cleared so it regenerates from the new vehicle');
  const home = await (await fetch(`${base}/`)).text();
  assert.doesNotMatch(home, /Downforce you can feel/); // no GT3 engineering content for a Corolla
  assert.doesNotMatch(home, /gt3-track\.jpg/);         // no Porsche photo
  assert.match(home, /Toyota Corolla/);                // headline regenerated from the car
});

test('SH-05: enquiry stage and due filters combine with AND, not OR', async () => {
  const { cookie, csrf } = await login();
  const h = { cookie };
  await fetch(`${base}/admin/enquiries`, form({ _csrf: csrf, name: 'NewDue Lead', phone: '+233 24 000 0001', source: 'phone', next_follow_up: '2020-01-01', _headers: h }));
  const r2 = await fetch(`${base}/admin/enquiries`, form({ _csrf: csrf, name: 'ContactedDue Lead', phone: '+233 24 000 0002', source: 'phone', next_follow_up: '2020-01-01', _headers: h }));
  const id2 = Number(r2.headers.get('location').split('/').pop());
  await fetch(`${base}/admin/enquiries/${id2}`, form({ _csrf: csrf, status: 'contacted', next_follow_up: '2020-01-01', _headers: h }));
  const newDue = await (await fetch(`${base}/admin/enquiries?status=new&due=1`, { headers: h })).text();
  assert.match(newDue, /NewDue Lead/);
  assert.doesNotMatch(newDue, /ContactedDue Lead/);
  const wonDue = await (await fetch(`${base}/admin/enquiries?status=won&due=1`, { headers: h })).text();
  assert.doesNotMatch(wonDue, /NewDue Lead/);
  assert.doesNotMatch(wonDue, /ContactedDue Lead/);
});

test('bad CSRF token is rejected', async () => {
  const { cookie } = await login();
  const res = await fetch(`${base}/admin/vehicles`, {
    ...form({ _csrf: 'wrong', model: 'X', year: '2020', _headers: { cookie } }),
  });
  assert.equal(res.status, 403);
});

test('unknown routes return 404', async () => {
  assert.equal((await fetch(`${base}/no-such-page`)).status, 404);
});

test('SH-01: a failed save answers 503 instead of reporting success', async () => {
  const { buildHandler } = require('../src/persist');
  const store = new Map();
  let failPut = false;
  const client = {
    async get(key) { return store.has(key) ? { stream: new Response(store.get(key)).body } : null; },
    async put(key, body) { if (failPut) throw new Error('blob down'); store.set(key, Buffer.from(body)); },
  };
  const env = { BLOB_READ_WRITE_TOKEN: 'fake', ADMIN_PASSWORD: 'p', SESSION_SECRET: 's', UPLOAD_DIR: uploadDir };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apx-persist-'));
  const handler = buildHandler({ name: 'apex', env, client, tmpDir: dir, createApp: (o) => require('../server').createApp({ ...o, env }) });
  const srv = await new Promise((resolve) => { const s = require('node:http').createServer(handler).listen(0, () => resolve(s)); });
  const url = `http://127.0.0.1:${srv.address().port}`;
  assert.equal((await fetch(`${url}/healthz`)).status, 200);
  failPut = true;
  const res = await fetch(`${url}/enquiries`, form({ name: 'Unsaved', phone: '+233245550001' }));
  assert.equal(res.status, 503, 'a failed upload must not report success');
  srv.close();
});

test('SH-02: a real-mode deployment seeds no demo vehicles, only the admin login', () => {
  const app = require('../server').createApp({ dbPath: ':memory:', env: { ADMIN_PASSWORD: 'p', SESSION_SECRET: 's', UPLOAD_DIR: uploadDir, SEED_DEMO: 'off' } });
  const d = app.locals.db;
  assert.equal(d.prepare('SELECT COUNT(*) AS n FROM vehicles').get().n, 0, 'no demo vehicles in real mode');
  assert.equal(d.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1, 'admin login is still created');
});
