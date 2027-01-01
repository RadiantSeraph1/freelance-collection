const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const {
  openDb, verifyPassword, nextRef, getCampaign,
  BODIES, TRANSMISSIONS, DRIVETRAINS, FUELS, VEHICLE_STATUSES, CURRENCIES,
  SOURCES, ENQUIRY_STATUSES, OPEN_STATUSES,
} = require('./src/db');
const { seed } = require('./src/seed');
const { sessionMiddleware } = require('./src/session');
const { icon, initials } = require('./src/ui');
const multer = require('multer');
const { storeUploads, ALLOWED, MAX_BYTES, MAX_GALLERY, LOCAL_DIR } = require('./src/uploads');

const LABELS = {
  coupe: 'Coupé', convertible: 'Convertible', suv: 'SUV', sedan: 'Saloon', wagon: 'Estate', hatchback: 'Hatchback', pickup: 'Pickup',
  pdk: 'PDK', manual: 'Manual', automatic: 'Automatic', cvt: 'CVT', dct: 'Dual-clutch',
  rwd: 'Rear-wheel drive', awd: 'All-wheel drive', fwd: 'Front-wheel drive', '4wd': 'Four-wheel drive',
  petrol: 'Petrol', hybrid: 'Hybrid', electric: 'Electric', diesel: 'Diesel',
  available: 'Available', reserved: 'Reserved', sold: 'Sold',
  new: 'New', contacted: 'Contacted', viewing: 'Viewing booked', reserved_enq: 'Reserved',
  won: 'Sold – won', lost: 'Closed – lost',
  website: 'Website', whatsapp: 'WhatsApp', phone: 'Phone', 'walk-in': 'Walk-in', social: 'Social media', referral: 'Referral',
};
// Enquiry status "reserved" collides with a vehicle status key, so label it directly.
const ENQ_LABEL = { new: 'New', contacted: 'Contacted', viewing: 'Viewing booked', reserved: 'Reserved', won: 'Sold – won', lost: 'Closed – lost' };
const SHORT = { rwd: 'RWD', awd: 'AWD', fwd: 'FWD', '4wd': '4x4', pdk: 'PDK', manual: 'Manual', automatic: 'Auto', cvt: 'CVT', dct: 'DCT' };

const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const intOrNull = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);

function createApp(options = {}) {
  const env = options.env || process.env;
  const production = env.NODE_ENV === 'production';
  if (production && (!env.SESSION_SECRET || !env.ADMIN_PASSWORD)) {
    throw new Error('SESSION_SECRET and ADMIN_PASSWORD must be set in production');
  }

  const site = {
    name: env.SITE_NAME || 'Apex Motorwerks',
    tagline: env.SITE_TAGLINE || 'Multi-brand car dealership · Accra',
    phone: env.SITE_PHONE || '+233 00 000 0000',
    email: env.SITE_EMAIL || 'sales@example.com',
    address: env.SITE_ADDRESS || 'Accra, Ghana',
    demo: env.DEMO_BANNER !== 'off',
    temporary: (options.dbPath || env.DB_PATH) === ':memory:',
  };
  site.whatsapp = (env.SITE_WHATSAPP || site.phone).replace(/\D/g, '');

  const db = openDb(options.dbPath || env.DB_PATH || path.join(__dirname, 'data', 'app.db'));
  seed(db, { adminUser: env.ADMIN_USER || 'admin', adminPassword: env.ADMIN_PASSWORD || 'admin123', demo: env.SEED_DEMO !== 'off' && env.REAL_MODE !== 'on' });

  const app = express();
  app.locals.db = db;
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  if (production) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    // Per-request nonce lets us ship inline JSON-LD structured data under a strict CSP.
    const nonce = crypto.randomBytes(16).toString('base64');
    res.locals.nonce = nonce;
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': `default-src 'self'; img-src 'self' https: data:; style-src 'self'; font-src 'self'; script-src 'self' 'nonce-${nonce}'; frame-ancestors 'none'`,
    });
    next();
  });
  app.use(express.static(path.join(__dirname, 'public'), { maxAge: production ? '7d' : 0 }));
  app.use('/uploads', express.static(LOCAL_DIR, { maxAge: production ? '7d' : 0, fallthrough: true }));
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));
  app.use(sessionMiddleware(env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'), production));

  const vehicleName = (v) => [v.make, v.model, v.variant].filter(Boolean).join(' ');

  const featuredRow = db.prepare('SELECT vehicle_id FROM campaign WHERE id = 1');

  app.use((req, res, next) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    Object.assign(res.locals, {
      site, LABELS, label: (k) => LABELS[k] || k, enqLabel: (k) => ENQ_LABEL[k] || k, short: (k) => SHORT[k] || LABELS[k] || k,
      origin, absUrl: (u) => (/^https?:\/\//.test(u || '') ? u : origin + (u || '')),
      session: req.session, path: req.path, navKey: null,
      featuredId: (featuredRow.get() || {}).vehicle_id || null,
      money: (amount, currency) => (!amount ? 'Price on application'
        : `${currency === 'GHS' ? 'GH₵' : currency === 'EUR' ? '€' : '$'}${Number(amount).toLocaleString('en-US')}`),
      icon, initials, vehicleName,
      thumb: (url) => String(url || '').replace(/-lg\.jpg$/, '-md.jpg'),
      photos: (v) => [v.image_url, ...String(v.gallery || '').split('\n')].map((u) => u.trim()).filter(Boolean),
      specPairs: (v) => { try { return JSON.parse(v.specs || '[]'); } catch { return []; } },
      waLink: (text) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`,
      mileage: (km) => (km == null ? null : `${Number(km).toLocaleString('en-US')} km`),
    });
    next();
  });

  const hits = new Map();
  const limit = (max, windowMs) => (req, res, next) => {
    const key = `${req.path}|${req.ip}`;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return res.status(429).render('message', { title: 'Please try again later', body: 'Too many requests from your connection. Please wait a few minutes or call us instead.' });
    recent.push(now);
    hits.set(key, recent);
    next();
  };

  // ---------- Public site ----------

  app.get('/healthz', (req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
  });

  app.get('/robots.txt', (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    res.type('text/plain');
    // A demo stays out of search engines; a live site is fully crawlable.
    if (site.demo) return res.send(`User-agent: *\nDisallow: /\n`);
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const esc = (s) => String(s).replace(/&/g, '&amp;');
    const urls = ['/', '/inventory', '/about', '/contact'];
    const rows = db.prepare("SELECT id FROM vehicles WHERE status != 'sold' ORDER BY id").all();
    const entries = [
      ...urls.map((u) => `<url><loc>${esc(origin + u)}</loc></url>`),
      ...rows.map((r) => `<url><loc>${esc(origin + '/inventory/' + r.id)}</loc></url>`),
    ];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`);
  });

  app.get('/', (req, res) => {
    const campaign = getCampaign(db);
    const hero = campaign.vehicle;
    const collection = db.prepare("SELECT * FROM vehicles WHERE status != 'sold' AND id != ? ORDER BY featured DESC, created_at DESC, id DESC LIMIT 6")
      .all(hero ? hero.id : 0);
    // Category entry points, built only from categories that actually have stock.
    const catCount = (body) => db.prepare("SELECT COUNT(*) AS n FROM vehicles WHERE status != 'sold' AND body = ?").get(body).n;
    const categories = [
      { key: 'suv', label: 'SUVs & 4x4s', bodies: ['suv', 'pickup'] },
      { key: 'sedan', label: 'Saloons', bodies: ['sedan', 'wagon', 'hatchback'] },
      { key: 'coupe', label: 'Performance', bodies: ['coupe', 'convertible'] },
    ].map((c) => ({ ...c, n: c.bodies.reduce((s, b) => s + catCount(b), 0) })).filter((c) => c.n > 0);
    res.render('home', { title: `${site.name} — ${site.tagline}`, campaign, hero, collection, categories });
  });

  app.get('/inventory', (req, res) => {
    const makes = db.prepare("SELECT DISTINCT make FROM vehicles WHERE status != 'sold' AND make != '' ORDER BY make").all().map((r) => r.make);
    const f = {
      q: clean(req.query.q, 80),
      make: oneOf(req.query.make, makes, ''),
      body: oneOf(req.query.body, BODIES, ''),
      transmission: oneOf(req.query.transmission, TRANSMISSIONS, ''),
      sort: oneOf(req.query.sort, ['newest', 'year_desc', 'year_asc', 'power_desc'], 'newest'),
    };
    const where = ["status != 'sold'"];
    const params = [];
    const add = (sql, ...p) => { where.push(sql); params.push(...p); };
    // Token search: every word must match some field, so "porsche gt3" works.
    if (f.q) {
      f.q.split(/\s+/).filter(Boolean).slice(0, 6).forEach((tok) => {
        add('(make LIKE ? OR model LIKE ? OR variant LIKE ? OR ref LIKE ? OR exterior LIKE ? OR CAST(year AS TEXT) LIKE ?)',
          ...Array(6).fill(`%${tok}%`));
      });
    }
    if (f.make) add('make = ?', f.make);
    if (f.body) add('body = ?', f.body);
    if (f.transmission) add('transmission = ?', f.transmission);
    const order = { newest: 'featured DESC, created_at DESC, id DESC', year_desc: 'year DESC', year_asc: 'year ASC', power_desc: 'power_ps DESC' }[f.sort];
    const vehicles = db.prepare(`SELECT * FROM vehicles WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...params);
    const total = db.prepare("SELECT COUNT(*) AS n FROM vehicles WHERE status != 'sold'").get().n;
    // Typeahead index: brand + full car names, deduped, for client-side suggestions.
    const idxRows = db.prepare("SELECT make, model, variant, year FROM vehicles WHERE status != 'sold'").all();
    const idxSet = new Set();
    idxRows.forEach((r) => {
      if (r.make) idxSet.add(r.make);
      if (r.make && r.model) idxSet.add(`${r.make} ${r.model}`.trim());
      const full = [r.make, r.model, r.variant].filter(Boolean).join(' ').trim();
      if (full) idxSet.add(full);
    });
    const searchIndex = [...idxSet].sort();
    res.render('inventory', { title: 'Inventory', vehicles, f, total, makes, BODIES, TRANSMISSIONS, searchIndex });
  });

  const similarTo = (v) => db.prepare(`SELECT * FROM vehicles WHERE status != 'sold' AND id != ?
      ORDER BY (model = ?) DESC, (body = ?) DESC, id LIMIT 3`).all(v.id, v.model, v.body);

  app.get('/inventory/:id', (req, res, next) => {
    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(intOrNull(req.params.id));
    if (!vehicle) return next();
    res.render('vehicle', { title: vehicleName(vehicle), vehicle, errors: [], form: {}, similar: similarTo(vehicle) });
  });

  app.get('/about', (req, res) => {
    res.render('about', { title: 'About the dealership' });
  });

  app.get('/contact', (req, res) => {
    res.render('contact', { title: 'Contact & enquiries', errors: [], form: {} });
  });

  app.post('/enquiries', limit(5, 10 * 60 * 1000), (req, res) => {
    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(intOrNull(req.body.vehicle_id));
    const form = {
      name: clean(req.body.name, 100), phone: clean(req.body.phone, 30),
      email: clean(req.body.email, 120), message: clean(req.body.message, 2000),
    };
    if (clean(req.body.website)) return res.redirect(303, '/enquiries/thanks'); // honeypot

    const errors = [];
    if (form.name.length < 2) errors.push('Please enter your name.');
    if (!form.phone && !form.email) errors.push('Please give a phone number or an email address so we can reply.');
    if (form.phone && !/^[+\d][\d\s()-]{6,}$/.test(form.phone)) errors.push('That phone number does not look right.');
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.push('That email address does not look right.');
    if (errors.length) {
      return res.status(400).render(vehicle ? 'vehicle' : 'contact', {
        title: vehicle ? vehicleName(vehicle) : 'Contact & enquiries', vehicle, errors, form, similar: vehicle ? similarTo(vehicle) : [],
      });
    }
    db.prepare("INSERT INTO enquiries (vehicle_id, name, phone, email, message, source, next_follow_up) VALUES (?, ?, ?, ?, ?, 'website', date('now'))")
      .run(vehicle ? vehicle.id : null, form.name, form.phone, form.email, form.message);
    res.redirect(303, '/enquiries/thanks');
  });

  app.get('/enquiries/thanks', (req, res) => {
    res.render('message', { title: 'Thank you', body: 'We have received your enquiry and a member of our team will be in touch shortly. This is a demonstration site — no message has been sent to a real dealership.' });
  });

  // ---------- Admin ----------

  app.get('/admin/login', (req, res) => {
    if (req.session) return res.redirect('/admin');
    res.render('admin/login', { title: 'Staff sign in', error: null });
  });

  app.post('/admin/login', limit(8, 10 * 60 * 1000), (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(clean(req.body.username, 60));
    if (!user || !verifyPassword(String(req.body.password || ''), user.password_hash)) {
      return res.status(401).render('admin/login', { title: 'Staff sign in', error: 'Wrong username or password.' });
    }
    res.startSession(user.username);
    res.redirect(303, '/admin');
  });

  const admin = express.Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: MAX_GALLERY + 1 },
    fileFilter: (req, file, cb) => cb(null, Boolean(ALLOWED[file.mimetype])),
  }).fields([{ name: 'image_file', maxCount: 1 }, { name: 'gallery_files', maxCount: MAX_GALLERY }]);
  admin.use((req, res, next) => {
    if (req.is('multipart/form-data')) {
      return upload(req, res, (err) => {
        if (err) { req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 6 MB or smaller.' : 'Could not read the uploaded photos.'; }
        next();
      });
    }
    next();
  });

  admin.use((req, res, next) => {
    if (!req.session) return res.redirect('/admin/login');
    if (req.method === 'POST' && req.body._csrf !== req.session.csrf) {
      return res.status(403).render('message', { title: 'Session expired', body: 'Please go back, refresh the page and try again.' });
    }
    res.locals.csrf = req.session.csrf;
    res.set('Cache-Control', 'no-store');
    next();
  });

  admin.post('/logout', (req, res) => { res.endSession(); res.redirect(303, '/'); });

  admin.get('/', (req, res) => {
    const open = OPEN_STATUSES.map(() => '?').join(',');
    const count = (sql, ...p) => db.prepare(sql).get(...p).n;
    const stats = {
      available: count("SELECT COUNT(*) AS n FROM vehicles WHERE status = 'available'"),
      reserved: count("SELECT COUNT(*) AS n FROM vehicles WHERE status = 'reserved'"),
      newEnquiries: count("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'"),
      open: count(`SELECT COUNT(*) AS n FROM enquiries WHERE status IN (${open})`, ...OPEN_STATUSES),
      due: count(`SELECT COUNT(*) AS n FROM enquiries WHERE status IN (${open}) AND next_follow_up <= date('now')`, ...OPEN_STATUSES),
      won: count("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'won'"),
    };
    const bySource = db.prepare("SELECT source, COUNT(*) AS total, SUM(status = 'won') AS won FROM enquiries GROUP BY source ORDER BY total DESC").all();
    const byStatus = Object.fromEntries(db.prepare('SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status').all().map((r) => [r.status, r.n]));
    const due = db.prepare(`SELECT e.*, v.ref, v.make, v.model, v.variant FROM enquiries e LEFT JOIN vehicles v ON v.id = e.vehicle_id
      WHERE e.status IN (${open}) AND e.next_follow_up <= date('now') ORDER BY e.next_follow_up LIMIT 10`).all(...OPEN_STATUSES);
    res.render('admin/dashboard', { title: 'Dashboard', stats, bySource, byStatus, due, ENQUIRY_STATUSES });
  });

  // Flagship campaign (drives the home-page hero)
  admin.get('/campaign', (req, res) => {
    const row = db.prepare('SELECT * FROM campaign WHERE id = 1').get() || {};
    const vehicles = db.prepare("SELECT id, ref, make, model, variant, image_url FROM vehicles WHERE status != 'sold' ORDER BY featured DESC, make, model").all();
    const selected = row.vehicle_id ? db.prepare('SELECT * FROM vehicles WHERE id = ?').get(row.vehicle_id) : null;
    res.render('admin/campaign', { title: 'Flagship campaign', campaign: row, vehicles, selected, saved: req.query.saved === '1' });
  });

  admin.post('/campaign', async (req, res, next) => {
    try {
      const existing = db.prepare('SELECT * FROM campaign WHERE id = 1').get() || {};
      const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(intOrNull(req.body.vehicle_id));
      // APX-02: when the flagship vehicle changes, copy and imagery written for the
      // previous car must not carry over (e.g. a Porsche track photo on a Corolla).
      // A stale hero image is dropped, and any field left unchanged from the previous
      // vehicle is cleared so it regenerates from the new car's own details.
      const vehicleChanged = (existing.vehicle_id || null) !== (vehicle ? vehicle.id : null);
      // Hero image: keep existing, clear on request or vehicle change, accept a pasted link, or an upload.
      let hero_image = existing.hero_image || '';
      if (req.body.remove_image || vehicleChanged) hero_image = '';
      const pasted = clean(req.body.hero_image, 500);
      if (pasted) hero_image = pasted;
      const uploaded = (await storeUploads((req.files || {}).image_file, { env }))[0];
      if (uploaded) hero_image = uploaded;
      const errors = [];
      if (req.uploadError) errors.push(req.uploadError);
      if (hero_image && !okLink(hero_image)) errors.push('The hero image link must start with https:// (or be an uploaded photo).');
      // A text field submitted unchanged after a vehicle switch is blanked so
      // getCampaign rebuilds it from the new vehicle rather than keeping old copy.
      const copyField = (name, max) => {
        const v = clean(req.body[name], max);
        return vehicleChanged && v === (existing[name] || '') ? '' : v;
      };
      const claimsIn = String(req.body.claims || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 4).join('\n');
      const data = {
        vehicle_id: vehicle ? vehicle.id : null,
        eyebrow: copyField('eyebrow', 80),
        headline: copyField('headline', 80),
        subhead: copyField('subhead', 300),
        cta_label: copyField('cta_label', 60),
        claims: vehicleChanged && claimsIn === (existing.claims || '') ? '' : claimsIn,
        hero_image,
      };
      if (errors.length) {
        const vehicles = db.prepare("SELECT id, ref, make, model, variant, image_url FROM vehicles WHERE status != 'sold' ORDER BY featured DESC, make, model").all();
        return res.status(400).render('admin/campaign', { title: 'Flagship campaign', campaign: { ...existing, ...data }, vehicles, selected: vehicle, errors, saved: false });
      }
      db.prepare(`INSERT INTO campaign (id, vehicle_id, eyebrow, headline, subhead, cta_label, claims, hero_image, updated_at)
        VALUES (1, @vehicle_id, @eyebrow, @headline, @subhead, @cta_label, @claims, @hero_image, datetime('now'))
        ON CONFLICT(id) DO UPDATE SET vehicle_id=@vehicle_id, eyebrow=@eyebrow, headline=@headline, subhead=@subhead,
          cta_label=@cta_label, claims=@claims, hero_image=@hero_image, updated_at=datetime('now')`).run(data);
      res.redirect(303, '/admin/campaign?saved=1');
    } catch (err) { next(err); }
  });

  // Vehicles
  admin.get('/vehicles', (req, res) => {
    const vehicles = db.prepare(`SELECT v.*, (SELECT COUNT(*) FROM enquiries e WHERE e.vehicle_id = v.id) AS enquiries
      FROM vehicles v ORDER BY v.featured DESC, v.created_at DESC, v.id DESC`).all();
    res.render('admin/vehicles', { title: 'Vehicles', vehicles });
  });

  const vehicleForm = (res, vehicle, errors = [], status = 200) => res.status(status).render('admin/vehicle-form', {
    title: vehicle.id ? `Edit ${vehicle.ref}` : 'New vehicle', vehicle, errors,
    BODIES, TRANSMISSIONS, DRIVETRAINS, FUELS, VEHICLE_STATUSES, CURRENCIES,
  });

  const okLink = (u) => /^https:\/\/\S+$/.test(u) || /^\/(img|uploads)\/[\w.-]+$/.test(u);
  const asList = (v) => [].concat(v || []).filter(Boolean);

  function readVehicle(body) {
    const v = {
      make: clean(body.make, 40), model: clean(body.model, 60), variant: clean(body.variant, 60),
      year: intOrNull(body.year), price: intOrNull(body.price) || 0,
      currency: oneOf(body.currency, CURRENCIES, 'USD'), mileage_km: intOrNull(body.mileage_km),
      body: oneOf(body.body, BODIES, 'coupe'), transmission: oneOf(body.transmission, TRANSMISSIONS, 'pdk'),
      drivetrain: oneOf(body.drivetrain, DRIVETRAINS, 'rwd'), fuel: oneOf(body.fuel, FUELS, 'petrol'),
      power_ps: intOrNull(body.power_ps), accel: clean(body.accel, 20), top_speed: intOrNull(body.top_speed),
      exterior: clean(body.exterior, 80), interior: clean(body.interior, 80),
      description: clean(body.description, 4000), highlights: clean(body.highlights, 2000),
      status: oneOf(body.status, VEHICLE_STATUSES, 'available'), featured: body.featured ? 1 : 0,
    };
    const errors = [];
    if (v.make.length < 2) errors.push('Enter the make (for example “Toyota”).');
    if (v.model.length < 2) errors.push('Enter the model (for example “RAV4”).');
    const maxYear = new Date().getFullYear() + 1;
    if (v.year === null) errors.push('Enter the model year.');
    else if (v.year < 1950 || v.year > maxYear) errors.push(`Enter a model year between 1950 and ${maxYear}.`);
    return { v, errors };
  }

  async function composeImages(req, existing = { image_url: '', gallery: '' }) {
    const files = req.files || {};
    const errors = [];
    let image_url = existing.image_url || '';
    const pastedMain = clean(req.body.image_url, 500);
    if (req.body.remove_image) image_url = '';
    if (pastedMain) image_url = pastedMain;
    const mainUpload = (await storeUploads(files.image_file, { env }))[0];
    if (mainUpload) image_url = mainUpload;
    if (image_url && !okLink(image_url)) errors.push('The main photo link must start with https://');

    const removed = new Set(asList(req.body.remove_gallery));
    const kept = (existing.gallery ? existing.gallery.split('\n') : []).filter((u) => u && !removed.has(u));
    const added = String(req.body.add_links || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const uploaded = await storeUploads(files.gallery_files, { env });
    const gallery = [...new Set([...kept, ...added, ...uploaded])].slice(0, MAX_GALLERY);
    if (!gallery.every(okLink)) errors.push('Every extra photo link must start with https:// (one per line).');

    return { image_url, gallery: gallery.join('\n'), errors };
  }

  admin.get('/vehicles/new', (req, res) => vehicleForm(res, { make: '', body: 'suv', transmission: 'automatic', drivetrain: 'awd', fuel: 'petrol', currency: 'USD', status: 'available', year: new Date().getFullYear() }));

  admin.post('/vehicles', async (req, res, next) => {
    try {
      const { v, errors } = readVehicle(req.body);
      if (req.uploadError) errors.push(req.uploadError);
      if (errors.length) return vehicleForm(res, { ...v, image_url: clean(req.body.image_url, 500), gallery: '', specs: '' }, errors, 400);
      const img = await composeImages(req, {});
      if (img.errors.length) return vehicleForm(res, { ...v, image_url: img.image_url, gallery: img.gallery, specs: '' }, img.errors, 400);
      const record = {
        ref: nextRef(db), ...v, image_url: img.image_url, gallery: img.gallery, specs: '',
      };
      db.prepare(`INSERT INTO vehicles (ref, make, model, variant, year, price, currency, mileage_km, body, transmission, drivetrain, fuel, power_ps, accel, top_speed, exterior, interior, description, highlights, specs, image_url, gallery, status, featured)
        VALUES (@ref, @make, @model, @variant, @year, @price, @currency, @mileage_km, @body, @transmission, @drivetrain, @fuel, @power_ps, @accel, @top_speed, @exterior, @interior, @description, @highlights, @specs, @image_url, @gallery, @status, @featured)`)
        .run(record);
      res.redirect(303, '/admin/vehicles');
    } catch (err) { next(err); }
  });

  admin.get('/vehicles/:id/edit', (req, res, next) => {
    const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(intOrNull(req.params.id));
    if (!vehicle) return next();
    vehicleForm(res, vehicle);
  });

  admin.post('/vehicles/:id', async (req, res, next) => {
    try {
      const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(intOrNull(req.params.id));
      if (!existing) return next();
      const { v, errors } = readVehicle(req.body);
      if (req.uploadError) errors.push(req.uploadError);
      if (errors.length) return vehicleForm(res, { ...existing, ...v }, errors, 400);
      const img = await composeImages(req, existing);
      const full = { ...existing, ...v, ...img };
      if (img.errors.length) return vehicleForm(res, full, img.errors, 400);
      db.prepare(`UPDATE vehicles SET make=?, model=?, variant=?, year=?, price=?, currency=?, mileage_km=?, body=?, transmission=?, drivetrain=?, fuel=?, power_ps=?, accel=?, top_speed=?, exterior=?, interior=?, description=?, highlights=?, image_url=?, gallery=?, status=?, featured=? WHERE id=?`)
        .run(full.make, full.model, full.variant, full.year, full.price, full.currency, full.mileage_km, full.body, full.transmission, full.drivetrain, full.fuel, full.power_ps, full.accel, full.top_speed, full.exterior, full.interior, full.description, full.highlights, full.image_url, full.gallery, full.status, full.featured, existing.id);
      res.redirect(303, '/admin/vehicles');
    } catch (err) { next(err); }
  });

  admin.post('/vehicles/:id/delete', (req, res) => {
    db.prepare('DELETE FROM vehicles WHERE id = ?').run(intOrNull(req.params.id));
    res.redirect(303, '/admin/vehicles');
  });

  // Enquiries
  admin.get('/enquiries', (req, res) => {
    const f = {
      status: oneOf(req.query.status, [...ENQUIRY_STATUSES, 'open'], ''),
      source: oneOf(req.query.source, SOURCES, ''),
      due: req.query.due === '1',
    };
    const where = ['1 = 1'];
    const params = [];
    // Stage and due are independent predicates (AND); an explicit stage is never
    // overwritten by the due filter. Closed stages have no follow-up date, so a
    // closed-stage + due combination correctly returns zero.
    if (f.status === 'open') { where.push(`e.status IN (${OPEN_STATUSES.map(() => '?').join(',')})`); params.push(...OPEN_STATUSES); }
    else if (f.status) { where.push('e.status = ?'); params.push(f.status); }
    if (f.source) { where.push('e.source = ?'); params.push(f.source); }
    if (f.due) where.push("e.next_follow_up IS NOT NULL AND e.next_follow_up <= date('now')");
    const enquiries = db.prepare(`SELECT e.*, v.ref, date('now') AS today FROM enquiries e LEFT JOIN vehicles v ON v.id = e.vehicle_id
      WHERE ${where.join(' AND ')} ORDER BY e.created_at DESC, e.id DESC`).all(...params);
    res.render('admin/enquiries', { title: 'Enquiries', enquiries, f, ENQUIRY_STATUSES, SOURCES });
  });

  const enquiryFormData = () => ({
    vehicles: db.prepare('SELECT id, ref, make, model, variant FROM vehicles ORDER BY ref').all(), SOURCES, ENQUIRY_STATUSES,
  });

  admin.get('/enquiries/new', (req, res) => {
    res.render('admin/enquiry-new', { title: 'Log an enquiry', errors: [], form: { source: 'phone' }, ...enquiryFormData() });
  });

  admin.post('/enquiries', (req, res) => {
    const form = {
      name: clean(req.body.name, 100), phone: clean(req.body.phone, 30), email: clean(req.body.email, 120),
      message: clean(req.body.message, 2000), source: oneOf(req.body.source, SOURCES, 'phone'),
      vehicle_id: intOrNull(req.body.vehicle_id), assigned_to: clean(req.body.assigned_to, 60),
      next_follow_up: isDate(req.body.next_follow_up) ? req.body.next_follow_up : null,
    };
    const errors = [];
    if (form.name.length < 2) errors.push('Enter the customer’s name.');
    if (!form.phone && !form.email) errors.push('Enter a phone number or an email address.');
    if (errors.length) return res.status(400).render('admin/enquiry-new', { title: 'Log an enquiry', errors, form, ...enquiryFormData() });
    const vehicle = db.prepare('SELECT id FROM vehicles WHERE id = ?').get(form.vehicle_id);
    const result = db.prepare(`INSERT INTO enquiries (vehicle_id, name, phone, email, message, source, assigned_to, next_follow_up)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(vehicle ? vehicle.id : null, form.name, form.phone, form.email, form.message, form.source, form.assigned_to, form.next_follow_up);
    res.redirect(303, `/admin/enquiries/${result.lastInsertRowid}`);
  });

  admin.get('/enquiries/:id', (req, res, next) => {
    const enquiry = db.prepare(`SELECT e.*, v.ref, v.make, v.model, v.variant FROM enquiries e
      LEFT JOIN vehicles v ON v.id = e.vehicle_id WHERE e.id = ?`).get(intOrNull(req.params.id));
    if (!enquiry) return next();
    const notes = db.prepare('SELECT * FROM enquiry_notes WHERE enquiry_id = ? ORDER BY created_at DESC, id DESC').all(enquiry.id);
    res.render('admin/enquiry', { title: `Enquiry from ${enquiry.name}`, enquiry, notes, ENQUIRY_STATUSES });
  });

  admin.post('/enquiries/:id', (req, res, next) => {
    const enquiry = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(intOrNull(req.params.id));
    if (!enquiry) return next();
    const status = oneOf(req.body.status, ENQUIRY_STATUSES, enquiry.status);
    const followUp = OPEN_STATUSES.includes(status) && isDate(req.body.next_follow_up) ? req.body.next_follow_up : null;
    db.prepare("UPDATE enquiries SET status = ?, assigned_to = ?, next_follow_up = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, clean(req.body.assigned_to, 60), followUp, enquiry.id);
    const note = clean(req.body.note, 2000);
    const changed = status !== enquiry.status ? `Status: ${ENQ_LABEL[enquiry.status]} → ${ENQ_LABEL[status]}. ` : '';
    if (note || changed) {
      db.prepare('INSERT INTO enquiry_notes (enquiry_id, note, author) VALUES (?, ?, ?)').run(enquiry.id, `${changed}${note}`.trim(), req.session.user);
    }
    res.redirect(303, `/admin/enquiries/${enquiry.id}`);
  });

  app.use('/admin', admin);

  app.use((req, res) => {
    res.status(404).render('message', { title: 'Page not found', body: 'The page you are looking for does not exist, or the vehicle has been removed from stock.' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).render('message', { title: 'Something went wrong', body: 'Please try again in a moment, or call us directly.' });
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log(`Listening on http://localhost:${port}`);
    if (!process.env.ADMIN_PASSWORD) console.log('Demo staff login: admin / admin123 (set ADMIN_PASSWORD before going live)');
  });
}

module.exports = { createApp };
