/**
 * AURA — WEAR YOUR ENERGY
 * Shared Data Store & Persistence Engine
 * Used by both Storefront (index.html) and Admin Portal (admin.html)
 */

(function (global) {
  'use strict';

  const KEYS = {
    DROPS: 'aura_limited_drops_v2',
    ORDERS: 'aura_orders_v2',
    USERS: 'aura_customers_v2',
    SESSION_USER: 'aura_current_customer_v2',
    CUSTOMER_TOKEN: 'aura_customer_token_v2',
    CUSTOMER_OBJ: 'aura_customer_obj_v2',
    ADMIN_TOKEN: 'aura_admin_token_v2',
    CUSTOM_INQUIRIES: 'aura_custom_inquiries_v2',
    SETTINGS: 'aura_store_settings_v2',
    CART: 'aura_cart_v2',
    WISHLIST: 'aura_wishlist_v2',
    CUSTOM_PRICING: 'aura_custom_studio_pricing_v2',
    UPDATED_AT: 'aura_last_updated_v2',
    CLOUD_URL: 'aura_cloud_sync_url_v2'
  };

  // STRICTLY ONLY THE 3 LIMITED DROPS PROVIDED BY THE BRAND OWNER — NO EXTRAS
  const DEFAULT_LIMITED_DROPS = [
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

  const DEFAULT_SETTINGS = {
    brandName: 'AURA',
    tagline: 'WEAR YOUR ENERGY',
    email: 'aurawear2005@gmail.com',
    instagramHandle: '@officialaura_wear',
    instagramUrl: 'https://www.instagram.com/officialaura_wear',
    whatsapp: '919265380619',
    announcement: 'COMPLIMENTARY PAN-INDIA EXPRESS SHIPPING OVER ₹1,999  ✦  LIMITED DROPS LIVE NOW  ✦  CUSTOM DESIGN STUDIO OPEN',
    freeShippingThreshold: 1999,
    shippingFee: 149,
    razorpayKeyId: '', // Owner enters rzp_live_... or rzp_test_... in Admin Settings
    upiId: '',         // Owner enters Merchant UPI ID (e.g. aurawear@okaxis) in Admin Settings
    upiMerchantName: 'AURA WEAR',
    adminPin: 'aura2026',
    cloudSyncUrl: ''   // Optional Firebase Realtime DB .json URL for instant cross-device sync
  };

  const ORDER_STAGES = [
    'Order Placed',
    'Design & Prep',
    'Printing & Crafting',
    'Quality Check',
    'Shipped',
    'Delivered'
  ];

  const CUSTOM_GARMENT_CATEGORIES = [
    {
      id: 'oversized-tee',
      name: 'Oversized Drop-Shoulder Tee',
      shortName: 'Oversized Tee',
      basePrice: 1199,
      backPrintExtra: 250,
      fabrics: ['240 GSM French Terry Cotton', '260 GSM Heavy Combed Cotton', '220 GSM Bio-Wash Jersey'],
      desc: 'Relaxed boxy drape, dropped shoulders, thick ribbed collar.'
    },
    {
      id: 'classic-tee',
      name: 'Classic Crewneck T-Shirt',
      shortName: 'Crewneck Tee',
      basePrice: 899,
      backPrintExtra: 200,
      fabrics: ['200 GSM 100% Combed Cotton', '220 GSM Supima Luxury Cotton', '180 GSM Breathable Jersey'],
      desc: 'Timeless tailored everyday fit with ultra-smooth finish.'
    },
    {
      id: 'polo-tee',
      name: 'Signature Pique Polo T-Shirt',
      shortName: 'Polo T-Shirt',
      basePrice: 1299,
      backPrintExtra: 250,
      fabrics: ['260 GSM Honeycomb Pique Cotton', '240 GSM Mercerized Matte Pique', '220 GSM Breathable Knit'],
      desc: 'Structured luxury collar, 2-button placket, bespoke emblem ready.'
    },
    {
      id: 'hoodie',
      name: 'Heavyweight Fleece Hoodie',
      shortName: 'Hoodie',
      basePrice: 1999,
      backPrintExtra: 300,
      fabrics: ['380 GSM Brushed Fleece Cotton', '350 GSM Loopback French Terry', '400 GSM Ultra-Heavy Winter Fleece'],
      desc: 'Double-lined structured hood, kangaroo pocket, dropped fit.'
    },
    {
      id: 'sweatshirt',
      name: 'Boxy Crewneck Sweatshirt',
      shortName: 'Sweatshirt',
      basePrice: 1699,
      backPrintExtra: 300,
      fabrics: ['350 GSM French Terry', '380 GSM Soft Brushed Fleece'],
      desc: 'Clean ribbed cuffs and hem, luxury streetwear silhouette.'
    },
    {
      id: 'acid-wash-tee',
      name: 'Acid-Wash Vintage Tee',
      shortName: 'Acid-Wash',
      basePrice: 1149,
      backPrintExtra: 250,
      fabrics: ['240 GSM Enzyme Acid-Wash Cotton', '260 GSM Distressed Heavy Jersey'],
      desc: 'Authentic vintage mineral wash with oversized street cut.'
    },
    {
      id: 'full-sleeve-tee',
      name: 'Full-Sleeve Street Tee',
      shortName: 'Full-Sleeve',
      basePrice: 1149,
      backPrintExtra: 250,
      fabrics: ['220 GSM Combed Cotton', '240 GSM Ribbed-Cuff Jersey'],
      desc: 'Structured long sleeves with ribbed cuffs for year-round layering.'
    },
    {
      id: 'crop-tank',
      name: 'Studio Muscle Tank / Crop',
      shortName: 'Tank / Crop',
      basePrice: 849,
      backPrintExtra: 200,
      fabrics: ['210 GSM Ribbed Stretch Cotton', '200 GSM Soft Combed Jersey'],
      desc: 'Sculpted athletic cut crafted for clean statement prints.'
    }
  ];

  const GARMENT_COLORS = [
    { name: 'Obsidian Black', hex: '#141518', lightText: true },
    { name: 'Pearl Ivory', hex: '#F6F2EA', lightText: false },
    { name: 'Pure White', hex: '#FFFFFF', lightText: false },
    { name: 'Champagne Sand', hex: '#D8C3A5', lightText: false },
    { name: 'Charcoal Slate', hex: '#34373E', lightText: true },
    { name: 'Midnight Navy', hex: '#16213E', lightText: true },
    { name: 'Royal Maroon', hex: '#5C1622', lightText: true },
    { name: 'Forest Emerald', hex: '#183A2B', lightText: true },
    { name: 'Pastel Sage', hex: '#94A89A', lightText: false },
    { name: 'Lavender Mist', hex: '#C7BEDD', lightText: false },
    { name: 'Terracotta Rust', hex: '#9B4529', lightText: true },
    { name: 'Cobalt Blue', hex: '#1D4ED8', lightText: true },
    { name: 'Mocha Espresso', hex: '#4A3428', lightText: true },
    { name: 'Blush Rose', hex: '#E5B8B7', lightText: false }
  ];

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage quota error:', e);
      return false;
    }
  }

  const AuraStore = {
    KEYS,
    ORDER_STAGES,
    CUSTOM_GARMENT_CATEGORIES,
    GARMENT_COLORS,
    backendOnline: false,

    getCustomerToken() {
      return localStorage.getItem(KEYS.CUSTOMER_TOKEN) || '';
    },

    getAdminToken() {
      return sessionStorage.getItem(KEYS.ADMIN_TOKEN) || '';
    },

    setAdminToken(token) {
      if (token) sessionStorage.setItem(KEYS.ADMIN_TOKEN, token);
      else sessionStorage.removeItem(KEYS.ADMIN_TOKEN);
    },

    async apiFetch(url, options = {}, authRole = 'customer') {
      const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
      const token = authRole === 'admin' ? this.getAdminToken() : this.getCustomerToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(url, Object.assign({}, options, { headers }));
      const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
      return { status: res.status, ok: res.ok && data.ok !== false, data };
    },

    async bootstrapFromBackend() {
      try {
        const res = await fetch('/api/bootstrap', { cache: 'no-store' });
        if (!res.ok) return false;
        const data = await res.json();
        if (!data || !data.ok) return false;
        this.backendOnline = true;
        if (Array.isArray(data.drops)) writeJSON(KEYS.DROPS, data.drops);
        if (data.studioPricing) writeJSON(KEYS.CUSTOM_PRICING, data.studioPricing);
        if (data.settings) {
          const merged = Object.assign({}, DEFAULT_SETTINGS, data.settings);
          writeJSON(KEYS.SETTINGS, merged);
        }
        return true;
      } catch {
        this.backendOnline = false;
        return false;
      }
    },

    getDefaultDrops() {
      return JSON.parse(JSON.stringify(DEFAULT_LIMITED_DROPS));
    },

    getDrops() {
      const stored = localStorage.getItem(KEYS.DROPS);
      if (!stored) {
        const defaults = this.getDefaultDrops();
        writeJSON(KEYS.DROPS, defaults);
        return defaults;
      }
      return readJSON(KEYS.DROPS, this.getDefaultDrops());
    },

    saveDrops(drops) {
      const ok = writeJSON(KEYS.DROPS, drops);
      this.touchAndPush();
      return ok;
    },

    resetDefaultDrops() {
      const defaults = this.getDefaultDrops();
      writeJSON(KEYS.DROPS, defaults);
      this.touchAndPush();
      return defaults;
    },

    getSettings() {
      const saved = readJSON(KEYS.SETTINGS, {});
      const cloudUrl = localStorage.getItem(KEYS.CLOUD_URL) || saved.cloudSyncUrl || '';
      return Object.assign({}, DEFAULT_SETTINGS, saved, { cloudSyncUrl: cloudUrl });
    },

    saveSettings(next) {
      if (typeof next.cloudSyncUrl === 'string') {
        localStorage.setItem(KEYS.CLOUD_URL, next.cloudSyncUrl.trim());
      }
      const merged = Object.assign({}, this.getSettings(), next);
      const ok = writeJSON(KEYS.SETTINGS, merged);
      this.touchAndPush();
      return ok;
    },

    getOrders() {
      return readJSON(KEYS.ORDERS, []);
    },

    saveOrders(orders) {
      const ok = writeJSON(KEYS.ORDERS, orders);
      this.touchAndPush();
      return ok;
    },

    async createRazorpayOrder(items, couponCode) {
      try {
        const res = await this.apiFetch('/api/payments/razorpay/order', {
          method: 'POST',
          body: JSON.stringify({ items, couponCode })
        });
        if (res.ok) return res.data;
      } catch {}
      return { ok: true, mode: 'sandbox' };
    },

    async createOrder(orderPayload) {
      if (this.backendOnline || window.location.protocol.startsWith('http')) {
        try {
          const res = await this.apiFetch('/api/orders', {
            method: 'POST',
            body: JSON.stringify(orderPayload)
          });
          if (res.ok && res.data.order) {
            this.backendOnline = true;
            await this.bootstrapFromBackend();
            return res.data.order;
          }
          if (res.status && res.status !== 404) {
            throw new Error(res.data.error || 'Could not place order.');
          }
        } catch (err) {
          if (this.backendOnline) throw err;
        }
      }

      const orders = this.getOrders();
      const seq = (orders.length + 101).toString();
      const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
      const orderId = `AURA-${seq}${rand}`;

      const newOrder = {
        id: orderId,
        userId: orderPayload.userId || null,
        customerName: orderPayload.customerName,
        email: orderPayload.email || '',
        phone: orderPayload.phone,
        address: orderPayload.address || '',
        city: orderPayload.city || '',
        pincode: orderPayload.pincode || '',
        items: orderPayload.items || [],
        subtotal: Number(orderPayload.subtotal || 0),
        discount: Number(orderPayload.discount || 0),
        shipping: Number(orderPayload.shipping || 0),
        amount: Number(orderPayload.amount || 0),
        paymentMethod: orderPayload.paymentMethod || 'Online',
        paymentStatus: orderPayload.paymentStatus || 'Paid',
        paymentRef: orderPayload.paymentRef || ('PAY-' + Date.now()),
        status: orderPayload.status || 'Order Placed',
        trackingId: orderPayload.trackingId || '',
        courier: orderPayload.courier || 'Aura Express / BlueDart',
        adminNote: orderPayload.adminNote || 'Order received by Aura Atelier.',
        timeline: [
          {
            stage: 'Order Placed',
            time: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
            note: 'Payment verified & order confirmed.'
          }
        ],
        createdAt: new Date().toISOString(),
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
      };

      const drops = this.getDrops();
      let dropsChanged = false;
      newOrder.items.forEach(item => {
        if (!item.isCustom) {
          const d = drops.find(x => x.id === item.id);
          if (d && typeof d.stock === 'number') {
            d.stock = Math.max(0, d.stock - (item.quantity || 1));
            dropsChanged = true;
          }
        }
      });
      if (dropsChanged) this.saveDrops(drops);

      orders.unshift(newOrder);
      this.saveOrders(orders);
      return newOrder;
    },

    async trackOrderById(orderId) {
      const cleanId = String(orderId || '').trim().toUpperCase();
      if (!cleanId) return null;
      if (this.backendOnline || window.location.protocol.startsWith('http')) {
        try {
          const res = await this.apiFetch(`/api/orders/track/${encodeURIComponent(cleanId)}`);
          if (res.ok && res.data.order) return res.data.order;
          if (res.status === 404 && this.backendOnline) return null;
        } catch {}
      }
      return this.getOrders().find(o => o.id.toUpperCase() === cleanId) || null;
    },

    updateOrder(orderId, patch) {
      const orders = this.getOrders();
      const idx = orders.findIndex(o => o.id === orderId);
      if (idx === -1) return null;

      const prevStatus = orders[idx].status;
      orders[idx] = Object.assign({}, orders[idx], patch);

      if (patch.status && patch.status !== prevStatus) {
        orders[idx].timeline = orders[idx].timeline || [];
        orders[idx].timeline.push({
          stage: patch.status,
          time: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
          note: patch.adminNote || `Status updated to ${patch.status}`
        });
      }

      this.saveOrders(orders);
      return orders[idx];
    },

    // Customer Auth & Profile
    getUsers() {
      return readJSON(KEYS.USERS, []);
    },

    saveUsers(users) {
      return writeJSON(KEYS.USERS, users);
    },

    getCurrentUser() {
      const cached = readJSON(KEYS.CUSTOMER_OBJ, null);
      if (cached && this.getCustomerToken()) return cached;
      const userId = sessionStorage.getItem(KEYS.SESSION_USER) || localStorage.getItem(KEYS.SESSION_USER);
      if (!userId) return null;
      const users = this.getUsers();
      return users.find(u => u.id === userId) || null;
    },

    async registerUser({ name, email, phone, password }) {
      if (this.backendOnline || window.location.protocol.startsWith('http')) {
        try {
          const res = await this.apiFetch('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, phone, password })
          });
          if (res.ok && res.data.user) {
            this.backendOnline = true;
            localStorage.setItem(KEYS.CUSTOMER_TOKEN, res.data.token);
            writeJSON(KEYS.CUSTOMER_OBJ, res.data.user);
            return { ok: true, user: res.data.user };
          }
          if (res.status !== 404) return { ok: false, error: res.data.error || 'Registration failed.' };
        } catch {}
      }

      const users = this.getUsers();
      const normalizedEmail = (email || '').trim().toLowerCase();
      const normalizedPhone = (phone || '').replace(/\D/g, '').slice(-10);

      if (users.some(u => u.email === normalizedEmail || (normalizedPhone && u.phone === normalizedPhone))) {
        return { ok: false, error: 'An account with this email or phone already exists. Please sign in.' };
      }

      const newUser = {
        id: 'USR-' + Date.now(),
        name: name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone || phone.trim(),
        password,
        city: '',
        address: '',
        pincode: '',
        preferredSize: 'M',
        savedDesigns: [],
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      this.saveUsers(users);
      localStorage.setItem(KEYS.SESSION_USER, newUser.id);
      return { ok: true, user: newUser };
    },

    async loginUser({ identifier, password }) {
      if (this.backendOnline || window.location.protocol.startsWith('http')) {
        try {
          const res = await this.apiFetch('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ identifier, password })
          });
          if (res.ok && res.data.user) {
            this.backendOnline = true;
            localStorage.setItem(KEYS.CUSTOMER_TOKEN, res.data.token);
            writeJSON(KEYS.CUSTOMER_OBJ, res.data.user);
            return { ok: true, user: res.data.user };
          }
          if (res.status !== 404) return { ok: false, error: res.data.error || 'Invalid credentials.' };
        } catch {}
      }

      const users = this.getUsers();
      const idClean = (identifier || '').trim().toLowerCase();
      const phoneClean = (identifier || '').replace(/\D/g, '').slice(-10);

      const user = users.find(
        u => (u.email === idClean || (phoneClean && u.phone === phoneClean)) && u.password === password
      );

      if (!user) {
        return { ok: false, error: 'Invalid email/phone or password.' };
      }

      localStorage.setItem(KEYS.SESSION_USER, user.id);
      return { ok: true, user };
    },

    logoutUser() {
      localStorage.removeItem(KEYS.SESSION_USER);
      sessionStorage.removeItem(KEYS.SESSION_USER);
      localStorage.removeItem(KEYS.CUSTOMER_TOKEN);
      localStorage.removeItem(KEYS.CUSTOMER_OBJ);
    },

    async fetchMyAccount() {
      if (this.getCustomerToken()) {
        try {
          const res = await this.apiFetch('/api/account/me');
          if (res.ok && res.data.user) {
            writeJSON(KEYS.CUSTOMER_OBJ, res.data.user);
            return { ok: true, user: res.data.user, orders: res.data.orders || [] };
          }
          if (res.status === 401) {
            this.logoutUser();
            return { ok: false };
          }
        } catch {}
      }
      const user = this.getCurrentUser();
      if (!user) return { ok: false };
      const orders = this.getOrders().filter(
        o => o.userId === user.id || o.phone === user.phone || (user.email && o.email === user.email)
      );
      return { ok: true, user, orders };
    },

    async updateUserProfile(userId, patch) {
      if (this.getCustomerToken()) {
        try {
          const res = await this.apiFetch('/api/account/profile', {
            method: 'PUT',
            body: JSON.stringify(patch)
          });
          if (res.ok) {
            const cached = Object.assign({}, this.getCurrentUser() || {}, patch);
            writeJSON(KEYS.CUSTOMER_OBJ, cached);
            return cached;
          }
        } catch {}
      }
      const users = this.getUsers();
      const idx = users.findIndex(u => u.id === userId);
      if (idx === -1) return null;
      users[idx] = Object.assign({}, users[idx], patch);
      this.saveUsers(users);
      return users[idx];
    },

    async saveDesignToUser(userId, designObj) {
      if (this.getCustomerToken()) {
        try {
          const res = await this.apiFetch('/api/account/designs', {
            method: 'POST',
            body: JSON.stringify(designObj)
          });
          if (res.ok) {
            const cached = this.getCurrentUser() || {};
            cached.savedDesigns = cached.savedDesigns || [];
            cached.savedDesigns.unshift(designObj);
            writeJSON(KEYS.CUSTOMER_OBJ, cached);
            return cached;
          }
        } catch {}
      }
      const users = this.getUsers();
      const idx = users.findIndex(u => u.id === userId);
      if (idx === -1) return null;
      users[idx].savedDesigns = users[idx].savedDesigns || [];
      users[idx].savedDesigns.unshift(designObj);
      this.saveUsers(users);
      return users[idx];
    },

    // Custom Inquiries / Studio Submissions
    getCustomInquiries() {
      return readJSON(KEYS.CUSTOM_INQUIRIES, []);
    },

    async addCustomInquiry(entry) {
      if (this.backendOnline || window.location.protocol.startsWith('http')) {
        try {
          const res = await this.apiFetch('/api/studio/inquiries', {
            method: 'POST',
            body: JSON.stringify(entry)
          });
          if (res.ok) return res.data;
        } catch {}
      }
      const list = this.getCustomInquiries();
      list.unshift(Object.assign({
        id: 'DES-' + Date.now(),
        createdAt: new Date().toISOString(),
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
      }, entry));
      writeJSON(KEYS.CUSTOM_INQUIRIES, list);
      this.touchAndPush();
      return list[0];
    },

    // Cart & Wishlist
    getCart() {
      return readJSON(KEYS.CART, []);
    },

    saveCart(cart) {
      return writeJSON(KEYS.CART, cart);
    },

    getWishlist() {
      return readJSON(KEYS.WISHLIST, []);
    },

    saveWishlist(wishlist) {
      return writeJSON(KEYS.WISHLIST, wishlist);
    },

    formatINR(amount) {
      return '₹' + Number(amount || 0).toLocaleString('en-IN');
    },

    getCustomPricingMap() {
      return readJSON(KEYS.CUSTOM_PRICING, {});
    },

    getCustomCategories() {
      const overrides = this.getCustomPricingMap();
      return CUSTOM_GARMENT_CATEGORIES.map(cat => {
        const ov = overrides[cat.id];
        if (!ov) return Object.assign({}, cat);
        return Object.assign({}, cat, {
          basePrice: typeof ov.basePrice === 'number' ? ov.basePrice : cat.basePrice,
          backPrintExtra: typeof ov.backPrintExtra === 'number' ? ov.backPrintExtra : cat.backPrintExtra
        });
      });
    },

    saveCustomPricing(pricingMap) {
      const ok = writeJSON(KEYS.CUSTOM_PRICING, pricingMap || {});
      this.touchAndPush();
      return ok;
    },

    resetCustomPricing() {
      localStorage.removeItem(KEYS.CUSTOM_PRICING);
      this.touchAndPush();
      return this.getCustomCategories();
    },

    getSyncPayload() {
      return {
        updatedAt: Number(localStorage.getItem(KEYS.UPDATED_AT) || Date.now()),
        drops: this.getDrops(),
        settings: this.getSettings(),
        orders: this.getOrders(),
        customInquiries: this.getCustomInquiries(),
        customPricing: this.getCustomPricingMap()
      };
    },

    touchAndPush() {
      localStorage.setItem(KEYS.UPDATED_AT, String(Date.now()));
      this.pushCloudSync();
    },

    async pushCloudSync() {
      const url = (localStorage.getItem(KEYS.CLOUD_URL) || this.getSettings().cloudSyncUrl || '').trim();
      if (!url || !url.startsWith('http')) return false;
      try {
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.getSyncPayload())
        });
        return res.ok;
      } catch (e) {
        return false;
      }
    },

    applySnapshotPayload(data) {
      if (!data || typeof data !== 'object') return false;
      if (Array.isArray(data.drops)) writeJSON(KEYS.DROPS, data.drops);
      if (data.settings && typeof data.settings === 'object') {
        const merged = Object.assign({}, DEFAULT_SETTINGS, data.settings);
        writeJSON(KEYS.SETTINGS, merged);
        if (merged.cloudSyncUrl) localStorage.setItem(KEYS.CLOUD_URL, merged.cloudSyncUrl);
      }
      if (Array.isArray(data.orders)) writeJSON(KEYS.ORDERS, data.orders);
      if (Array.isArray(data.customInquiries)) writeJSON(KEYS.CUSTOM_INQUIRIES, data.customInquiries);
      if (data.customPricing && typeof data.customPricing === 'object') writeJSON(KEYS.CUSTOM_PRICING, data.customPricing);
      localStorage.setItem(KEYS.UPDATED_AT, String(data.updatedAt || Date.now()));
      return true;
    },

    async pullCloudSync(onSynced) {
      const localUpdated = Number(localStorage.getItem(KEYS.UPDATED_AT) || 0);
      const url = (localStorage.getItem(KEYS.CLOUD_URL) || this.getSettings().cloudSyncUrl || '').trim();
      const sources = [];
      if (url && url.startsWith('http')) sources.push(url);
      sources.push('./data/aura-data.json?t=' + Date.now());

      for (const src of sources) {
        try {
          const res = await fetch(src, { cache: 'no-store' });
          if (!res.ok) continue;
          const data = await res.json();
          if (!data || typeof data !== 'object') continue;
          const remoteUpdated = Number(data.updatedAt || 0);
          if (remoteUpdated > localUpdated || localUpdated === 0) {
            this.applySnapshotPayload(data);
            if (typeof onSynced === 'function') onSynced(data);
            return true;
          }
        } catch (e) {
          // Ignore missing static snapshot or offline
        }
      }
      return false;
    }
  };

  global.AuraStore = AuraStore;
})(window);
