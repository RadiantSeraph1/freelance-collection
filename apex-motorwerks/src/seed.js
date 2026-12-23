// Seed data for the demonstration. All vehicles are SAMPLE inventory, not a real
// dealer's stock. Photography is illustrative licensed stock (Pexels licence).
// Technical specification for the 911 GT3 RS is taken from Porsche AG public data
// for the 992.1 generation; prices are shown "on application" rather than invented.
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
    ref: 'APX-901', make: 'Porsche', model: '911 GT3 RS', variant: 'Weissach Package', year: 2024,
    price: 0, currency: 'USD', mileage_km: 1200, body: 'coupe', transmission: 'pdk', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 525, accel: '3.2 s', top_speed: 296,
    exterior: 'Ice Grey Metallic', interior: 'Black leather / Race-Tex, Guards Red stitching',
    description: 'The 992-generation 911 GT3 RS is Porsche’s most track-focused road car: a 4.0-litre naturally aspirated flat-six revving to 9,000 rpm, a DRS-equipped rear wing, and cooling and aerodynamics derived directly from motorsport. This example is specified with the Weissach Package and is presented as a sample listing for this demonstration.',
    highlights: [
      '4.0-litre naturally aspirated flat-six, 9,000 rpm redline',
      'DRS active rear wing with 860 kg of downforce at 285 km/h',
      'Weissach Package: carbon roof, anti-roll bars and shift paddles',
      'Centre-lock forged magnesium wheels',
    ].join('\n'),
    specs: GT3RS_SPECS,
    image_url: img('gt3rs-hero'),
    gallery: ['gt3rs-showroom', 'aero-wing', 'cockpit', 'headlight', 'louvre', 'desert-rear'].map(img).join('\n'),
    status: 'available', featured: 1,
  },
  {
    ref: 'APX-902', make: 'Porsche', model: '911 GT3', variant: '', year: 2023,
    price: 0, currency: 'USD', mileage_km: 8500, body: 'coupe', transmission: 'pdk', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 510, accel: '3.4 s', top_speed: 318,
    exterior: 'Shark Blue', interior: 'Black Race-Tex',
    description: 'A 992 911 GT3 finished in Shark Blue with the full bucket-seat specification. Sample listing shown for demonstration.',
    highlights: ['Swan-neck rear wing', 'Front axle lift', 'Clubsport package'].join('\n'),
    specs: '',
    image_url: img('front-blue'),
    gallery: ['track-heritage'].map(img).join('\n'),
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-903', make: 'Porsche', model: '911 Carrera 4 GTS', variant: '', year: 2023,
    price: 0, currency: 'USD', mileage_km: 12000, body: 'coupe', transmission: 'pdk', drivetrain: 'awd',
    fuel: 'petrol', power_ps: 480, accel: '3.3 s', top_speed: 311,
    exterior: 'Gentian Blue Metallic', interior: 'Black / Bordeaux two-tone',
    description: 'All-wheel-drive 911 Carrera 4 GTS — the everyday 911 for drivers who want pace without compromise. Sample listing shown for demonstration.',
    highlights: ['Sport exhaust', 'Sport Chrono package', 'Rear-axle steering'].join('\n'),
    specs: '',
    image_url: img('coast-blue'),
    gallery: ['rear-blue'].map(img).join('\n'),
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-904', make: 'Porsche', model: '911 GT3 Cup', variant: 'Type 992', year: 2022,
    price: 0, currency: 'USD', mileage_km: null, body: 'coupe', transmission: 'pdk', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 510, accel: '', top_speed: null,
    exterior: 'Grand Prix White', interior: 'FIA roll cage, single race seat',
    description: 'A one-make racing 911 GT3 Cup, eligible for Porsche Carrera Cup competition. Track use only. Sample listing shown for demonstration.',
    highlights: ['FIA-homologated safety cage', 'Racing ABS and traction control', 'Sadev sequential gearbox'].join('\n'),
    specs: '',
    image_url: img('track-cup'),
    gallery: ['track-heritage'].map(img).join('\n'),
    status: 'reserved', featured: 0,
  },
  {
    ref: 'APX-905', make: 'Porsche', model: '911 GT3 RS', variant: '', year: 2023,
    price: 0, currency: 'USD', mileage_km: 3400, body: 'coupe', transmission: 'pdk', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 525, accel: '3.2 s', top_speed: 296,
    exterior: 'White with red centre-locks', interior: 'Black Race-Tex',
    description: 'A second 992 911 GT3 RS in a classic white-over-black specification with red centre-lock wheels. Sample listing shown for demonstration.',
    highlights: ['DRS active aerodynamics', 'Carbon-ceramic brakes', 'Lightweight glass'].join('\n'),
    specs: '',
    image_url: img('gt3rs-showroom'),
    gallery: ['aero-wing', 'louvre'].map(img).join('\n'),
    status: 'available', featured: 0,
  },
  {
    ref: 'APX-906', make: 'Porsche', model: '911 GT3', variant: 'Touring Package', year: 2021,
    price: 0, currency: 'USD', mileage_km: 15000, body: 'coupe', transmission: 'manual', drivetrain: 'rwd',
    fuel: 'petrol', power_ps: 510, accel: '3.9 s', top_speed: 320,
    exterior: 'Chalk', interior: 'Black leather',
    description: 'The understated 911 GT3 with the Touring Package and a six-speed manual gearbox — the purist’s choice. Sample listing shown for demonstration.',
    highlights: ['Six-speed manual', 'Deleted rear wing (Touring)', 'Full bucket seats'].join('\n'),
    specs: '',
    image_url: img('desert-rear'),
    gallery: ['louvre'].map(img).join('\n'),
    status: 'available', featured: 0,
  },
];

function seed(db, { adminUser = 'admin', adminPassword = 'admin123' } = {}) {
  const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (userCount === 0) {
    db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(adminUser, hashPassword(adminPassword));
  }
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
      VALUES (?, 'A. Owusu', '', 'buyer@example.com', 'Interested in the Carrera 4 GTS — can you send the service history?', 'website', 'contacted', date('now','+2 day'))`)
      .run(db.prepare("SELECT id FROM vehicles WHERE ref = 'APX-903'").get().id);
  }
}

module.exports = { seed, VEHICLES };
