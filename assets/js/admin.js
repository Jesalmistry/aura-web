/**
 * AURA — WEAR YOUR ENERGY
 * Owner Admin Command Center Engine (Connected to Express + SQLite Backend)
 */

(function (global) {
  'use strict';

  let uploadedDropImageData = null;
  let adminData = {
    drops: [],
    studioPricing: {},
    orders: [],
    customInquiries: [],
    customers: [],
    settings: {}
  };

  function toast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.innerHTML = `<span class="text-[#ecd19a] font-bold">${type === 'error' ? '!' : '✦'}</span><span class="text-xs font-medium">${msg}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => el.remove(), 350);
    }, 3200);
  }

  function checkAuth() {
    const ok = Boolean(AuraStore.getAdminToken());
    document.getElementById('admin-auth-screen')?.classList.toggle('hidden', ok);
    document.getElementById('admin-main')?.classList.toggle('hidden', !ok);
    if (ok) initDashboard();
  }

  function logout() {
    AuraStore.setAdminToken('');
    checkAuth();
  }

  function switchTab(tab) {
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      const active = btn.dataset.tab === tab;
      btn.className = `admin-tab-btn px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
        active ? 'bg-[#d4b072] text-[#090a0d]' : 'bg-white/5 text-neutral-300 hover:bg-white/10'
      }`;
    });
    document.querySelectorAll('.admin-tab-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById(`tab-${tab}`)?.classList.remove('hidden');
  }

  async function refreshFromBackend() {
    const res = await AuraStore.apiFetch('/api/admin/dashboard', {}, 'admin');
    if (!res.ok) {
      if (res.status === 401) {
        logout();
        toast('Session expired. Please sign in again.', 'error');
      }
      return false;
    }
    adminData = res.data;
    const badge = document.getElementById('admin-db-status');
    if (badge) badge.textContent = '● SQLite Database Live';
    return true;
  }

  async function initDashboard() {
    switchTab('drops');
    const ok = await refreshFromBackend();
    if (!ok) return;
    refreshKPIs();
    renderAdminDrops();
    renderStudioPricing();
    renderAdminOrders();
    renderCustomDesigns();
    renderCustomers();
    loadSettingsForm();
  }

  function refreshKPIs() {
    const drops = adminData.drops || [];
    const orders = adminData.orders || [];
    const custom = adminData.customInquiries || [];
    const users = adminData.customers || [];
    const revenue = orders.reduce((s, o) => s + Number(o.amount || 0), 0);

    document.getElementById('kpi-drops').textContent = drops.filter(d => d.active !== false).length;
    document.getElementById('kpi-orders').textContent = orders.length;
    document.getElementById('kpi-revenue').textContent = AuraStore.formatINR(revenue);
    document.getElementById('kpi-custom').textContent = custom.length;

    document.getElementById('badge-orders').textContent = orders.length;
    document.getElementById('badge-custom').textContent = custom.length;
    document.getElementById('badge-customers').textContent = users.length;
  }

  // =========================================================================
  // 1. LIMITED DROPS MANAGER
  // =========================================================================
  function compressUpload(file, maxDim = 1000) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleDropSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const editId = document.getElementById('drop-edit-id').value;

    const payload = {
      title: form.title.value.trim(),
      subtitle: form.subtitle.value.trim(),
      price: Number(form.price.value),
      originalPrice: Number(form.originalPrice.value || form.price.value),
      stock: Number(form.stock.value || 0),
      badge: form.badge.value.trim() || 'LIMITED DROP',
      category: form.category.value,
      fabric: form.fabric.value.trim() || '240 GSM Heavyweight Cotton',
      color: form.color.value.trim() || 'Jet Black',
      sizes: form.sizes.value.split(',').map(s => s.trim()).filter(Boolean),
      description: form.description.value.trim()
    };

    const imageUrl = form.imageUrl.value.trim();
    if (uploadedDropImageData) payload.primaryImage = uploadedDropImageData;
    else if (imageUrl) payload.primaryImage = imageUrl;

    let res;
    if (editId) {
      res = await AuraStore.apiFetch(`/api/admin/drops/${encodeURIComponent(editId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      }, 'admin');
    } else {
      res = await AuraStore.apiFetch('/api/admin/drops', {
        method: 'POST',
        body: JSON.stringify(payload)
      }, 'admin');
    }

    if (!res.ok) {
      toast(res.data.error || 'Failed to save drop', 'error');
      return;
    }

    toast(editId ? `Updated "${payload.title}" in Database!` : `Published "${payload.title}" Live!`);
    resetDropForm();
    await refreshFromBackend();
    renderAdminDrops();
    refreshKPIs();
  }

  function editDrop(dropId) {
    const drop = (adminData.drops || []).find(d => d.id === dropId);
    if (!drop) return;

    const form = document.getElementById('admin-drop-form');
    document.getElementById('drop-edit-id').value = drop.id;
    form.title.value = drop.title || '';
    form.subtitle.value = drop.subtitle || '';
    form.price.value = drop.price || 0;
    form.originalPrice.value = drop.originalPrice || '';
    form.stock.value = drop.stock ?? 20;
    form.badge.value = drop.badge || '';
    form.category.value = drop.category || 'oversized-tee';
    form.fabric.value = drop.fabric || '';
    form.color.value = drop.color || '';
    form.sizes.value = (drop.sizes || ['S', 'M', 'L', 'XL']).join(', ');
    form.description.value = drop.description || '';
    form.imageUrl.value = drop.primaryImage && !drop.primaryImage.startsWith('data:') ? drop.primaryImage : '';
    uploadedDropImageData = null;

    const prev = document.getElementById('admin-drop-img-preview');
    if (prev && drop.primaryImage) {
      prev.innerHTML = `<img src="${drop.primaryImage}" class="h-24 rounded-xl border border-[#d4b072]/40 object-cover" />`;
      prev.classList.remove('hidden');
    }

    document.getElementById('drop-form-mode-badge').textContent = 'Editing Drop';
    document.getElementById('drop-form-heading').textContent = `Edit: ${drop.title}`;
    document.getElementById('drop-submit-btn').textContent = 'Save Drop Changes';
    document.getElementById('drop-cancel-edit-btn').classList.remove('hidden');
    form.scrollIntoView({ behavior: 'smooth' });
  }

  function resetDropForm() {
    document.getElementById('admin-drop-form')?.reset();
    document.getElementById('drop-edit-id').value = '';
    uploadedDropImageData = null;
    document.getElementById('admin-drop-img-preview')?.classList.add('hidden');
    document.getElementById('drop-form-mode-badge').textContent = 'Add New Limited Drop';
    document.getElementById('drop-form-heading').textContent = 'Publish or Edit a Limited Drop';
    document.getElementById('drop-submit-btn').textContent = '+ Publish Limited Drop Live';
    document.getElementById('drop-cancel-edit-btn').classList.add('hidden');
  }

  async function deleteDrop(dropId) {
    if (!confirm('Remove this Limited Drop from the database?')) return;
    const res = await AuraStore.apiFetch(`/api/admin/drops/${encodeURIComponent(dropId)}`, { method: 'DELETE' }, 'admin');
    if (res.ok) {
      await refreshFromBackend();
      renderAdminDrops();
      refreshKPIs();
      toast('Limited Drop removed');
    }
  }

  async function toggleDropVisibility(dropId) {
    const d = (adminData.drops || []).find(x => x.id === dropId);
    if (!d) return;
    const res = await AuraStore.apiFetch(`/api/admin/drops/${encodeURIComponent(dropId)}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !d.active })
    }, 'admin');
    if (res.ok) {
      await refreshFromBackend();
      renderAdminDrops();
      refreshKPIs();
      toast(!d.active ? 'Drop is now Live' : 'Drop hidden from storefront');
    }
  }

  async function restoreDefaultDrops() {
    if (!confirm('Restore the original 3 Limited Drops?')) return;
    const res = await AuraStore.apiFetch('/api/admin/drops/reset', { method: 'POST' }, 'admin');
    if (res.ok) {
      await refreshFromBackend();
      renderAdminDrops();
      refreshKPIs();
      toast('Restored your 3 original Limited Drops');
    }
  }

  function renderAdminDrops() {
    const list = document.getElementById('admin-drops-list');
    if (!list) return;
    const drops = adminData.drops || [];

    if (drops.length === 0) {
      list.innerHTML = `<div class="text-center py-10 text-xs text-neutral-400">No Limited Drops yet. Use the form above to add one!</div>`;
      return;
    }

    list.innerHTML = drops
      .map(
        d => `
        <div class="p-4 rounded-2xl bg-black/40 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-start gap-4">
            <img src="${d.primaryImage}" alt="${d.title}" class="w-20 h-24 rounded-xl object-cover bg-black border border-white/10 shrink-0" />
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h4 class="font-bold text-sm text-white">${d.title}</h4>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#d4b072]/15 text-[#ecd19a] border border-[#d4b072]/35">${d.badge || 'DROP'}</span>
                ${d.active === false ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">Hidden</span>' : ''}
              </div>
              <div class="text-xs text-[#ecd19a] font-bold mt-1">
                ${AuraStore.formatINR(d.price)}
                ${d.originalPrice > d.price ? `<span class="text-neutral-500 line-through font-normal ml-1">${AuraStore.formatINR(d.originalPrice)}</span>` : ''}
                <span class="text-neutral-400 font-normal ml-2">• Stock: ${d.stock ?? 0} pcs</span>
              </div>
              <p class="text-[11px] text-neutral-400 mt-1 line-clamp-2 max-w-xl">${d.description || ''}</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onclick="AuraAdmin.editDrop('${d.id}')" class="px-3.5 py-2 rounded-xl bg-[#d4b072] text-[#090a0d] text-xs font-bold">Edit</button>
            <button type="button" onclick="AuraAdmin.toggleDropVisibility('${d.id}')" class="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white">
              ${d.active === false ? 'Show' : 'Hide'}
            </button>
            <button type="button" onclick="AuraAdmin.deleteDrop('${d.id}')" class="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-xs font-bold">Remove</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  // =========================================================================
  // 1B. CUSTOM STUDIO PRICING MANAGER
  // =========================================================================
  function renderStudioPricing() {
    const container = document.getElementById('admin-studio-pricing-list');
    if (!container) return;
    const overrides = adminData.studioPricing || {};
    const categories = AuraStore.CUSTOM_GARMENT_CATEGORIES.map(c => {
      const ov = overrides[c.id];
      return ov ? Object.assign({}, c, ov) : c;
    });

    container.innerHTML = categories
      .map(
        cat => `
        <div class="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
          <div>
            <div class="text-sm font-bold text-white">${cat.name}</div>
            <div class="text-[11px] text-neutral-400">${cat.desc}</div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[10px] font-bold uppercase text-[#ecd19a] mb-1">Base Price (₹)</label>
              <input type="number" min="1" data-cat-id="${cat.id}" data-field="basePrice" value="${cat.basePrice}" required class="studio-price-input w-full p-2.5 rounded-xl bg-black/60 border border-white/15 text-xs font-bold text-white focus:border-[#d4b072] focus:outline-none" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Back Print Extra (₹)</label>
              <input type="number" min="0" data-cat-id="${cat.id}" data-field="backPrintExtra" value="${cat.backPrintExtra}" required class="studio-price-input w-full p-2.5 rounded-xl bg-black/60 border border-white/15 text-xs font-bold text-white focus:border-[#d4b072] focus:outline-none" />
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  async function handleStudioPricingSubmit(e) {
    e.preventDefault();
    const map = {};
    document.querySelectorAll('.studio-price-input').forEach(inp => {
      const id = inp.dataset.catId;
      const field = inp.dataset.field;
      if (!map[id]) map[id] = {};
      map[id][field] = Math.max(0, Number(inp.value || 0));
    });

    const res = await AuraStore.apiFetch('/api/admin/pricing', {
      method: 'PUT',
      body: JSON.stringify({ pricing: map })
    }, 'admin');

    if (res.ok) {
      await refreshFromBackend();
      toast('Custom Studio prices saved in database!');
    } else {
      toast('Failed to update pricing', 'error');
    }
  }

  async function resetStudioPricing() {
    if (!confirm('Reset all Custom Studio garment prices to default?')) return;
    const res = await AuraStore.apiFetch('/api/admin/pricing/reset', { method: 'POST' }, 'admin');
    if (res.ok) {
      await refreshFromBackend();
      renderStudioPricing();
      toast('Studio prices reset to defaults', 'info');
    }
  }

  // =========================================================================
  // 2. ORDERS & LIVE TRACKING MANAGER
  // =========================================================================
  function renderAdminOrders() {
    const list = document.getElementById('admin-orders-list');
    if (!list) return;
    const orders = adminData.orders || [];

    if (orders.length === 0) {
      list.innerHTML = `<div class="text-center py-12 text-xs text-neutral-400">No online orders yet. When customers place orders from Limited Drops or Custom Studio, they appear here in real time.</div>`;
      return;
    }

    list.innerHTML = orders
      .map(ord => {
        const itemsHtml = Array.isArray(ord.items)
          ? ord.items
              .map(
                i => `
                <div class="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/5">
                  ${i.image ? `<img src="${i.image}" class="w-10 h-12 rounded-lg object-cover bg-black shrink-0" />` : ''}
                  <div class="text-[11px]">
                    <div class="font-bold text-white">${i.name} ${i.isCustom ? '<span class="text-[#ecd19a]">(Custom)</span>' : ''}</div>
                    <div class="text-neutral-400">Size: ${i.size} • Color: ${i.color} • Qty: ${i.quantity} • ${AuraStore.formatINR(i.price)}</div>
                    ${i.notes ? `<div class="text-[#d4b072]">Note: ${i.notes}</div>` : ''}
                  </div>
                </div>
              `
              )
              .join('')
          : `<div class="text-xs text-neutral-300">${ord.items}</div>`;

        return `
          <div class="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <span class="font-mono text-xs font-bold text-[#ecd19a]">${ord.id}</span>
                <span class="text-xs text-white font-semibold ml-2">${ord.customerName}</span>
                <span class="text-[11px] text-neutral-400 ml-2">📞 ${ord.phone} ${ord.city ? '• ' + ord.city : ''}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-extrabold text-emerald-400">${AuraStore.formatINR(ord.amount)}</span>
                <span class="px-2.5 py-1 rounded-full bg-white/10 text-[10px] text-neutral-300">${ord.paymentMethod} (${ord.paymentRef || ''})</span>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">${itemsHtml}</div>

            <div class="text-[11px] text-neutral-400">Ship To: ${ord.address || ''} ${ord.city || ''} ${ord.pincode || ''}</div>

            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-3 border-t border-white/10">
              <select id="ord-status-${ord.id}" class="p-2.5 rounded-xl bg-[#090a0d] border border-white/15 text-xs text-white">
                ${AuraStore.ORDER_STAGES.map(s => `<option value="${s}" ${ord.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <input type="text" id="ord-track-${ord.id}" value="${ord.trackingId || ''}" placeholder="Courier AWB / Tracking ID" class="p-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white" />
              <input type="text" id="ord-note-${ord.id}" value="${ord.adminNote || ''}" placeholder="Update note for customer" class="p-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white" />
              <button type="button" onclick="AuraAdmin.saveOrderTracking('${ord.id}')" class="px-4 py-2.5 rounded-xl btn-gold text-xs uppercase">
                Update Tracking
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function saveOrderTracking(orderId) {
    const status = document.getElementById(`ord-status-${orderId}`)?.value;
    const trackingId = document.getElementById(`ord-track-${orderId}`)?.value.trim();
    const adminNote = document.getElementById(`ord-note-${orderId}`)?.value.trim();

    const res = await AuraStore.apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      body: JSON.stringify({ status, trackingId, adminNote })
    }, 'admin');

    if (res.ok) {
      toast(`Order ${orderId} updated to "${status}"`);
      await refreshFromBackend();
      renderAdminOrders();
      refreshKPIs();
    } else {
      toast('Could not update order', 'error');
    }
  }

  // =========================================================================
  // 3. CUSTOM STUDIO DESIGNS
  // =========================================================================
  function renderCustomDesigns() {
    const list = document.getElementById('admin-custom-list');
    if (!list) return;
    const items = adminData.customInquiries || [];

    if (items.length === 0) {
      list.innerHTML = `<div class="text-center py-12 text-xs text-neutral-400">No custom studio designs submitted yet.</div>`;
      return;
    }

    list.innerHTML = items
      .map(
        c => `
        <div class="p-4 rounded-2xl bg-black/40 border border-white/10 flex flex-col sm:flex-row gap-4 items-start justify-between">
          <div class="flex gap-4">
            ${c.image ? `<img src="${c.image}" class="w-24 h-26 rounded-xl object-cover bg-black border border-white/15 shrink-0" />` : ''}
            <div class="space-y-1 text-xs">
              <div class="font-bold text-white">${c.customerName} <span class="text-neutral-400 font-normal">• ${c.date || ''}</span></div>
              <div class="text-[#ecd19a] font-semibold">${c.garmentType} • ${c.color} • Size ${c.sizeOption}</div>
              <div class="text-neutral-400">Fabric: ${c.fabric}</div>
              <div class="text-neutral-300">${c.description || ''}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            ${c.rawFrontArt ? `<a href="${c.rawFrontArt}" download="front-artwork-${c.id}.png" class="px-3 py-2 rounded-xl bg-[#d4b072] text-[#090a0d] text-[11px] font-bold">Download Front Art</a>` : ''}
            ${c.rawBackArt ? `<a href="${c.rawBackArt}" download="back-artwork-${c.id}.png" class="px-3 py-2 rounded-xl bg-white/10 text-white text-[11px] font-bold">Download Back Art</a>` : ''}
          </div>
        </div>
      `
      )
      .join('');
  }

  // =========================================================================
  // 4. REGISTERED CUSTOMERS
  // =========================================================================
  function renderCustomers() {
    const list = document.getElementById('admin-customers-list');
    if (!list) return;
    const users = adminData.customers || [];

    if (users.length === 0) {
      list.innerHTML = `<div class="text-center py-10 text-xs text-neutral-400">No registered customers yet.</div>`;
      return;
    }

    list.innerHTML = users
      .map(
        u => `
        <div class="p-4 rounded-2xl bg-black/40 border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div class="font-bold text-white">${u.name}</div>
            <div class="text-neutral-400">${u.email} • 📞 ${u.phone}</div>
            <div class="text-[11px] text-neutral-500 mt-0.5">${u.address ? `${u.address}, ${u.city} ${u.pincode}` : 'No saved address yet'}</div>
          </div>
          <div class="text-right">
            <span class="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] text-[#ecd19a]">Saved Designs: ${u.saved_count || 0}</span>
          </div>
        </div>
      `
      )
      .join('');
  }

  // =========================================================================
  // 5. SETTINGS & PERMANENT PIN MANAGEMENT
  // =========================================================================
  function loadSettingsForm() {
    const s = adminData.settings || {};
    document.getElementById('set-razorpay-key').value = s.razorpayKeyId || '';
    const secInput = document.getElementById('set-razorpay-secret');
    if (secInput) {
      secInput.value = '';
      secInput.placeholder = s.hasRazorpaySecret ? '•••••••• (Saved on Server — enter to replace)' : 'Enter Razorpay Key Secret';
    }
    document.getElementById('set-upi-id').value = s.upiId || '';
    document.getElementById('set-upi-name').value = s.upiMerchantName || 'AURA WEAR';
    document.getElementById('set-whatsapp').value = s.whatsapp || '919265380619';
    const pinField = document.getElementById('set-admin-pin');
    if (pinField) {
      pinField.value = '';
      pinField.placeholder = 'Use 🔑 Change PIN button at top';
    }
    document.getElementById('set-free-ship').value = s.freeShippingThreshold ?? 1999;
    document.getElementById('set-ship-fee').value = s.shippingFee ?? 149;
    document.getElementById('set-announcement').value = s.announcement || '';
  }

  async function handleSettingsSubmit(e) {
    e.preventDefault();
    const payload = {
      razorpayKeyId: document.getElementById('set-razorpay-key').value.trim(),
      razorpayKeySecret: document.getElementById('set-razorpay-secret')?.value.trim() || '',
      upiId: document.getElementById('set-upi-id').value.trim(),
      upiMerchantName: document.getElementById('set-upi-name').value.trim() || 'AURA WEAR',
      whatsapp: document.getElementById('set-whatsapp').value.trim(),
      freeShippingThreshold: Number(document.getElementById('set-free-ship').value || 1999),
      shippingFee: Number(document.getElementById('set-ship-fee').value || 149),
      announcement: document.getElementById('set-announcement').value.trim()
    };

    const res = await AuraStore.apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload)
    }, 'admin');

    if (res.ok) {
      await refreshFromBackend();
      loadSettingsForm();
      toast('Payment Gateway & Store Settings saved permanently!');
    } else {
      toast('Failed to save settings', 'error');
    }
  }

  function openChangePin() {
    document.getElementById('change-pin-modal')?.classList.remove('hidden');
  }

  function closeChangePinModal() {
    document.getElementById('change-pin-modal')?.classList.add('hidden');
    document.getElementById('change-pin-form')?.reset();
  }

  async function handleChangePinSubmit(e) {
    e.preventDefault();
    const f = e.target;
    const currentPin = f.currentPin.value.trim();
    const newPin = f.newPin.value.trim();
    const confirmPin = f.confirmPin.value.trim();

    if (newPin.length < 4) {
      toast('New PIN must be at least 4 characters', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      toast('New PIN and confirmation do not match', 'error');
      return;
    }

    const res = await AuraStore.apiFetch('/api/admin/pin', {
      method: 'PUT',
      body: JSON.stringify({ currentPin, newPin })
    }, 'admin');

    if (!res.ok) {
      toast(res.data.error || 'Could not update PIN', 'error');
      return;
    }

    closeChangePinModal();
    toast('Admin PIN updated permanently in SQLite Database!');
  }

  function downloadSnapshot() {
    const dataStr = JSON.stringify(adminData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aura-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Database backup downloaded.');
  }

  // =========================================================================
  // INIT
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('admin-login-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const pin = document.getElementById('admin-passcode-input').value.trim();
      const res = await AuraStore.apiFetch('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ pin })
      });
      if (!res.ok || !res.data.token) {
        toast(res.data.error || 'Incorrect PIN', 'error');
        return;
      }
      AuraStore.setAdminToken(res.data.token);
      document.getElementById('admin-passcode-input').value = '';
      checkAuth();
      toast('Welcome to AURA Admin Panel');
    });

    document.getElementById('admin-drop-form')?.addEventListener('submit', handleDropSubmit);
    document.getElementById('admin-studio-pricing-form')?.addEventListener('submit', handleStudioPricingSubmit);
    document.getElementById('admin-settings-form')?.addEventListener('submit', handleSettingsSubmit);
    document.getElementById('change-pin-form')?.addEventListener('submit', handleChangePinSubmit);

    document.getElementById('admin-drop-file')?.addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      uploadedDropImageData = await compressUpload(file, 1000);
      const prev = document.getElementById('admin-drop-img-preview');
      if (prev) {
        prev.innerHTML = `<img src="${uploadedDropImageData}" class="h-24 rounded-xl border border-[#d4b072]/40 object-cover" />`;
        prev.classList.remove('hidden');
      }
    });

    checkAuth();
  });

  global.AuraAdmin = {
    logout,
    switchTab,
    openChangePin,
    closeChangePinModal,
    downloadSnapshot,
    resetStudioPricing,
    editDrop,
    resetDropForm,
    deleteDrop,
    toggleDropVisibility,
    restoreDefaultDrops,
    saveOrderTracking
  };
})(window);
