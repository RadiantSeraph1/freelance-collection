// Photo uploads for listings.
//
// In production on Vercel (BLOB_READ_WRITE_TOKEN set) each image is stored in a
// public Vercel Blob and its https URL is saved on the listing. With no token
// (local dev) the file is written to data/uploads/ and served from /uploads.
// Either way the listing just keeps a URL, so the rest of the app is unchanged.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 6 * 1024 * 1024; // 6 MB per photo
const MAX_GALLERY = 8;

const LOCAL_DIR = path.join(__dirname, '..', 'data', 'uploads');

function uniqueName(mime) {
  return `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ALLOWED[mime]}`;
}

// Stores one uploaded file and returns the URL to save on the listing.
async function storeUpload(file, { env = process.env, blob } = {}) {
  if (!file || !file.buffer || !file.buffer.length) return null;
  if (!ALLOWED[file.mimetype]) throw new Error('Photos must be JPG, PNG or WebP.');
  const name = uniqueName(file.mimetype);
  if (env.BLOB_READ_WRITE_TOKEN) {
    const client = blob || require('@vercel/blob');
    const { url } = await client.put(`uploads/${name}`, file.buffer, {
      access: 'public', addRandomSuffix: false, contentType: file.mimetype,
    });
    return url;
  }
  const dir = env.UPLOAD_DIR || LOCAL_DIR;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), file.buffer);
  return `/uploads/${name}`;
}

// Stores many files in order, skipping empties. Returns the list of URLs.
async function storeUploads(files, opts) {
  const urls = [];
  for (const f of files || []) {
    const url = await storeUpload(f, opts);
    if (url) urls.push(url);
  }
  return urls;
}

module.exports = { storeUpload, storeUploads, ALLOWED, MAX_BYTES, MAX_GALLERY, LOCAL_DIR };
