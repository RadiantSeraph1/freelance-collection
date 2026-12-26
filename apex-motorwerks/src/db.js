const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

// Vehicle taxonomy for a multi-brand dealership: practical cars, SUVs, 4x4s and
// performance machines all share one list.
const BODIES = ['coupe', 'convertible', 'suv', 'sedan', 'wagon', 'hatchback', 'pickup'];
const TRANSMISSIONS = ['pdk', 'manual', 'automatic', 'cvt', 'dct'];
const DRIVETRAINS = ['rwd', 'awd', 'fwd', '4wd'];
const FUELS = ['petrol', 'hybrid', 'electric', 'diesel'];
const VEHICLE_STATUSES = ['available', 'reserved', 'sold'];
const CURRENCIES = ['USD', 'EUR', 'GHS'];
const SOURCES = ['website', 'whatsapp', 'phone', 'walk-in', 'social', 'referral'];
const ENQUIRY_STATUSES = ['new', 'contacted', 'viewing', 'reserved', 'won', 'lost'];
const OPEN_STATUSES = ['new', 'contacted', 'viewing', 'reserved'];

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function openDb(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY,
      ref TEXT NOT NULL UNIQUE,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      variant TEXT NOT NULL DEFAULT '',
      year INTEGER NOT NULL,
      price INTEGER NOT NULL DEFAULT 0,          -- 0 means "price on application"
      currency TEXT NOT NULL DEFAULT 'USD',
      mileage_km INTEGER,
      body TEXT NOT NULL DEFAULT 'coupe',
      transmission TEXT NOT NULL DEFAULT 'pdk',
      drivetrain TEXT NOT NULL DEFAULT 'rwd',
      fuel TEXT NOT NULL DEFAULT 'petrol',
      power_ps INTEGER,
      accel TEXT NOT NULL DEFAULT '',             -- 0-100 km/h, e.g. "3.2 s"
      top_speed INTEGER,                          -- km/h
      exterior TEXT NOT NULL DEFAULT '',
      interior TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      highlights TEXT NOT NULL DEFAULT '',        -- one per line
      specs TEXT NOT NULL DEFAULT '',             -- JSON array of {group,label,value}
      image_url TEXT NOT NULL DEFAULT '',
      gallery TEXT NOT NULL DEFAULT '',           -- one URL per line
      status TEXT NOT NULL DEFAULT 'available',
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY,
      vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'website',
      status TEXT NOT NULL DEFAULT 'new',
      assigned_to TEXT NOT NULL DEFAULT '',
      next_follow_up TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS enquiry_notes (
      id INTEGER PRIMARY KEY,
      enquiry_id INTEGER NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
      note TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);
    CREATE INDEX IF NOT EXISTS idx_enquiries_follow_up ON enquiries(next_follow_up);
    -- The flagship campaign is a single editable row (id = 1). It drives the home
    -- page hero: which vehicle is featured, the headline copy, the supporting
    -- claims and the call to action. Staff change it from the admin, so the Porsche
    -- can be swapped for a Mercedes or a Corolla without touching the design.
    CREATE TABLE IF NOT EXISTS campaign (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
      eyebrow TEXT NOT NULL DEFAULT '',
      headline TEXT NOT NULL DEFAULT '',
      subhead TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT '',
      claims TEXT NOT NULL DEFAULT '',          -- one per line
      hero_image TEXT NOT NULL DEFAULT '',       -- optional override of the vehicle photo
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

// The campaign row joined to its vehicle. Falls back to the featured/first vehicle
// and sensible copy when nothing has been configured yet.
function getCampaign(db) {
  const row = db.prepare('SELECT * FROM campaign WHERE id = 1').get() || {};
  let vehicle = row.vehicle_id ? db.prepare('SELECT * FROM vehicles WHERE id = ?').get(row.vehicle_id) : null;
  if (!vehicle) {
    vehicle = db.prepare("SELECT * FROM vehicles WHERE status != 'sold' ORDER BY featured DESC, id LIMIT 1").get() || null;
  }
  const name = vehicle ? [vehicle.make, vehicle.model].filter(Boolean).join(' ') : '';
  return {
    vehicle,
    vehicle_id: row.vehicle_id || (vehicle ? vehicle.id : null),
    eyebrow: row.eyebrow || 'This month at Apex',
    headline: row.headline || name || 'The featured car',
    subhead: row.subhead || (vehicle ? (vehicle.description || '').split('. ')[0] : ''),
    cta_label: row.cta_label || (name ? `Explore the ${vehicle.model}` : 'Explore the car'),
    claims: (row.claims || '').split('\n').map((s) => s.trim()).filter(Boolean),
    hero_image: row.hero_image || (vehicle ? vehicle.image_url : ''),
  };
}

function nextRef(db) {
  const row = db.prepare("SELECT MAX(CAST(SUBSTR(ref, 5) AS INTEGER)) AS n FROM vehicles").get();
  return `APX-${String((row.n || 900) + 1)}`;
}

module.exports = {
  openDb, hashPassword, verifyPassword, nextRef, getCampaign,
  BODIES, TRANSMISSIONS, DRIVETRAINS, FUELS, VEHICLE_STATUSES, CURRENCIES,
  SOURCES, ENQUIRY_STATUSES, OPEN_STATUSES,
};
