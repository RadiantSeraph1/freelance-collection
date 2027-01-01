// Seed data for the demonstration. Every vehicle below is SAMPLE inventory, not a
// real dealer's stock, and each photograph is illustrative licensed stock (Pexels
// licence) chosen to match the make, model and generation it is labelled with.
// Prices are shown "on application" rather than invented. Technical figures are
// representative published manufacturer data for the stated model and trim; the
// 911 GT3 RS specification is taken from Porsche AG public data (992.1 generation).
const { hashPassword } = require('./db');

const img = (name) => `/img/${name}-lg.jpg`;

// Verified against porsche.com and the Porsche newsroom press kit (992.1 911 GT3 RS).
const GT3RS_SPECS = JSON.stringify([
  { group: 'Engine', label: 'Layout', value: 'Naturally aspirated flat-six (boxer)' },
  { group: 'Engine', label: 'Displacement', value: '3,996 cm³' },
  { group: 'Engine', label: 'Max. power', value: '386 kW / 525 PS @ 8,500 rpm' },
  { group: 'Engine', label: 'Max. torque', value: '465 Nm @ 6,300 rpm' },
  { group: 'Engine', label: 'Max. engine speed', value: '9,000 rpm' },
  { group: 'Engine', label: 'Compression ratio', value: '13.3 : 1' },
  { group: 'Drivetrain', label: 'Gearbox', value: '7-speed PDK dual-clutch' },
  { group: 'Drivetrain', label: 'Drive', value: 'Rear-wheel drive, PTV Plus' },
  { group: 'Performance', label: '0–100 km/h', value: '3.2 s' },
  { group: 'Performance', label: '0–200 km/h', value: '10.6 s' },
  { group: 'Performance', label: 'Top speed', value: '296 km/h' },
  { group: 'Aerodynamics', label: 'Max. downforce', value: '860 kg at 285 km/h' },
  { group: 'Aerodynamics', label: 'Active aero', value: 'DRS adjustable rear + front wing' },
  { group: 'Dimensions', label: 'Kerb weight (DIN)', value: '1,450 kg' },
  { group: 'Dimensions', label: 'Length / width / height', value: '4,572 / 1,900 / 1,322 mm' },
  { group: 'Dimensions', label: 'Wheelbase', value: '2,457 mm' },
]);

const VEHICLES = [
  {
    ref: 'APX-901', make: 'Porsche', model: '911 GT3 RS', variant: 'Weissach Package', year: 2023,
    price: 0, currency: 'USD', mileage_km: 3400, body: 'coupe', transmission: 'pdk', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 525, accel: '3.2 s', top_speed: 296,
    exterior: 'White with black centre-lock wheels', interior: 'Black Race-Tex with contrast stitching',
    description: 'The 992-generation 911 GT3 RS is Porsche’s most track-focused road car: a 4.0-litre naturally aspirated flat-six revving to 9,000 rpm, a DRS-equipped rear wing, and cooling and aerodynamics taken directly from motorsport. Presented here as a sample listing for this demonstration.',
    highlights: [
      '4.0-litre naturally aspirated flat-six, 9,000 rpm redline',
      'DRS active rear wing, up to 860 kg of downforce',
      'Weissach Package: carbon roof, anti-roll bars and paddles',
      'Centre-lock forged magnesium wheels',
    ].join('\n'),
    specs: GT3RS_SPECS,
    image_url: img('gt3rs-apex'),
    gallery: ['aero-wing', 'cockpit', 'headlight', 'louvre'].map(img).join('\n'),
    status: 'available', featured: 1,
  },
  {
    ref: 'APX-902', make: 'Porsche', model: '911 GT3', variant: '', year: 2022,
    price: 0, currency: 'USD', mileage_km: 8500, body: 'coupe', transmission: 'pdk', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 510, accel: '3.4 s', top_speed: 318,
    exterior: 'Shark Blue', interior: 'Black Race-Tex',
    description: 'A 992 911 GT3 finished in Shark Blue with the full bucket-seat specification — the road-and-track 911 before the harder-edged RS. Sample listing shown for demonstration.',
    highlights: ['Swan-neck rear wing', 'Front-axle lift', 'Clubsport package'].join('\n'),
    specs: '',
    image_url: img('front-blue'),
    gallery: ['coast-blue', 'rear-blue'].map(img).join('\n'),
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-903', make: 'Mercedes-Benz', model: 'GLE 450', variant: '4MATIC Coupé', year: 2022,
    price: 0, currency: 'USD', mileage_km: 36000, body: 'suv', transmission: 'automatic', drivetrain: 'awd',
    fuel: 'petrol', power_ps: 367, accel: '', top_speed: null,
    exterior: 'Selenite Grey Metallic', interior: 'Black MB-Tex / leather',
    description: 'A GLE 450 4MATIC in the sloping Coupé body, with the 3.0-litre inline-six and EQ Boost mild-hybrid system — a comfortable, quick family SUV. Sample listing shown for demonstration.',
    highlights: ['3.0-litre inline-six with EQ Boost mild hybrid', '4MATIC all-wheel drive', '9-speed automatic'].join('\n'),
    specs: '',
    image_url: img('gle'),
    gallery: '',
    status: 'reserved', featured: 0,
  },
  {
    ref: 'APX-904', make: 'Mercedes-Benz', model: 'C 300', variant: 'AMG Line', year: 2022,
    price: 0, currency: 'USD', mileage_km: 28000, body: 'sedan', transmission: 'automatic', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 258, accel: '6.0 s', top_speed: 250,
    exterior: 'Selenite Grey Metallic', interior: 'Black ARTICO leather',
    description: 'The W206 C-Class saloon in AMG Line trim: a 2.0-litre turbo four with mild-hybrid assistance, rear-wheel drive and the current Mercedes interior. Sample listing shown for demonstration.',
    highlights: ['2.0-litre turbo with mild-hybrid assist', '9G-TRONIC automatic', 'AMG Line exterior and wheels'].join('\n'),
    specs: '',
    image_url: img('cclass'),
    gallery: '',
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-905', make: 'Toyota', model: 'RAV4', variant: '2.0 VVT-i AWD', year: 2021,
    price: 0, currency: 'USD', mileage_km: 32000, body: 'suv', transmission: 'cvt', drivetrain: 'awd',
    fuel: 'petrol', power_ps: 173, accel: '', top_speed: null,
    exterior: 'Grey Metallic', interior: 'Black cloth / leather',
    description: 'A fifth-generation RAV4 with the 2.0-litre petrol engine and all-wheel drive — the practical, dependable family SUV. Sample listing shown for demonstration.',
    highlights: ['2.0-litre Valvematic petrol', 'All-wheel drive', 'Toyota Safety Sense'].join('\n'),
    specs: '',
    image_url: img('rav4'),
    gallery: '',
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-906', make: 'Jeep', model: 'Wrangler', variant: 'Rubicon', year: 2021,
    price: 0, currency: 'USD', mileage_km: 41000, body: 'suv', transmission: 'automatic', drivetrain: '4wd',
    fuel: 'petrol', power_ps: 285, accel: '', top_speed: null,
    exterior: 'Bright White', interior: 'Black leather',
    description: 'A JL-generation Wrangler Rubicon with the 3.6-litre Pentastar V6 and the serious off-road hardware — locking differentials and a disconnecting sway bar. Sample listing shown for demonstration.',
    highlights: ['3.6-litre Pentastar V6', 'Part-time 4x4 with low range', 'Rubicon locking differentials'].join('\n'),
    specs: '',
    image_url: img('wrangler'),
    gallery: '',
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-907', make: 'Toyota', model: 'Land Cruiser', variant: '80 Series VX', year: 1995,
    price: 0, currency: 'USD', mileage_km: 185000, body: 'suv', transmission: 'automatic', drivetrain: '4wd',
    fuel: 'petrol', power_ps: 215, accel: '', top_speed: null,
    exterior: 'Dark Green', interior: 'Beige cloth',
    description: 'A classic 80 Series Land Cruiser with the 4.5-litre 1FZ-FE straight-six and permanent four-wheel drive — the rugged, go-anywhere Toyota that keeps going. A well-used sample listing shown for demonstration.',
    highlights: ['4.5-litre 1FZ-FE straight-six', 'Permanent four-wheel drive', 'Legendary 80 Series durability'].join('\n'),
    specs: '',
    image_url: img('landcruiser'),
    gallery: '',
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-908', make: 'Toyota', model: 'Corolla', variant: '1.8 VVT-i', year: 2012,
    price: 0, currency: 'USD', mileage_km: 98000, body: 'sedan', transmission: 'automatic', drivetrain: 'fwd',
    fuel: 'petrol', power_ps: 132, accel: '', top_speed: null,
    exterior: 'Pearl White', interior: 'Grey cloth',
    description: 'A tidy, economical Corolla saloon with the 1.8-litre petrol engine — the sensible first car or daily runabout that holds its value. A used sample listing shown for demonstration.',
    highlights: ['1.8-litre VVT-i petrol', 'Low running costs', 'Easy to service and insure'].join('\n'),
    specs: '',
    image_url: img('corolla'),
    gallery: '',
    status: 'available', featured: 0,
  },
];

function seed(db, { adminUser = 'admin', adminPassword = 'admin123', demo = true } = {}) {
  // Admin credential is sourced from ADMIN_PASSWORD/ADMIN_USER on every boot, so
  // changing the env var (and redeploying) updates the login even when the
  // database was restored from a persisted snapshot.
  const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (userCount === 0) {
    db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(adminUser, hashPassword(adminPassword));
  } else {
    db.prepare('UPDATE users SET username = ?, password_hash = ? WHERE id = (SELECT MIN(id) FROM users)').run(adminUser, hashPassword(adminPassword));
  }
  // A real dealer deployment (SEED_DEMO=off or REAL_MODE=on) keeps only its admin
  // login and starts with an empty inventory instead of demonstration vehicles.
  if (!demo) return;
  const vehicleCount = db.prepare('SELECT COUNT(*) AS n FROM vehicles').get().n;
  if (vehicleCount === 0) {
    const insert = db.prepare(`INSERT INTO vehicles
      (ref, make, model, variant, year, price, currency, mileage_km, body, transmission, drivetrain, fuel,
       power_ps, accel, top_speed, exterior, interior, description, highlights, specs, image_url, gallery, status, featured)
      VALUES (@ref, @make, @model, @variant, @year, @price, @currency, @mileage_km, @body, @transmission, @drivetrain, @fuel,
       @power_ps, @accel, @top_speed, @exterior, @interior, @description, @highlights, @specs, @image_url, @gallery, @status, @featured)`);
    for (const v of VEHICLES) insert.run(v);

    // A couple of sample enquiries so the dashboard is not empty in the demo.
    const vid = db.prepare("SELECT id FROM vehicles WHERE ref = 'APX-901'").get().id;
    db.prepare(`INSERT INTO enquiries (vehicle_id, name, phone, email, message, source, status, next_follow_up)
      VALUES (?, 'Daniel Mensah', '+233 20 000 0000', '', 'Is the GT3 RS still available to view this week?', 'whatsapp', 'new', date('now'))`).run(vid);
    db.prepare(`INSERT INTO enquiries (vehicle_id, name, phone, email, message, source, status, next_follow_up)
      VALUES (?, 'A. Owusu', '', 'buyer@example.com', 'Looking for a family RAV4 — can you send the service history?', 'website', 'contacted', date('now','+2 day'))`)
      .run(db.prepare("SELECT id FROM vehicles WHERE ref = 'APX-905'").get().id);
  }

  // Seed the flagship campaign (the GT3 RS) once, if not already configured.
  const campaignCount = db.prepare('SELECT COUNT(*) AS n FROM campaign').get().n;
  if (campaignCount === 0) {
    const flagship = db.prepare("SELECT id FROM vehicles WHERE ref = 'APX-901'").get();
    db.prepare(`INSERT INTO campaign (id, vehicle_id, eyebrow, headline, subhead, cta_label, claims, hero_image)
      VALUES (1, ?, ?, ?, ?, ?, ?, '')`).run(
      flagship ? flagship.id : null,
      'This month at Apex Motorwerks',
      '911 GT3 RS',
      'The sharpest car on our floor right now — a track-bred 911 you can still drive home. Book a viewing in Accra.',
      'Explore the featured GT3 RS',
      ['4.0-litre naturally aspirated flat-six', '9,000 rpm redline', 'Up to 860 kg of downforce'].join('\n'),
    );
  }
}

module.exports = { seed, VEHICLES };
