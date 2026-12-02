/**
 * AURA — WEAR YOUR ENERGY
 * Production Node.js + Express Backend Server
 * Handles: SQLite Database API, Customer JWT Auth, Protected Owner Admin API,
 * Real Razorpay Server-Side Order Creation & Signature Verification, & Static UI.
 */

'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const {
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
} = require('./db');

const app = express();
const PORT = Number(process.env.PORT || 4173);

app.use(express.json({ limit: '16mb' }));

// CORS headers (supports both same-origin and external frontend hosting)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Security: Never expose database, env, or server source over static serving
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.endsWith('.db') ||
    p.endsWith('.db-wal') ||
    p.endsWith('.db-shm') ||
    p.startsWith('/.env') ||
    p === '/db.js' ||
    p === '/server.js' ||
    p === '/render.yaml' ||
    p === '/package.json' ||
    p === '/package-lock.json' ||
    p.startsWith('/.surge') ||
    p.startsWith('/.vercel')
  ) {
    return res.status(404).send('Not found');
  }
  next();
});

// Clean route for /admin
app.get(['/admin', '/admin/'], (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.use(express.static(__dirname, { index: 'index.html' }));

// =========================================================================
// AUTH MIDDLEWARES
// =========================================================================
function extractBearer(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function requireCustomer(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  if (!payload || payload.role !== 'customer' || !payload.userId) {
    return res.status(401).json({ ok: false, error: 'Please sign in to continue.' });
  }
  req.userId = payload.userId;
  next();
}

function optionalCustomer(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  if (payload && payload.role === 'customer' && payload.userId) {
    req.userId = payload.userId;
  }
  next();
}

function requireAdmin(req, res, next) {
  const payload = verifyToken(extractBearer(req));
  if (!payload || payload.role !== 'admin') {
    return res.status(401).json({ ok: false, error: 'Admin authentication required.' });
  }
  next();
}

// =========================================================================
// PRICING & ORDER COMPUTATION (Authoritative Server-Side Validation)
// =========================================================================
function computeAuthoritativeCart(items, couponCode) {
  const pricingMap = getStudioPricingMap();
  const publicSettings = getPublicSettings();
  let subtotal = 0;
  const validatedItems = [];

  for (const item of items) {
    const qty = Math.max(1, Math.min(20, Number(item.quantity || 1)));
    let unitPrice = 0;

    if (item.isCustom) {
      const catId = String(item.id || '').replace(/^custom-/, '');
      const catPricing = pricingMap[catId] || { basePrice: 1199, backPrintExtra: 250 };
      const hasBack = Boolean(item.rawBackArt) || Boolean(item.backText && String(item.backText).trim()) || Boolean(item.backImage);
      unitPrice = catPricing.basePrice + (hasBack ? catPricing.backPrintExtra : 0);
    } else {
      const drop = db.prepare('SELECT * FROM drops WHERE id = ?').get(String(item.id));
      if (!drop) {
        throw new Error(`Product "${item.name || item.id}" is no longer available.`);
      }
      if (drop.stock < qty) {
        throw new Error(`Only ${drop.stock} left in stock for "${drop.title}".`);
      }
      unitPrice = Number(drop.price);
    }

    subtotal += unitPrice * qty;
    validatedItems.push({ ...item, price: unitPrice, quantity: qty });
  }

  let discount = 0;
  const code = String(couponCode || '').trim().toUpperCase();
  if (code === 'AURA10') discount = Math.round(subtotal * 0.1);
  else if (code === 'WELCOME200') discount = Math.min(subtotal, 200);

  const freeLimit = publicSettings.freeShippingThreshold;
  const shipping = subtotal === 0 || subtotal >= freeLimit ? 0 : publicSettings.shippingFee;
  const total = Math.max(0, subtotal - discount + shipping);

  return { validatedItems, subtotal, discount, shipping, total };
}

// =========================================================================
// PUBLIC STOREFRONT & AUTH ENDPOINTS
// =========================================================================
app.get('/api/health', (req, res) => {
  const dropsCount = db.prepare('SELECT COUNT(*) AS c FROM drops WHERE active = 1').get().c;
  res.json({ ok: true, database: 'sqlite', activeDrops: dropsCount });
});

app.get('/api/bootstrap', (req, res) => {
  const drops = db.prepare('SELECT * FROM drops WHERE active = 1 ORDER BY created_at DESC').all().map(mapDropRow);
  const studioPricing = getStudioPricingMap();
  const settings = getPublicSettings();
  res.json({ ok: true, drops, studioPricing, settings });
});

// Customer Registration
app.post('/api/auth/register', (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').replace(/\D/g, '').slice(-10) || String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (!name || !email || !phone || password.length < 4) {
      return res.status(400).json({ ok: false, error: 'Name, email, phone, and password (min 4 chars) are required.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(email, phone);
    if (existing) {
      return res.status(409).json({ ok: false, error: 'Account already exists with this email or phone. Please sign in.' });
    }

    const user = {
      id: 'USR-' + Date.now(),
      name,
      email,
      phone,
      passwordHash: hashSecret(password),
      address: '',
      city: '',
      pincode: '',
      preferredSize: 'M',
      createdAt: new Date().toISOString()
    };

    db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, address, city, pincode, preferred_size, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(user.id, user.name, user.email, user.phone, user.passwordHash, '', '', '', 'M', user.createdAt);

    const token = signToken({ role: 'customer', userId: user.id });
    const { passwordHash, ...safeUser } = user;
    res.json({ ok: true, token, user: { ...safeUser, savedDesigns: [] } });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Registration failed.' });
  }
});

// Customer Login
app.post('/api/auth/login', (req, res) => {
  const identifier = String(req.body.identifier || '').trim().toLowerCase();
  const phoneClean = identifier.replace(/\D/g, '').slice(-10);
  const password = String(req.body.password || '');

  const row = db
    .prepare('SELECT * FROM users WHERE email = ? OR (phone != "" AND phone = ?)')
    .get(identifier, phoneClean || '__none__');

  if (!row || !verifySecret(password, row.password_hash)) {
    return res.status(401).json({ ok: false, error: 'Invalid email/phone or password.' });
  }

  const savedDesigns = db
    .prepare('SELECT * FROM saved_designs WHERE user_id = ? ORDER BY rowid DESC')
    .all(row.id)
    .map(d => ({
      id: d.id,
      title: d.title,
      categoryId: d.category_id,
      colorName: d.color_name,
      colorHex: d.color_hex,
      size: d.size,
      fabric: d.fabric,
      price: d.price,
      preview: d.preview,
      layers: JSON.parse(d.layers_json || '{}'),
      savedAt: d.saved_at
    }));

  const token = signToken({ role: 'customer', userId: row.id });
  res.json({
    ok: true,
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      address: row.address,
      city: row.city,
      pincode: row.pincode,
      preferredSize: row.preferred_size,
      savedDesigns
    }
  });
});

// Customer Portal Data (Profile + Orders + Saved Designs)
app.get('/api/account/me', requireCustomer, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!row) return res.status(404).json({ ok: false, error: 'User not found.' });

  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? OR phone = ? OR (email != "" AND email = ?) ORDER BY created_at DESC')
    .all(row.id, row.phone, row.email)
    .map(mapOrderRow);

  const savedDesigns = db
    .prepare('SELECT * FROM saved_designs WHERE user_id = ? ORDER BY rowid DESC')
    .all(row.id)
    .map(d => ({
      id: d.id,
      title: d.title,
      categoryId: d.category_id,
      colorName: d.color_name,
      colorHex: d.color_hex,
      size: d.size,
      fabric: d.fabric,
      price: d.price,
      preview: d.preview,
      layers: JSON.parse(d.layers_json || '{}'),
      savedAt: d.saved_at
    }));

  res.json({
    ok: true,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      address: row.address,
      city: row.city,
      pincode: row.pincode,
      preferredSize: row.preferred_size,
      savedDesigns
    },
    orders
  });
});

app.put('/api/account/profile', requireCustomer, (req, res) => {
  const { name, phone, email, address, city, pincode, preferredSize } = req.body || {};
  db.prepare(`
    UPDATE users SET
      name = COALESCE(NULLIF(?, ''), name),
      phone = COALESCE(NULLIF(?, ''), phone),
      email = COALESCE(NULLIF(?, ''), email),
      address = ?,
      city = ?,
      pincode = ?,
      preferred_size = COALESCE(NULLIF(?, ''), preferred_size)
    WHERE id = ?
  `).run(
    String(name || '').trim(),
    String(phone || '').trim(),
    String(email || '').trim().toLowerCase(),
    String(address || '').trim(),
    String(city || '').trim(),
    String(pincode || '').trim(),
    String(preferredSize || '').trim(),
    req.userId
  );
  res.json({ ok: true });
});

app.post('/api/account/designs', requireCustomer, (req, res) => {
  const d = req.body || {};
  const id = d.id || 'SAV-' + Date.now();
  const savedAt = d.savedAt || new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  db.prepare(`
    INSERT INTO saved_designs (id, user_id, title, category_id, color_name, color_hex, size, fabric, price, preview, layers_json, saved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.userId,
    String(d.title || 'Custom Design'),
    String(d.categoryId || 'oversized-tee'),
    String(d.colorName || ''),
    String(d.colorHex || ''),
    String(d.size || 'M'),
    String(d.fabric || ''),
    Number(d.price || 0),
    String(d.preview || ''),
    JSON.stringify(d.layers || {}),
    savedAt
  );
  res.json({ ok: true, id });
});

// Log Custom Studio Design Inquiry
app.post('/api/studio/inquiries', (req, res) => {
  const c = req.body || {};
  const id = 'DES-' + Date.now();
  const createdAt = new Date().toISOString();
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  db.prepare(`
    INSERT INTO custom_inquiries (id, customer_name, customer_phone, garment_type, fabric, color, size_option, description, image, raw_front_art, raw_back_art, date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(c.customerName || 'Studio Designer'),
    String(c.customerPhone || ''),
    String(c.garmentType || 'Custom Tee'),
    String(c.fabric || ''),
    String(c.color || ''),
    String(c.sizeOption || 'M'),
    String(c.description || ''),
    String(c.image || ''),
    String(c.rawFrontArt || ''),
    String(c.rawBackArt || ''),
    date,
    createdAt
  );
  res.json({ ok: true, id });
});

// =========================================================================
// RAZORPAY REAL SERVER-SIDE ORDER CREATION & CHECKOUT
// =========================================================================
app.post('/api/payments/razorpay/order', async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (items.length === 0) {
      return res.status(400).json({ ok: false, error: 'Cart is empty.' });
    }
    const { total } = computeAuthoritativeCart(items, req.body.couponCode);
    const rawSettings = getAllSettingsRaw();
    const keyId = (rawSettings.razorpayKeyId || '').trim();
    const keySecret = (rawSettings.razorpayKeySecret || '').trim();

    if (!keyId || !keySecret || !keyId.startsWith('rzp_')) {
      return res.json({
        ok: true,
        mode: keyId && keyId.startsWith('rzp_') ? 'client_only' : 'sandbox',
        keyId,
        amountPaise: total * 100
      });
    }

    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: total * 100,
        currency: 'INR',
        receipt: 'aura_rcpt_' + Date.now()
      })
    });

    const rzpJson = await rzpRes.json();
    if (!rzpRes.ok) {
      return res.status(502).json({ ok: false, error: rzpJson.error?.description || 'Razorpay order creation failed.' });
    }

    res.json({
      ok: true,
      mode: 'live_verified',
      keyId,
      razorpayOrderId: rzpJson.id,
      amountPaise: rzpJson.amount
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Could not initialize payment.' });
  }
});

// Create Order (with server-side stock decrement & Razorpay HMAC verification)
app.post('/api/orders', optionalCustomer, (req, res) => {
  try {
    const body = req.body || {};
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      return res.status(400).json({ ok: false, error: 'Shopping bag is empty.' });
    }
    if (!body.customerName || !body.phone || !body.address) {
      return res.status(400).json({ ok: false, error: 'Missing delivery details.' });
    }

    const { validatedItems, subtotal, discount, shipping, total } = computeAuthoritativeCart(items, body.couponCode);
    const rawSettings = getAllSettingsRaw();
    const keySecret = (rawSettings.razorpayKeySecret || '').trim();

    let paymentStatus = String(body.paymentStatus || 'Paid');
    let paymentRef = String(body.paymentRef || ('PAY-' + Date.now()));
    const razorpayOrderId = String(body.razorpayOrderId || '');
    const razorpaySignature = String(body.razorpaySignature || '');

    // Verify Razorpay HMAC signature when both order_id and secret are present
    if (body.paymentMethod === 'Razorpay Online' && razorpayOrderId && keySecret) {
      const expectedSig = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpayOrderId}|${paymentRef}`)
        .digest('hex');
      if (
        !razorpaySignature ||
        razorpaySignature.length !== expectedSig.length ||
        !crypto.timingSafeEqual(Buffer.from(razorpaySignature), Buffer.from(expectedSig))
      ) {
        return res.status(400).json({ ok: false, error: 'Payment signature verification failed!' });
      }
      paymentStatus = 'Paid (Verified)';
    }

    const count = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    const orderId = `AURA-${count + 101}${rand}`;
    const createdAt = new Date().toISOString();
    const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

    const timeline = [
      {
        stage: 'Order Placed',
        time: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
        note: `${paymentStatus} • Order received by AURA Atelier.`
      }
    ];

    db.exec('BEGIN IMMEDIATE');
    try {
      const decStock = db.prepare('UPDATE drops SET stock = MAX(0, stock - ?) WHERE id = ? AND stock >= ?');
      for (const it of validatedItems) {
        if (!it.isCustom) {
          const info = decStock.run(it.quantity, String(it.id), it.quantity);
          if (info.changes === 0) {
            throw new Error(`Insufficient stock for "${it.name}".`);
          }
        }
      }

      db.prepare(`
        INSERT INTO orders (
          id, user_id, customer_name, email, phone, address, city, pincode,
          items_json, subtotal, discount, shipping, amount,
          payment_method, payment_status, payment_ref, razorpay_order_id,
          status, tracking_id, courier, admin_note, timeline_json, created_at, date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderId,
        req.userId || null,
        String(body.customerName).trim(),
        String(body.email || '').trim().toLowerCase(),
        String(body.phone).trim(),
        String(body.address).trim(),
        String(body.city || '').trim(),
        String(body.pincode || '').trim(),
        JSON.stringify(validatedItems),
        subtotal,
        discount,
        shipping,
        total,
        String(body.paymentMethod || 'Online'),
        paymentStatus,
        paymentRef,
        razorpayOrderId,
        'Order Placed',
        '',
        'Aura Express / BlueDart',
        'Order received by Aura Atelier.',
        JSON.stringify(timeline),
        createdAt,
        date
      );

      if (req.userId) {
        db.prepare('UPDATE users SET address = ?, city = ?, pincode = ? WHERE id = ?').run(
          String(body.address).trim(),
          String(body.city || '').trim(),
          String(body.pincode || '').trim(),
          req.userId
        );
      }

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const savedOrder = mapOrderRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));
    res.json({ ok: true, order: savedOrder });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Order creation failed.' });
  }
});

// Public Order Tracking (safe summary without exposing full street address)
app.get('/api/orders/track/:orderId', (req, res) => {
  const id = String(req.params.orderId || '').trim().toUpperCase();
  const row = db.prepare('SELECT * FROM orders WHERE UPPER(id) = ?').get(id);
  if (!row) {
    return res.status(404).json({ ok: false, error: 'Order not found.' });
  }
  const full = mapOrderRow(row);
  res.json({
    ok: true,
    order: {
      id: full.id,
      customerName: full.customerName,
      city: full.city,
      items: full.items.map(i => ({ name: i.name, size: i.size, quantity: i.quantity, price: i.price })),
      amount: full.amount,
      paymentMethod: full.paymentMethod,
      paymentRef: full.paymentRef,
      status: full.status,
      trackingId: full.trackingId,
      courier: full.courier,
      adminNote: full.adminNote,
      timeline: full.timeline,
      date: full.date
    }
  });
});

// =========================================================================
// PROTECTED ADMIN API
// =========================================================================
app.post('/api/admin/login', (req, res) => {
  const pin = String(req.body.pin || '').trim();
  const raw = getAllSettingsRaw();
  if (!verifySecret(pin, raw.adminPinHash)) {
    return res.status(401).json({ ok: false, error: 'Incorrect Owner PIN.' });
  }
  const token = signToken({ role: 'admin' }, 60 * 60 * 12);
  res.json({ ok: true, token });
});

app.get('/api/admin/dashboard', requireAdmin, (req, res) => {
  const drops = db.prepare('SELECT * FROM drops ORDER BY created_at DESC').all().map(mapDropRow);
  const studioPricing = getStudioPricingMap();
  const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all().map(mapOrderRow);
  const customInquiries = db.prepare('SELECT * FROM custom_inquiries ORDER BY created_at DESC').all().map(c => ({
    id: c.id,
    customerName: c.customer_name,
    customerPhone: c.customer_phone,
    garmentType: c.garment_type,
    fabric: c.fabric,
    color: c.color,
    sizeOption: c.size_option,
    description: c.description,
    image: c.image,
    rawFrontArt: c.raw_front_art,
    rawBackArt: c.raw_back_art,
    date: c.date,
    createdAt: c.created_at
  }));
  const customers = db
    .prepare(`
      SELECT u.id, u.name, u.email, u.phone, u.address, u.city, u.pincode, u.created_at,
             (SELECT COUNT(*) FROM saved_designs sd WHERE sd.user_id = u.id) AS saved_count
      FROM users u ORDER BY u.created_at DESC
    `)
    .all();

  res.json({
    ok: true,
    drops,
    studioPricing,
    orders,
    customInquiries,
    customers,
    settings: getPublicSettings()
  });
});

// Admin Limited Drops CRUD
app.post('/api/admin/drops', requireAdmin, (req, res) => {
  const d = req.body || {};
  const id = 'aura-drop-' + Date.now();
  const createdAt = new Date().toISOString();
  const sizes = Array.isArray(d.sizes) && d.sizes.length ? d.sizes : ['S', 'M', 'L', 'XL', 'XXL'];

  db.prepare(`
    INSERT INTO drops (id, title, subtitle, category, badge, price, original_price, stock, fabric, color, sizes_json, primary_image, description, active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    String(d.title || 'New Drop').trim(),
    String(d.subtitle || '').trim(),
    String(d.category || 'oversized-tee'),
    String(d.badge || 'LIMITED DROP').trim(),
    Number(d.price || 0),
    Number(d.originalPrice || d.price || 0),
    Number(d.stock ?? 20),
    String(d.fabric || '240 GSM Heavyweight Cotton'),
    String(d.color || 'Jet Black'),
    JSON.stringify(sizes),
    String(d.primaryImage || 'assets/images/drops/drop-ouroboros.jpg'),
    String(d.description || ''),
    createdAt
  );

  res.json({ ok: true, drop: mapDropRow(db.prepare('SELECT * FROM drops WHERE id = ?').get(id)) });
});

app.put('/api/admin/drops/:id', requireAdmin, (req, res) => {
  const d = req.body || {};
  const existing = db.prepare('SELECT * FROM drops WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ ok: false, error: 'Drop not found.' });

  const sizes = Array.isArray(d.sizes) ? JSON.stringify(d.sizes) : existing.sizes_json;
  const activeVal = typeof d.active === 'boolean' ? (d.active ? 1 : 0) : existing.active;

  db.prepare(`
    UPDATE drops SET
      title = ?, subtitle = ?, category = ?, badge = ?,
      price = ?, original_price = ?, stock = ?,
      fabric = ?, color = ?, sizes_json = ?,
      primary_image = ?, description = ?, active = ?
    WHERE id = ?
  `).run(
    d.title !== undefined ? String(d.title).trim() : existing.title,
    d.subtitle !== undefined ? String(d.subtitle).trim() : existing.subtitle,
    d.category !== undefined ? String(d.category) : existing.category,
    d.badge !== undefined ? String(d.badge).trim() : existing.badge,
    d.price !== undefined ? Number(d.price) : existing.price,
    d.originalPrice !== undefined ? Number(d.originalPrice) : existing.original_price,
    d.stock !== undefined ? Number(d.stock) : existing.stock,
    d.fabric !== undefined ? String(d.fabric) : existing.fabric,
    d.color !== undefined ? String(d.color) : existing.color,
    sizes,
    d.primaryImage !== undefined ? String(d.primaryImage) : existing.primary_image,
    d.description !== undefined ? String(d.description) : existing.description,
    activeVal,
    req.params.id
  );

  res.json({ ok: true, drop: mapDropRow(db.prepare('SELECT * FROM drops WHERE id = ?').get(req.params.id)) });
});

app.delete('/api/admin/drops/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM drops WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/admin/drops/reset', requireAdmin, (req, res) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM drops').run();
    const ins = db.prepare(`
      INSERT INTO drops (id, title, subtitle, category, badge, price, original_price, stock, fabric, color, sizes_json, primary_image, description, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of DEFAULT_DROPS) {
      ins.run(d.id, d.title, d.subtitle, d.category, d.badge, d.price, d.originalPrice, d.stock, d.fabric, d.color, JSON.stringify(d.sizes), d.primaryImage, d.description, 1, d.createdAt);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ ok: false, error: 'Failed to reset drops.' });
  }
  res.json({ ok: true });
});

// Admin Studio Pricing
app.put('/api/admin/pricing', requireAdmin, (req, res) => {
  const pricingMap = req.body.pricing || {};
  const upsert = db.prepare(`
    INSERT INTO studio_pricing (category_id, base_price, back_print_extra)
    VALUES (?, ?, ?)
    ON CONFLICT(category_id) DO UPDATE SET base_price = excluded.base_price, back_print_extra = excluded.back_print_extra
  `);
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const [catId, vals] of Object.entries(pricingMap)) {
      upsert.run(catId, Math.max(0, Number(vals.basePrice || 0)), Math.max(0, Number(vals.backPrintExtra || 0)));
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ ok: false, error: 'Could not update pricing.' });
  }
  res.json({ ok: true, studioPricing: getStudioPricingMap() });
});

app.post('/api/admin/pricing/reset', requireAdmin, (req, res) => {
  const upsert = db.prepare(`
    INSERT INTO studio_pricing (category_id, base_price, back_print_extra)
    VALUES (?, ?, ?)
    ON CONFLICT(category_id) DO UPDATE SET base_price = excluded.base_price, back_print_extra = excluded.back_print_extra
  `);
  for (const p of DEFAULT_STUDIO_PRICING) {
    upsert.run(p.id, p.basePrice, p.backPrintExtra);
  }
  res.json({ ok: true, studioPricing: getStudioPricingMap() });
});

// Admin Update Order Tracking
app.put('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, error: 'Order not found.' });

  const status = req.body.status !== undefined ? String(req.body.status) : row.status;
  const trackingId = req.body.trackingId !== undefined ? String(req.body.trackingId).trim() : row.tracking_id;
  const adminNote = req.body.adminNote !== undefined ? String(req.body.adminNote).trim() : row.admin_note;

  let timeline = [];
  try { timeline = JSON.parse(row.timeline_json || '[]'); } catch {}
  if (status !== row.status) {
    timeline.push({
      stage: status,
      time: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      note: adminNote || `Status updated to ${status}`
    });
  }

  db.prepare(`
    UPDATE orders SET status = ?, tracking_id = ?, admin_note = ?, timeline_json = ? WHERE id = ?
  `).run(status, trackingId, adminNote, JSON.stringify(timeline), req.params.id);

  res.json({ ok: true, order: mapOrderRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id)) });
});

// Admin Store & Payment Settings
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const allowed = [
    'razorpayKeyId',
    'upiId',
    'upiMerchantName',
    'whatsapp',
    'freeShippingThreshold',
    'shippingFee',
    'announcement'
  ];
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  for (const k of allowed) {
    if (req.body[k] !== undefined) {
      upsert.run(k, String(req.body[k]).trim());
    }
  }
  if (req.body.razorpayKeySecret && String(req.body.razorpayKeySecret).trim()) {
    upsert.run('razorpayKeySecret', String(req.body.razorpayKeySecret).trim());
  }

  res.json({ ok: true, settings: getPublicSettings() });
});

// Admin Change PIN (Persisted Permanently in SQLite)
app.put('/api/admin/pin', requireAdmin, (req, res) => {
  const currentPin = String(req.body.currentPin || '').trim();
  const newPin = String(req.body.newPin || '').trim();

  if (newPin.length < 4) {
    return res.status(400).json({ ok: false, error: 'New PIN must be at least 4 characters.' });
  }

  const raw = getAllSettingsRaw();
  if (!verifySecret(currentPin, raw.adminPinHash)) {
    return res.status(401).json({ ok: false, error: 'Current PIN is incorrect.' });
  }

  db.prepare(`
    INSERT INTO settings (key, value) VALUES ('adminPinHash', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(hashSecret(newPin));

  res.json({ ok: true });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`AURA Full-Stack Server & SQLite DB running at http://localhost:${PORT}`);
  });
}

module.exports = app;
