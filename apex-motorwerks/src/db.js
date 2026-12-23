const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

// Vehicle taxonomy. Kept small and specific — a specialist Porsche dealership,
// not a generic classifieds site.
const BODIES = ['coupe', 'convertible', 'suv', 'sedan', 'wagon'];
const TRANSMISSIONS = ['pdk', 'manual', 'automatic'];
const DRIVETRAINS = ['rwd', 'awd'];
const FUELS = ['petrol', 'hybrid', 'electric'];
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
  `);
  return db;
}

function nextRef(db) {
  const row = db.prepare("SELECT MAX(CAST(SUBSTR(ref, 5) AS INTEGER)) AS n FROM vehicles").get();
  return `APX-${String((row.n || 900) + 1)}`;
}

module.exports = {
  openDb, hashPassword, verifyPassword, nextRef,
  BODIES, TRANSMISSIONS, DRIVETRAINS, FUELS, VEHICLE_STATUSES, CURRENCIES,
  SOURCES, ENQUIRY_STATUSES, OPEN_STATUSES,
};
