/**
 * AURA — WEAR YOUR ENERGY
 * SQLite Persistence Layer (using built-in node:sqlite + node:crypto)
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'aura.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const JWT_SECRET = process.env.JWT_SECRET || crypto.createHash('sha256').update(__dirname + '|AURA_2026_JWT').digest('hex');

// =========================================================================
// SCHEMA
// =========================================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS drops (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    category TEXT DEFAULT 'oversized-tee',
    badge TEXT DEFAULT '',
    price INTEGER NOT NULL,
    original_price INTEGER DEFAULT 0,
    stock INTEGER DEFAULT 0,
    fabric TEXT DEFAULT '',
    color TEXT DEFAULT '',
    sizes_json TEXT DEFAULT '["S","M","L","XL"]',
    primary_image TEXT DEFAULT '',
    description TEXT DEFAULT '',
    active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS studio_pricing (
    category_id TEXT PRIMARY KEY,
    base_price INTEGER NOT NULL,
    back_print_extra INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    address TEXT DEFAULT '',
    city TEXT DEFAULT '',
    pincode TEXT DEFAULT '',
    preferred_size TEXT DEFAULT 'M',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS saved_designs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    category_id TEXT NOT NULL,
    color_name TEXT DEFAULT '',
    color_hex TEXT DEFAULT '',
    size TEXT DEFAULT 'M',
    fabric TEXT DEFAULT '',
    price INTEGER NOT NULL,
    preview TEXT DEFAULT '',
    layers_json TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    customer_name TEXT NOT NULL,
    email TEXT DEFAULT '',
    phone TEXT NOT NULL,
    address TEXT DEFAULT '',
    city TEXT DEFAULT '',
    pincode TEXT DEFAULT '',
    items_json TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    discount INTEGER DEFAULT 0,
    shipping INTEGER DEFAULT 0,
    amount INTEGER NOT NULL,
    payment_method TEXT DEFAULT 'Online',
    payment_status TEXT DEFAULT 'Paid',
    payment_ref TEXT DEFAULT '',
    razorpay_order_id TEXT DEFAULT '',
    status TEXT DEFAULT 'Order Placed',
    tracking_id TEXT DEFAULT '',
    courier TEXT DEFAULT 'Aura Express / BlueDart',
    admin_note TEXT DEFAULT '',
    timeline_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    date TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_inquiries (
    id TEXT PRIMARY KEY,
    customer_name TEXT NOT NULL,
    customer_phone TEXT DEFAULT '',
    garment_type TEXT NOT NULL,
    fabric TEXT DEFAULT '',
    color TEXT DEFAULT '',
    size_option TEXT DEFAULT 'M',
    description TEXT DEFAULT '',
    image TEXT DEFAULT '',
    raw_front_art TEXT DEFAULT '',
    raw_back_art TEXT DEFAULT '',
    date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

// =========================================================================
// CRYPTO & TOKEN HELPERS
// =========================================================================
function hashSecret(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(plain, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hashHex] = stored.split(':');
  const derived = crypto.scryptSync(String(plain), salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signToken(payload, expiresInSeconds = 60 * 60 * 24 * 7) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const body = base64url(JSON.stringify({ ...payload, exp }));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// =========================================================================
// SEED DEFAULTS (STRICTLY ONLY THE 3 LIMITED DROPS — NO EXTRAS)
// =========================================================================
const DEFAULT_DROPS = [
  {
    id: 'aura-drop-01',
    title: 'Ouroboros Crimson Crest',
    subtitle: 'Sacred Infinity Serpent Edition',
    category: 'oversized-tee',
    badge: 'LIMITED DROP 01',
    price: 1499,
    originalPrice: 2199,
    stock: 25,
    fabric: '240 GSM Heavyweight French Terry Cotton',
    color: 'Jet Obsidian Black',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    primaryImage: 'assets/images/drops/drop-ouroboros.jpg',
    description: 'An emblem of eternal energy and rebirth. Crafted from 240 GSM heavyweight brushed cotton with high-density crimson puff & metallic-edge screen print and signature woven AURA neck label.',
    active: true,
    createdAt: '2026-11-28T10:00:00Z'
  },
  {
    id: 'aura-drop-02',
    title: 'Apex Racing Heritage — Front & Back',
    subtitle: 'Championship Velocity Collector Tee',
    category: 'oversized-tee',
    badge: 'LIMITED DROP 02',
    price: 1799,
    originalPrice: 2499,
    stock: 18,
    fabric: '260 GSM Super-Combed Bio-Washed Cotton',
    color: 'Matte Pit-Lane Black',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    primaryImage: 'assets/images/drops/drop-racing-edition.jpg',
    description: 'Full-canvas dual-sided collector edition featuring high-contrast motorsport manga panels on the front and the iconic victory podium artwork across the back. Built for bold streetwear presence.',
    active: true,
    createdAt: '2026-11-28T10:01:00Z'
  },
  {
    id: 'aura-drop-03',
    title: 'Divya Prem — Radha Krishna 3D Lotus',
    subtitle: 'Spiritual Couture Art Edition',
    category: 'classic-tee',
    badge: 'LIMITED DROP 03',
    price: 1599,
    originalPrice: 2299,
    stock: 20,
    fabric: '240 GSM Supima Blend Luxury Jersey',
    color: 'Midnight Onyx Black',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    primaryImage: 'assets/images/drops/drop-radha-krishna.jpg',
    description: 'Where timeless Indian devotion meets contemporary luxury streetwear. Features ultra-crisp DTF portraiture framed by a vibrant dimensional pink lotus bloom and signature AURA collar branding.',
    active: true,
    createdAt: '2026-11-28T10:02:00Z'
  }
];

const DEFAULT_STUDIO_PRICING = [
  { id: 'oversized-tee', basePrice: 1199, backPrintExtra: 250 },
  { id: 'classic-tee', basePrice: 899, backPrintExtra: 200 },
  { id: 'polo-tee', basePrice: 1299, backPrintExtra: 250 },
  { id: 'hoodie', basePrice: 1999, backPrintExtra: 300 },
  { id: 'sweatshirt', basePrice: 1699, backPrintExtra: 300 },
  { id: 'acid-wash-tee', basePrice: 1149, backPrintExtra: 250 },
  { id: 'full-sleeve-tee', basePrice: 1149, backPrintExtra: 250 },
  { id: 'crop-tank', basePrice: 849, backPrintExtra: 200 }
];

function seedIfEmpty() {
  const dropCount = db.prepare('SELECT COUNT(*) AS c FROM drops').get().c;
  if (dropCount === 0) {
    const insertDrop = db.prepare(`
      INSERT INTO drops (id, title, subtitle, category, badge, price, original_price, stock, fabric, color, sizes_json, primary_image, description, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of DEFAULT_DROPS) {
      insertDrop.run(
        d.id, d.title, d.subtitle, d.category, d.badge,
        d.price, d.originalPrice, d.stock, d.fabric, d.color,
        JSON.stringify(d.sizes), d.primaryImage, d.description,
        d.active ? 1 : 0, d.createdAt
      );
    }
  }

  const priceCount = db.prepare('SELECT COUNT(*) AS c FROM studio_pricing').get().c;
  if (priceCount === 0) {
    const insertPrice = db.prepare('INSERT INTO studio_pricing (category_id, base_price, back_print_extra) VALUES (?, ?, ?)');
    for (const p of DEFAULT_STUDIO_PRICING) {
      insertPrice.run(p.id, p.basePrice, p.backPrintExtra);
    }
  }

  const defaultSettings = {
    brandName: 'AURA',
    tagline: 'WEAR YOUR ENERGY',
    email: 'aurawear2005@gmail.com',
    instagramHandle: '@officialaura_wear',
    instagramUrl: 'https://www.instagram.com/officialaura_wear',
    whatsapp: '919265380619',
    announcement: 'COMPLIMENTARY PAN-INDIA EXPRESS SHIPPING OVER ₹1,999  ✦  LIMITED DROPS LIVE NOW  ✦  CUSTOM DESIGN STUDIO OPEN',
    freeShippingThreshold: '1999',
    shippingFee: '149',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    upiId: '',
    upiMerchantName: 'AURA WEAR',
    adminPinHash: hashSecret(process.env.ADMIN_PIN || 'aura2026')
  };

  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, String(v));
  }
}

seedIfEmpty();

// =========================================================================
// QUERY HELPERS
// =========================================================================
function mapDropRow(r) {
  if (!r) return null;
  let sizes = ['S', 'M', 'L', 'XL'];
  try { sizes = JSON.parse(r.sizes_json || '[]'); } catch {}
  return {
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    category: r.category,
    badge: r.badge,
    price: r.price,
    originalPrice: r.original_price,
    stock: r.stock,
    fabric: r.fabric,
    color: r.color,
    sizes,
    primaryImage: r.primary_image,
    description: r.description,
    active: Boolean(r.active),
    createdAt: r.created_at
  };
}

function mapOrderRow(r) {
  if (!r) return null;
  let items = [];
  let timeline = [];
  try { items = JSON.parse(r.items_json || '[]'); } catch {}
  try { timeline = JSON.parse(r.timeline_json || '[]'); } catch {}
  return {
    id: r.id,
    userId: r.user_id,
    customerName: r.customer_name,
    email: r.email,
    phone: r.phone,
    address: r.address,
    city: r.city,
    pincode: r.pincode,
    items,
    subtotal: r.subtotal,
    discount: r.discount,
    shipping: r.shipping,
    amount: r.amount,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    paymentRef: r.payment_ref,
    razorpayOrderId: r.razorpay_order_id,
    status: r.status,
    trackingId: r.tracking_id,
    courier: r.courier,
    adminNote: r.admin_note,
    timeline,
    createdAt: r.created_at,
    date: r.date
  };
}

function getAllSettingsRaw() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const obj = {};
  for (const r of rows) obj[r.key] = r.value;
  return obj;
}

function getPublicSettings() {
  const raw = getAllSettingsRaw();
  return {
    brandName: raw.brandName || 'AURA',
    tagline: raw.tagline || 'WEAR YOUR ENERGY',
    email: raw.email || 'aurawear2005@gmail.com',
    instagramHandle: raw.instagramHandle || '@officialaura_wear',
    instagramUrl: raw.instagramUrl || 'https://www.instagram.com/officialaura_wear',
    whatsapp: raw.whatsapp || '919265380619',
    announcement: raw.announcement || '',
    freeShippingThreshold: Number(raw.freeShippingThreshold || 1999),
    shippingFee: Number(raw.shippingFee || 149),
    razorpayKeyId: raw.razorpayKeyId || '',
    upiId: raw.upiId || '',
    upiMerchantName: raw.upiMerchantName || 'AURA WEAR',
    hasRazorpaySecret: Boolean(raw.razorpayKeySecret)
  };
}

function getStudioPricingMap() {
  const rows = db.prepare('SELECT category_id, base_price, back_print_extra FROM studio_pricing').all();
  const map = {};
  for (const r of rows) {
    map[r.category_id] = { basePrice: r.base_price, backPrintExtra: r.back_print_extra };
  }
  return map;
}

module.exports = {
  db,
  DEFAULT_DROPS,
  DEFAULT_STUDIO_PRICING,
  hashSecret,
  verifySecret,
  signToken,
  verifyToken,
  mapDropRow,
  mapOrderRow,
  getAllSettingsRaw,
  getPublicSettings,
  getStudioPricingMap
};
