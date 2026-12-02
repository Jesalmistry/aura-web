/**
 * AURA — WEAR YOUR ENERGY
 * Storefront Application Engine
 * Handles: Intro Preloader, Limited Drops, Quick View, Cart, Real Payment Checkout
 * (Razorpay + UPI), Customer Auth, Profile, Wishlist & Live 6-Step Order Tracking.
 */

(function (global) {
  'use strict';

  const appState = {
    cart: AuraStore.getCart(),
    wishlist: AuraStore.getWishlist(),
    appliedCoupon: null,
    selectedDropSize: 'M',
    selectedDropQty: 1,
    activePaymentMethod: 'razorpay'
  };

  // Toast Notification
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast-item';
    const icon = type === 'success' ? '✦' : type === 'error' ? '!' : 'ℹ';
    toast.innerHTML = `
      <span class="w-6 h-6 rounded-full bg-[#d4b072]/20 text-[#ecd19a] flex items-center justify-center text-xs font-bold shrink-0">${icon}</span>
      <span class="text-xs sm:text-sm font-medium leading-snug">${message}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 380);
    }, 3400);
  }
  global.showToast = showToast;

  // =========================================================================
  // 1. 4K RETINA PROCEDURAL BRAND INTRO PRELOADER
  // =========================================================================
  let preloaderTimer = null;

  function dismissPreloader() {
    const preloader = document.getElementById('aura-preloader');
    if (!preloader) return;
    if (preloaderTimer) {
      clearTimeout(preloaderTimer);
      preloaderTimer = null;
    }
    preloader.classList.add('preloader-done');
    document.body.classList.remove('overflow-hidden');
    if (global.AuraIntro) global.AuraIntro.stop();
    setTimeout(() => {
      if (preloader.classList.contains('preloader-done')) {
        preloader.style.display = 'none';
      }
    }, 760);
  }

  function initPreloader() {
    const preloader = document.getElementById('aura-preloader');
    if (!preloader) return;

    document.body.classList.add('overflow-hidden');
    if (global.AuraIntro) global.AuraIntro.start();

    preloaderTimer = setTimeout(dismissPreloader, 4350);

    const skipBtn = document.getElementById('preloader-skip-btn');
    if (skipBtn) skipBtn.addEventListener('click', dismissPreloader);
  }

  function replayPreloader() {
    const preloader = document.getElementById('aura-preloader');
    if (!preloader) return;
    if (preloaderTimer) clearTimeout(preloaderTimer);

    // Reset CSS keyframe animations cleanly on stage elements
    const stage = document.getElementById('intro-stage-content');
    if (stage) {
      const clone = stage.cloneNode(true);
      stage.parentNode.replaceChild(clone, stage);
      clone.querySelector('#preloader-skip-btn')?.addEventListener('click', dismissPreloader);
    }

    preloader.style.display = 'flex';
    void preloader.offsetWidth;
    preloader.classList.remove('preloader-done');
    document.body.classList.add('overflow-hidden');
    if (global.AuraIntro) global.AuraIntro.start();
    preloaderTimer = setTimeout(dismissPreloader, 4350);
  }

  // =========================================================================
  // 2. STORE SETTINGS & ANNOUNCEMENT SYNC
  // =========================================================================
  function syncStoreSettings() {
    const settings = AuraStore.getSettings();
    const banner = document.getElementById('announcement-banner-text');
    if (banner && settings.announcement) banner.textContent = settings.announcement;

    document.querySelectorAll('.wa-direct-link').forEach(el => {
      el.href = `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent('Hello AURA! I am exploring your website and would like to connect.')}`;
    });
  }

  // =========================================================================
  // 3. LIMITED DROPS (STRICTLY ONLY OWNER DROPS — NO EXTRAS)
  // =========================================================================
  function renderDrops() {
    const grid = document.getElementById('limited-drops-grid');
    if (!grid) return;

    const drops = AuraStore.getDrops().filter(d => d.active !== false);
    const countLabel = document.getElementById('drops-live-count');
    if (countLabel) countLabel.textContent = `${drops.length} Exclusive Drop${drops.length === 1 ? '' : 's'}`;

    if (drops.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full py-16 px-6 rounded-3xl bg-[#111319] border border-[#d4b072]/25 text-center">
          <div class="font-cinzel text-xl text-[#ecd19a] mb-2">Next Drop Dropping Soon</div>
          <p class="text-xs text-neutral-400 max-w-md mx-auto">Stay tuned for our upcoming numbered release or design your own piece in the Custom Studio.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = drops
      .map(drop => {
        const isWish = appState.wishlist.includes(drop.id);
        const soldOut = typeof drop.stock === 'number' && drop.stock <= 0;
        const discountPct =
          drop.originalPrice && drop.originalPrice > drop.price
            ? Math.round(((drop.originalPrice - drop.price) / drop.originalPrice) * 100)
            : 0;

        return `
          <article class="drop-card rounded-3xl bg-[#111319] border border-white/10 overflow-hidden flex flex-col justify-between group">
            <div class="relative aspect-[4/5] bg-[#07080b] overflow-hidden cursor-pointer" onclick="AuraApp.openDropModal('${drop.id}')">
              <img
                src="${drop.primaryImage}"
                alt="${drop.title}"
                class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
                loading="lazy"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-[#090a0d] via-transparent to-black/25 opacity-75"></div>

              <!-- Top Badges -->
              <div class="absolute top-4 left-4 right-4 flex items-start justify-between gap-2 z-10">
                <div class="flex flex-col gap-1.5">
                  ${drop.badge ? `<span class="px-3 py-1 rounded-full text-[10px] font-bold tracking-[0.18em] uppercase bg-[#090a0d]/85 backdrop-blur-md text-[#ecd19a] border border-[#d4b072]/45">${drop.badge}</span>` : ''}
                  ${discountPct > 0 ? `<span class="w-fit px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-600/90 text-white">${discountPct}% OFF</span>` : ''}
                </div>

                <button
                  type="button"
                  onclick="event.stopPropagation(); AuraApp.toggleWishlist('${drop.id}')"
                  class="w-9 h-9 rounded-full bg-[#090a0d]/75 backdrop-blur-md border border-white/15 flex items-center justify-center text-sm transition hover:scale-110 ${isWish ? 'text-rose-400 border-rose-400/50' : 'text-white/80 hover:text-white'}"
                  aria-label="Save to Wishlist"
                >
                  ${isWish ? '♥' : '♡'}
                </button>
              </div>

              <!-- Bottom Image Strip -->
              <div class="absolute bottom-4 left-4 right-4 flex items-center justify-between z-10">
                <span class="px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-[10px] font-semibold tracking-wider uppercase ${soldOut ? 'text-rose-400' : 'text-emerald-300'} border border-white/10">
                  ${soldOut ? 'Sold Out' : `● ${drop.stock ?? 15} Pieces Left`}
                </span>
                <span class="px-3 py-1 rounded-lg bg-white/10 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-wider opacity-0 group-hover:opacity-100 transition">
                  Quick View →
                </span>
              </div>
            </div>

            <div class="p-6 flex flex-col flex-1 justify-between space-y-4">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4b072] mb-1">${drop.fabric || 'Heavyweight Luxury Cotton'}</div>
                <h3 class="font-editorial text-2xl font-bold text-[#fbf8f3] leading-snug cursor-pointer hover:text-[#ecd19a] transition" onclick="AuraApp.openDropModal('${drop.id}')">
                  ${drop.title}
                </h3>
                ${drop.subtitle ? `<p class="text-xs text-neutral-400 mt-0.5">${drop.subtitle}</p>` : ''}
                <p class="text-xs text-neutral-400/90 mt-2.5 line-clamp-2 leading-relaxed">${drop.description || ''}</p>
              </div>

              <div class="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div class="flex items-baseline gap-2">
                    <span class="text-xl font-extrabold text-white">${AuraStore.formatINR(drop.price)}</span>
                    ${drop.originalPrice && drop.originalPrice > drop.price ? `<span class="text-xs text-neutral-500 line-through">${AuraStore.formatINR(drop.originalPrice)}</span>` : ''}
                  </div>
                  <div class="text-[10px] text-neutral-500">Sizes: ${(drop.sizes || ['S', 'M', 'L', 'XL']).join(' / ')}</div>
                </div>

                <button
                  type="button"
                  ${soldOut ? 'disabled' : ''}
                  onclick="AuraApp.openDropModal('${drop.id}')"
                  class="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition ${soldOut
            ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
            : 'btn-gold'
          }"
                >
                  ${soldOut ? 'Sold Out' : 'Select & Buy'}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function openDropModal(dropId) {
    const drop = AuraStore.getDrops().find(d => d.id === dropId);
    const modal = document.getElementById('drop-detail-modal');
    const body = document.getElementById('drop-detail-body');
    if (!drop || !modal || !body) return;

    const sizes = drop.sizes && drop.sizes.length ? drop.sizes : ['S', 'M', 'L', 'XL', 'XXL'];
    appState.selectedDropSize = sizes.includes('M') ? 'M' : sizes[0];
    appState.selectedDropQty = 1;
    const soldOut = typeof drop.stock === 'number' && drop.stock <= 0;

    body.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2">
        <div class="bg-[#07080b] p-6 flex items-center justify-center border-b md:border-b-0 md:border-r border-white/10">
          <img src="${drop.primaryImage}" alt="${drop.title}" class="max-h-[460px] w-auto rounded-2xl object-contain shadow-2xl" />
        </div>

        <div class="p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="px-3 py-1 rounded-full text-[10px] font-bold tracking-[0.18em] uppercase bg-[#d4b072]/15 text-[#ecd19a] border border-[#d4b072]/40">${drop.badge || 'LIMITED DROP'}</span>
              <span class="text-xs font-semibold ${soldOut ? 'text-rose-400' : 'text-emerald-400'}">
                ${soldOut ? 'Sold Out' : `${drop.stock ?? 15} left in drop`}
              </span>
            </div>

            <h3 class="font-editorial text-3xl font-bold text-white leading-tight">${drop.title}</h3>
            ${drop.subtitle ? `<div class="text-xs text-[#d4b072] font-semibold mt-1">${drop.subtitle}</div>` : ''}

            <div class="flex items-baseline gap-3 my-4">
              <span class="text-2xl font-extrabold text-white">${AuraStore.formatINR(drop.price)}</span>
              ${drop.originalPrice && drop.originalPrice > drop.price ? `<span class="text-sm text-neutral-500 line-through">${AuraStore.formatINR(drop.originalPrice)}</span>` : ''}
              <span class="text-[11px] text-neutral-400">Inclusive of all taxes</span>
            </div>

            <p class="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-4">${drop.description || ''}</p>

            <div class="grid grid-cols-2 gap-2.5 text-xs mb-5">
              <div class="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div class="text-[10px] text-neutral-400 uppercase">Fabric</div>
                <div class="font-semibold text-white mt-0.5">${drop.fabric || '240 GSM Cotton'}</div>
              </div>
              <div class="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div class="text-[10px] text-neutral-400 uppercase">Colorway</div>
                <div class="font-semibold text-white mt-0.5">${drop.color || 'Signature Black'}</div>
              </div>
            </div>

            <!-- Size Picker -->
            <div class="mb-4">
              <div class="text-[11px] font-bold uppercase tracking-wider text-neutral-300 mb-2">Select Size</div>
              <div class="flex flex-wrap gap-2">
                ${sizes
        .map(
          s => `
                    <button
                      type="button"
                      onclick="AuraApp.selectDropSize('${s}', this)"
                      class="drop-size-pill px-4 py-2 rounded-xl text-xs font-bold border transition ${s === appState.selectedDropSize
              ? 'bg-[#d4b072] text-[#090a0d] border-[#d4b072]'
              : 'bg-white/5 text-neutral-300 border-white/15 hover:border-white/40'
            }"
                    >${s}</button>
                  `
        )
        .join('')}
              </div>
            </div>

            <!-- Qty -->
            <div class="flex items-center gap-3">
              <span class="text-[11px] font-bold uppercase tracking-wider text-neutral-300">Quantity</span>
              <div class="flex items-center border border-white/15 rounded-xl bg-white/5 overflow-hidden">
                <button type="button" onclick="AuraApp.adjustDropQty(-1)" class="px-3 py-1.5 text-sm text-white hover:bg-white/10">−</button>
                <span id="drop-modal-qty" class="px-4 py-1.5 text-xs font-bold text-white">1</span>
                <button type="button" onclick="AuraApp.adjustDropQty(1)" class="px-3 py-1.5 text-sm text-white hover:bg-white/10">+</button>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
            <button
              type="button"
              ${soldOut ? 'disabled' : ''}
              onclick="AuraApp.addDropToCart('${drop.id}', false)"
              class="py-3.5 rounded-xl border border-[#d4b072]/50 text-[#ecd19a] hover:bg-[#d4b072]/10 text-xs font-bold uppercase tracking-wider transition"
            >
              Add to Bag
            </button>
            <button
              type="button"
              ${soldOut ? 'disabled' : ''}
              onclick="AuraApp.addDropToCart('${drop.id}', true)"
              class="py-3.5 rounded-xl btn-gold text-xs uppercase tracking-wider"
            >
              Buy Online Now
            </button>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  function closeDropModal() {
    const modal = document.getElementById('drop-detail-modal');
    if (modal) modal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  function selectDropSize(size, btn) {
    appState.selectedDropSize = size;
    document.querySelectorAll('.drop-size-pill').forEach(b => {
      b.className = 'drop-size-pill px-4 py-2 rounded-xl text-xs font-bold border transition bg-white/5 text-neutral-300 border-white/15 hover:border-white/40';
    });
    if (btn) {
      btn.className = 'drop-size-pill px-4 py-2 rounded-xl text-xs font-bold border transition bg-[#d4b072] text-[#090a0d] border-[#d4b072]';
    }
  }

  function adjustDropQty(delta) {
    appState.selectedDropQty = Math.max(1, Math.min(10, appState.selectedDropQty + delta));
    const el = document.getElementById('drop-modal-qty');
    if (el) el.textContent = appState.selectedDropQty;
  }

  // =========================================================================
  // 4. CART & WISHLIST MANAGEMENT
  // =========================================================================
  function persistCart() {
    AuraStore.saveCart(appState.cart);
    updateBadges();
    renderCartDrawer();
  }

  function updateBadges() {
    const totalQty = appState.cart.reduce((s, i) => s + (i.quantity || 1), 0);
    document.querySelectorAll('.cart-count-badge').forEach(el => {
      el.textContent = totalQty;
      el.classList.toggle('hidden', totalQty === 0);
    });
    const wishLen = appState.wishlist.length;
    document.querySelectorAll('.wishlist-count-badge').forEach(el => {
      el.textContent = wishLen;
      el.classList.toggle('hidden', wishLen === 0);
    });
  }

  function toggleWishlist(dropId) {
    const idx = appState.wishlist.indexOf(dropId);
    if (idx > -1) {
      appState.wishlist.splice(idx, 1);
      showToast('Removed from Wishlist', 'info');
    } else {
      appState.wishlist.push(dropId);
      showToast('Saved to your Wishlist');
    }
    AuraStore.saveWishlist(appState.wishlist);
    updateBadges();
    renderDrops();
  }

  function addDropToCart(dropId, openCheckoutImmediately = false) {
    const drop = AuraStore.getDrops().find(d => d.id === dropId);
    if (!drop) return;

    const size = appState.selectedDropSize || 'M';
    const qty = appState.selectedDropQty || 1;
    const cartItemId = `${drop.id}-${size}`;

    const existing = appState.cart.find(i => i.cartItemId === cartItemId);
    if (existing) {
      existing.quantity += qty;
    } else {
      appState.cart.push({
        cartItemId,
        id: drop.id,
        isCustom: false,
        name: drop.title,
        subtitle: drop.badge || 'Limited Drop',
        price: Number(drop.price),
        originalPrice: Number(drop.originalPrice || drop.price),
        image: drop.primaryImage,
        size,
        color: drop.color || 'Black',
        quantity: qty
      });
    }

    persistCart();
    closeDropModal();
    if (openCheckoutImmediately) {
      openCheckoutModal();
    } else {
      showToast(`Added "${drop.title}" (${size}) to Bag`);
      openCartDrawer();
    }
  }

  function addCustomItemToCart(customItem) {
    appState.cart.push(customItem);
    persistCart();
    showToast(`Added your ${customItem.name} design to Bag!`);
    openCartDrawer();
  }

  function updateCartQty(cartItemId, delta) {
    const item = appState.cart.find(i => i.cartItemId === cartItemId);
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) {
      appState.cart = appState.cart.filter(i => i.cartItemId !== cartItemId);
    }
    persistCart();
  }

  function removeCartItem(cartItemId) {
    appState.cart = appState.cart.filter(i => i.cartItemId !== cartItemId);
    persistCart();
    showToast('Removed item from bag', 'info');
  }

  function getCartTotals() {
    const settings = AuraStore.getSettings();
    const subtotal = appState.cart.reduce((s, i) => s + Number(i.price) * (i.quantity || 1), 0);
    let discount = 0;
    if (appState.appliedCoupon) {
      if (appState.appliedCoupon.type === 'percent') {
        discount = Math.round((subtotal * appState.appliedCoupon.value) / 100);
      } else {
        discount = Math.min(subtotal, appState.appliedCoupon.value);
      }
    }
    const freeLimit = Number(settings.freeShippingThreshold || 1999);
    const shipFee = Number(settings.shippingFee || 149);
    const shipping = subtotal === 0 || subtotal >= freeLimit ? 0 : shipFee;
    const total = Math.max(0, subtotal - discount + shipping);
    return { subtotal, discount, shipping, total, freeLimit };
  }

  function applyCouponCode() {
    const input = document.getElementById('cart-coupon-input');
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    if (code === 'AURA10') {
      appState.appliedCoupon = { code: 'AURA10', type: 'percent', value: 10 };
      showToast('AURA10 applied — 10% off!');
    } else if (code === 'WELCOME200') {
      appState.appliedCoupon = { code: 'WELCOME200', type: 'fixed', value: 200 };
      showToast('WELCOME200 applied — ₹200 off!');
    } else {
      showToast('Try AURA10 or WELCOME200', 'info');
      return;
    }
    renderCartDrawer();
  }

  function renderCartDrawer() {
    const list = document.getElementById('cart-items-list');
    const empty = document.getElementById('cart-empty');
    const footer = document.getElementById('cart-footer');
    if (!list || !empty || !footer) return;

    const { subtotal, discount, shipping, total, freeLimit } = getCartTotals();

    const shipText = document.getElementById('cart-shipping-progress-text');
    const shipBar = document.getElementById('cart-shipping-progress-bar');
    if (shipText && shipBar) {
      if (subtotal >= freeLimit) {
        shipText.textContent = '✦ You unlocked Complimentary Express Shipping!';
        shipBar.style.width = '100%';
      } else {
        const rem = freeLimit - subtotal;
        shipText.textContent = `Add ${AuraStore.formatINR(rem)} more for Free Pan-India Shipping`;
        shipBar.style.width = `${Math.min(100, Math.round((subtotal / freeLimit) * 100))}%`;
      }
    }

    if (appState.cart.length === 0) {
      list.innerHTML = '';
      empty.classList.remove('hidden');
      footer.classList.add('hidden');
      return;
    }

    empty.classList.add('hidden');
    footer.classList.remove('hidden');

    list.innerHTML = appState.cart
      .map(
        item => `
        <div class="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex gap-3.5">
          <img src="${item.image}" alt="${item.name}" class="w-16 h-20 rounded-xl object-cover bg-black shrink-0 border border-white/10" />
          <div class="flex-1 min-w-0 flex flex-col justify-between">
            <div>
              <div class="flex items-start justify-between gap-2">
                <h4 class="text-xs font-bold text-white truncate">${item.name}</h4>
                <button type="button" onclick="AuraApp.removeCartItem('${item.cartItemId}')" class="text-neutral-500 hover:text-rose-400 text-xs">✕</button>
              </div>
              <div class="text-[11px] text-[#d4b072] font-medium truncate">${item.subtitle || ''}</div>
              <div class="text-[11px] text-neutral-400 mt-0.5">Size: ${item.size} • ${item.color}</div>
            </div>
            <div class="flex items-center justify-between mt-2">
              <div class="flex items-center border border-white/15 rounded-lg bg-black/40">
                <button type="button" onclick="AuraApp.updateCartQty('${item.cartItemId}', -1)" class="px-2 py-0.5 text-xs text-white">−</button>
                <span class="px-2.5 text-xs font-bold text-white">${item.quantity}</span>
                <button type="button" onclick="AuraApp.updateCartQty('${item.cartItemId}', 1)" class="px-2 py-0.5 text-xs text-white">+</button>
              </div>
              <span class="text-xs font-bold text-[#ecd19a]">${AuraStore.formatINR(item.price * item.quantity)}</span>
            </div>
          </div>
        </div>
      `
      )
      .join('');

    document.getElementById('cart-subtotal-val').textContent = AuraStore.formatINR(subtotal);
    document.getElementById('cart-discount-val').textContent = discount > 0 ? `-${AuraStore.formatINR(discount)}` : '₹0';
    document.getElementById('cart-shipping-val').textContent = shipping === 0 ? 'FREE' : AuraStore.formatINR(shipping);
    document.getElementById('cart-total-val').textContent = AuraStore.formatINR(total);
  }

  function openCartDrawer() {
    renderCartDrawer();
    document.getElementById('cart-drawer-overlay')?.classList.remove('hidden');
    document.getElementById('cart-drawer')?.classList.remove('translate-x-full');
    document.body.classList.add('overflow-hidden');
  }

  function closeCartDrawer() {
    document.getElementById('cart-drawer-overlay')?.classList.add('hidden');
    document.getElementById('cart-drawer')?.classList.add('translate-x-full');
    document.body.classList.remove('overflow-hidden');
  }

  // =========================================================================
  // 5. REAL ONLINE PAYMENT CHECKOUT (RAZORPAY + DIRECT UPI QR + COD)
  // =========================================================================
  function openCheckoutModal() {
    if (appState.cart.length === 0) {
      showToast('Your shopping bag is empty', 'info');
      return;
    }
    closeCartDrawer();

    const modal = document.getElementById('checkout-modal');
    if (!modal) return;

    const user = AuraStore.getCurrentUser();
    const form = document.getElementById('checkout-shipping-form');
    if (form && user) {
      form['ship-name'].value = user.name || '';
      form['ship-email'].value = user.email || '';
      form['ship-phone'].value = user.phone || '';
      form['ship-address'].value = user.address || '';
      form['ship-city'].value = user.city || '';
      form['ship-pincode'].value = user.pincode || '';
    }

    const { subtotal, discount, shipping, total } = getCartTotals();
    document.getElementById('checkout-items-summary').innerHTML = appState.cart
      .map(
        i => `
        <div class="flex items-center justify-between text-xs py-1.5 border-b border-white/10">
          <div class="flex items-center gap-2.5 min-w-0">
            <img src="${i.image}" class="w-9 h-10 rounded-lg object-cover bg-black shrink-0" />
            <div class="truncate">
              <div class="font-semibold text-white truncate">${i.name}</div>
              <div class="text-[10px] text-neutral-400">Size ${i.size} × ${i.quantity}</div>
            </div>
          </div>
          <span class="font-bold text-[#ecd19a] shrink-0">${AuraStore.formatINR(i.price * i.quantity)}</span>
        </div>
      `
      )
      .join('');

    document.getElementById('checkout-subtotal').textContent = AuraStore.formatINR(subtotal);
    document.getElementById('checkout-discount').textContent = discount > 0 ? `-${AuraStore.formatINR(discount)}` : '₹0';
    document.getElementById('checkout-shipping').textContent = shipping === 0 ? 'FREE' : AuraStore.formatINR(shipping);
    document.getElementById('checkout-total').textContent = AuraStore.formatINR(total);

    selectPaymentMethod('razorpay');
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  function closeCheckoutModal() {
    document.getElementById('checkout-modal')?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  function selectPaymentMethod(method) {
    appState.activePaymentMethod = method;
    document.querySelectorAll('.pay-method-tab').forEach(btn => {
      const active = btn.dataset.method === method;
      btn.className = `pay-method-tab p-3 rounded-xl border text-left transition ${active
        ? 'bg-[#d4b072]/15 border-[#d4b072] text-white'
        : 'bg-white/5 border-white/10 text-neutral-400 hover:border-white/30'
        }`;
    });

    const panel = document.getElementById('payment-method-panel');
    if (!panel) return;
    const settings = AuraStore.getSettings();
    const { total } = getCartTotals();

    if (method === 'razorpay') {
      const hasLiveKey = Boolean(settings.razorpayKeyId && settings.razorpayKeyId.startsWith('rzp_'));
      panel.innerHTML = `
        <div class="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-white">Razorpay Secure Checkout</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${hasLiveKey ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'}">
              ${hasLiveKey ? '● LIVE GATEWAY READY' : 'TEST / SANDBOX READY'}
            </span>
          </div>
          <p class="text-[11px] text-neutral-400 leading-relaxed">
            Pay seamlessly via UPI (GPay, PhonePe, Paytm), Visa/Mastercard/RuPay Cards, NetBanking & Wallets.
          </p>
          ${!hasLiveKey
          ? `<div class="text-[10px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
                   Sandbox Test Checkout active — click Complete Order &amp; Pay Now to preview instant order confirmation &amp; tracking.
                 </div>`
          : `<div class="text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 p-2 rounded-xl">
                   Secured by Razorpay Checkout
                 </div>`
        }
        </div>
      `;
    } else if (method === 'upi') {
      const upiId = settings.upiId || '';
      const upiUri = upiId
        ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(settings.upiMerchantName || 'AURA WEAR')}&am=${total}&cu=INR&tn=${encodeURIComponent('AURA Order Payment')}`
        : '';
      const qrSrc = upiUri
        ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUri)}`
        : '';

      panel.innerHTML = upiId
        ? `
          <div class="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3 text-center">
            <div class="text-xs font-bold text-white">Scan & Pay ${AuraStore.formatINR(total)} via any UPI App</div>
            <img src="${qrSrc}" alt="UPI QR Code" class="w-40 h-40 mx-auto rounded-xl bg-white p-2 shadow-lg" />
            <div class="text-[11px] text-[#ecd19a] font-mono">UPI ID: ${upiId}</div>
            <a href="${upiUri}" class="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Open GPay / PhonePe / Paytm App</a>
            <div class="text-left pt-2">
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Enter 12-Digit UPI UTR / Transaction Ref *</label>
              <input type="text" id="upi-utr-input" placeholder="e.g. 432910857291" class="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#d4b072]" />
            </div>
          </div>
        `
        : `
          <div class="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 leading-relaxed">
            Direct UPI QR is currently unavailable. Please choose Razorpay or Cash on Delivery above.
          </div>
        `;
    } else {
      panel.innerHTML = `
        <div class="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-neutral-300 leading-relaxed">
          <div class="font-bold text-white mb-1">Cash / Pay on Delivery</div>
          Pay in cash or UPI at your doorstep upon receiving your AURA luxury box. Custom studio orders require confirmation on WhatsApp.
        </div>
      `;
    }
  }

  async function processCheckoutSubmit(e) {
    e.preventDefault();
    const form = document.getElementById('checkout-shipping-form');
    if (!form) return;

    const shippingInfo = {
      customerName: form['ship-name'].value.trim(),
      email: form['ship-email'].value.trim(),
      phone: form['ship-phone'].value.trim(),
      address: form['ship-address'].value.trim(),
      city: form['ship-city'].value.trim(),
      pincode: form['ship-pincode'].value.trim()
    };

    if (!shippingInfo.customerName || !shippingInfo.phone || !shippingInfo.address) {
      showToast('Please complete all required delivery details', 'error');
      return;
    }

    const { subtotal, discount, shipping, total } = getCartTotals();
    const settings = AuraStore.getSettings();
    const method = appState.activePaymentMethod;
    const couponCode = appState.appliedCoupon ? appState.appliedCoupon.code : '';

    const finalizeOrder = async (paymentMethodLabel, paymentStatus, paymentRef, razorpayOrderId = '', razorpaySignature = '') => {
      try {
        const user = AuraStore.getCurrentUser();
        const createdOrder = await AuraStore.createOrder({
          userId: user ? user.id : null,
          ...shippingInfo,
          items: JSON.parse(JSON.stringify(appState.cart)),
          couponCode,
          subtotal,
          discount,
          shipping,
          amount: total,
          paymentMethod: paymentMethodLabel,
          paymentStatus,
          paymentRef,
          razorpayOrderId,
          razorpaySignature
        });

        appState.cart = [];
        appState.appliedCoupon = null;
        persistCart();
        closeCheckoutModal();
        renderDrops();
        openOrderSuccessModal(createdOrder);
      } catch (err) {
        showToast(err.message || 'Could not place order. Please try again.', 'error');
      }
    };

    if (method === 'razorpay') {
      const rzpInit = await AuraStore.createRazorpayOrder(appState.cart, couponCode);
      const keyId = (rzpInit.keyId || settings.razorpayKeyId || '').trim();
      if (keyId && keyId.startsWith('rzp_') && typeof global.Razorpay === 'function') {
        const options = {
          key: keyId,
          amount: rzpInit.amountPaise || total * 100,
          currency: 'INR',
          name: 'AURA — WEAR YOUR ENERGY',
          description: `Order (${appState.cart.length} item${appState.cart.length > 1 ? 's' : ''})`,
          image: 'assets/images/brand/aura-logo-silk.jpg',
          prefill: {
            name: shippingInfo.customerName,
            email: shippingInfo.email,
            contact: shippingInfo.phone
          },
          theme: { color: '#D4B072' },
          handler: function (response) {
            finalizeOrder(
              'Razorpay Online',
              'Paid',
              response.razorpay_payment_id,
              response.razorpay_order_id || '',
              response.razorpay_signature || ''
            );
          },
          modal: {
            ondismiss: function () {
              showToast('Payment window closed', 'info');
            }
          }
        };
        if (rzpInit.razorpayOrderId) options.order_id = rzpInit.razorpayOrderId;
        const rzp = new global.Razorpay(options);
        rzp.on('payment.failed', function (resp) {
          showToast(resp.error?.description || 'Payment failed, please try again', 'error');
        });
        rzp.open();
        return;
      }

      // Gateway Sandbox Verification Preview when Key ID isn't configured yet
      await finalizeOrder('Razorpay Sandbox Preview', 'Paid (Test Mode)', 'RZP-TEST-' + Date.now().toString().slice(-6));
      return;
    }

    if (method === 'upi') {
      if (!settings.upiId) {
        showToast('Please select Razorpay or Cash on Delivery', 'info');
        return;
      }
      const utr = document.getElementById('upi-utr-input')?.value.trim();
      if (!utr || utr.length < 6) {
        showToast('Please enter your UPI UTR / Transaction Reference', 'error');
        return;
      }
      await finalizeOrder('Direct UPI', 'Paid (UTR Submitted)', utr);
      return;
    }

    // COD
    await finalizeOrder('Cash on Delivery', 'COD Pending', 'COD-' + Date.now().toString().slice(-6));
  }

  function openOrderSuccessModal(order) {
    const modal = document.getElementById('order-success-modal');
    const body = document.getElementById('order-success-body');
    if (!modal || !body) return;

    body.innerHTML = `
      <div class="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center text-2xl mx-auto mb-4">✓</div>
      <div class="text-[10px] font-bold uppercase tracking-[0.25em] text-[#d4b072]">AURA ATELIER CONFIRMATION</div>
      <h3 class="font-editorial text-3xl font-bold text-white mt-1 mb-2">Order Confirmed!</h3>
      <p class="text-xs text-neutral-400 mb-6">Thank you, <strong class="text-white">${order.customerName}</strong>. Your order is now live in our crafting queue and tracked in real time.</p>

      <div class="p-4 rounded-2xl bg-white/5 border border-white/10 text-left space-y-2 text-xs mb-6">
        <div class="flex justify-between"><span class="text-neutral-400">Order ID</span><span class="font-mono font-bold text-[#ecd19a]">${order.id}</span></div>
        <div class="flex justify-between"><span class="text-neutral-400">Payment</span><span class="text-emerald-300 font-semibold">${order.paymentMethod} (${order.paymentRef})</span></div>
        <div class="flex justify-between"><span class="text-neutral-400">Amount Paid</span><span class="font-bold text-white">${AuraStore.formatINR(order.amount)}</span></div>
        <div class="flex justify-between"><span class="text-neutral-400">Current Stage</span><span class="font-bold text-[#d4b072]">${order.status}</span></div>
      </div>

      <div class="flex flex-col sm:flex-row gap-3">
        <button type="button" onclick="AuraApp.closeOrderSuccessModal(); AuraApp.openTrackOrderModal('${order.id}')" class="flex-1 py-3.5 rounded-xl btn-gold text-xs uppercase tracking-wider">
          Track Live Order
        </button>
        <button type="button" onclick="AuraApp.closeOrderSuccessModal()" class="flex-1 py-3.5 rounded-xl border border-white/15 text-white text-xs font-bold uppercase tracking-wider hover:bg-white/10">
          Continue Shopping
        </button>
      </div>
    `;
    modal.classList.remove('hidden');
  }

  function closeOrderSuccessModal() {
    document.getElementById('order-success-modal')?.classList.add('hidden');
  }

  // =========================================================================
  // 6. CUSTOMER AUTH, PROFILE & LIVE ORDER TRACKING
  // =========================================================================
  function updateAuthUI() {
    const user = AuraStore.getCurrentUser();
    const guestBtns = document.getElementById('header-guest-actions');
    const userBtns = document.getElementById('header-user-actions');
    const userNameEl = document.getElementById('header-user-name');

    if (user) {
      guestBtns?.classList.add('hidden');
      userBtns?.classList.remove('hidden');
      if (userNameEl) userNameEl.textContent = user.name.split(' ')[0];
    } else {
      guestBtns?.classList.remove('hidden');
      userBtns?.classList.add('hidden');
    }
  }

  function openAuthModal(defaultTab = 'login') {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    switchAuthTab(defaultTab);
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  function closeAuthModal() {
    document.getElementById('auth-modal')?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  function switchAuthTab(tab) {
    const loginForm = document.getElementById('customer-login-form');
    const regForm = document.getElementById('customer-register-form');
    const loginBtn = document.getElementById('auth-tab-login');
    const regBtn = document.getElementById('auth-tab-register');

    if (tab === 'register') {
      loginForm?.classList.add('hidden');
      regForm?.classList.remove('hidden');
      loginBtn?.classList.remove('bg-[#d4b072]', 'text-[#090a0d]');
      loginBtn?.classList.add('text-neutral-400');
      regBtn?.classList.add('bg-[#d4b072]', 'text-[#090a0d]');
      regBtn?.classList.remove('text-neutral-400');
    } else {
      regForm?.classList.add('hidden');
      loginForm?.classList.remove('hidden');
      regBtn?.classList.remove('bg-[#d4b072]', 'text-[#090a0d]');
      regBtn?.classList.add('text-neutral-400');
      loginBtn?.classList.add('bg-[#d4b072]', 'text-[#090a0d]');
      loginBtn?.classList.remove('text-neutral-400');
    }
  }

  async function handleCustomerLogin(e) {
    e.preventDefault();
    const f = e.target;
    const res = await AuraStore.loginUser({
      identifier: f.identifier.value,
      password: f.password.value
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    closeAuthModal();
    updateAuthUI();
    showToast(`Welcome back, ${res.user.name}!`);
  }

  async function handleCustomerRegister(e) {
    e.preventDefault();
    const f = e.target;
    const res = await AuraStore.registerUser({
      name: f.name.value,
      email: f.email.value,
      phone: f.phone.value,
      password: f.password.value
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    closeAuthModal();
    updateAuthUI();
    showToast(`Account created! Welcome to AURA, ${res.user.name}.`);
  }

  function logoutCustomer() {
    AuraStore.logoutUser();
    closeAccountModal();
    updateAuthUI();
    showToast('Signed out', 'info');
  }

  function openAccountModal(defaultTab = 'orders') {
    const user = AuraStore.getCurrentUser();
    if (!user) {
      openAuthModal('login');
      return;
    }
    const modal = document.getElementById('account-modal');
    if (!modal) return;
    switchAccountTab(defaultTab);
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  function closeAccountModal() {
    document.getElementById('account-modal')?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  function switchAccountTab(tab) {
    document.querySelectorAll('.account-tab-btn').forEach(b => {
      const active = b.dataset.tab === tab;
      b.className = `account-tab-btn px-4 py-2 rounded-xl text-xs font-bold transition ${active ? 'bg-[#d4b072] text-[#090a0d]' : 'bg-white/5 text-neutral-300 hover:bg-white/10'
        }`;
    });
    renderAccountTabContent(tab);
  }

  async function renderAccountTabContent(tab) {
    const body = document.getElementById('account-tab-body');
    if (!body) return;

    let user = AuraStore.getCurrentUser();
    let orders = [];
    if (tab === 'orders' || tab === 'profile' || tab === 'designs') {
      body.innerHTML = `<div class="text-center py-10 text-xs text-neutral-400">Loading your account...</div>`;
      const acc = await AuraStore.fetchMyAccount();
      if (!acc.ok) {
        closeAccountModal();
        updateAuthUI();
        openAuthModal('login');
        return;
      }
      user = acc.user;
      orders = acc.orders || [];
    }
    if (!user) return;

    if (tab === 'orders') {
      if (orders.length === 0) {
        body.innerHTML = `
          <div class="text-center py-12">
            <div class="text-3xl mb-2">📦</div>
            <div class="text-sm font-bold text-white">No orders placed yet</div>
            <p class="text-xs text-neutral-400 mt-1 mb-4">Explore Limited Drops or craft your own design in the Studio.</p>
            <button type="button" onclick="AuraApp.closeAccountModal()" class="px-5 py-2.5 rounded-xl btn-gold text-xs uppercase">Explore Drops</button>
          </div>
        `;
        return;
      }

      body.innerHTML = `<div class="space-y-4">${orders
        .map(ord => renderOrderTrackingCard(ord))
        .join('')}</div>`;
    } else if (tab === 'profile') {
      body.innerHTML = `
        <form id="account-profile-form" onsubmit="AuraApp.saveProfileForm(event)" class="space-y-4 max-w-xl">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Full Name</label>
              <input type="text" name="name" value="${user.name || ''}" class="w-full p-3 rounded-xl bg-white/5 border border-white/15 text-xs text-white" required />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Phone</label>
              <input type="tel" name="phone" value="${user.phone || ''}" class="w-full p-3 rounded-xl bg-white/5 border border-white/15 text-xs text-white" required />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Email</label>
              <input type="email" name="email" value="${user.email || ''}" class="w-full p-3 rounded-xl bg-white/5 border border-white/15 text-xs text-white" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Preferred Fit Size</label>
              <select name="preferredSize" class="w-full p-3 rounded-xl bg-[#111319] border border-white/15 text-xs text-white">
                ${['XS', 'S', 'M', 'L', 'XL', 'XXL'].map(s => `<option value="${s}" ${user.preferredSize === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Saved Shipping Address</label>
            <input type="text" name="address" value="${user.address || ''}" placeholder="Flat / Street / Landmark" class="w-full p-3 rounded-xl bg-white/5 border border-white/15 text-xs text-white" />
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">City</label>
              <input type="text" name="city" value="${user.city || ''}" class="w-full p-3 rounded-xl bg-white/5 border border-white/15 text-xs text-white" />
            </div>
            <div>
              <label class="block text-[10px] font-bold uppercase text-neutral-400 mb-1">Pincode</label>
              <input type="text" name="pincode" value="${user.pincode || ''}" class="w-full p-3 rounded-xl bg-white/5 border border-white/15 text-xs text-white" />
            </div>
          </div>
          <div class="flex items-center justify-between pt-2">
            <button type="submit" class="px-6 py-3 rounded-xl btn-gold text-xs uppercase tracking-wider">Save Profile</button>
            <button type="button" onclick="AuraApp.logoutCustomer()" class="px-4 py-2.5 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/30 text-xs font-bold">Sign Out</button>
          </div>
        </form>
      `;
    } else if (tab === 'designs') {
      const saved = user.savedDesigns || [];
      if (saved.length === 0) {
        body.innerHTML = `
          <div class="text-center py-12">
            <div class="text-3xl mb-2">🎨</div>
            <div class="text-sm font-bold text-white">No saved custom designs yet</div>
            <p class="text-xs text-neutral-400 mt-1">Create a garment in the Custom Studio and click "Save to Profile".</p>
          </div>
        `;
        return;
      }
      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${saved
          .map(
            (d, idx) => `
              <div class="p-4 rounded-2xl bg-white/5 border border-white/10 flex gap-3.5 items-center">
                <img src="${d.preview}" class="w-20 h-22 rounded-xl object-cover bg-black shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="text-xs font-bold text-white truncate">${d.title}</div>
                  <div class="text-[11px] text-[#ecd19a] mt-0.5">${AuraStore.formatINR(d.price)} • Size ${d.size}</div>
                  <div class="text-[10px] text-neutral-400 mt-0.5">Saved ${d.savedAt || ''}</div>
                  <button type="button" onclick='AuraApp.reloadSavedDesign(${idx})' class="mt-2.5 px-3 py-1.5 rounded-lg bg-[#d4b072] text-[#090a0d] text-[10px] font-bold uppercase">
                    Open in Studio
                  </button>
                </div>
              </div>
            `
          )
          .join('')}
        </div>
      `;
    } else if (tab === 'wishlist') {
      const drops = AuraStore.getDrops().filter(d => appState.wishlist.includes(d.id));
      if (drops.length === 0) {
        body.innerHTML = `<div class="text-center py-12 text-xs text-neutral-400">Your wishlist is empty. Tap ♡ on any Limited Drop to save it.</div>`;
        return;
      }
      body.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${drops
          .map(
            d => `
              <div class="p-4 rounded-2xl bg-white/5 border border-white/10 flex gap-3.5 items-center">
                <img src="${d.primaryImage}" class="w-16 h-20 rounded-xl object-cover bg-black shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="text-xs font-bold text-white truncate">${d.title}</div>
                  <div class="text-xs text-[#ecd19a] font-bold mt-1">${AuraStore.formatINR(d.price)}</div>
                  <div class="flex gap-2 mt-2">
                    <button type="button" onclick="AuraApp.closeAccountModal(); AuraApp.openDropModal('${d.id}')" class="px-3 py-1.5 rounded-lg btn-gold text-[10px] uppercase">Select Size</button>
                    <button type="button" onclick="AuraApp.toggleWishlist('${d.id}'); AuraApp.switchAccountTab('wishlist')" class="px-2.5 py-1.5 rounded-lg bg-white/10 text-neutral-300 text-[10px]">Remove</button>
                  </div>
                </div>
              </div>
            `
          )
          .join('')}
        </div>
      `;
    }
  }

  async function saveProfileForm(e) {
    e.preventDefault();
    const user = AuraStore.getCurrentUser();
    if (!user) return;
    const f = e.target;
    await AuraStore.updateUserProfile(user.id, {
      name: f.name.value.trim(),
      phone: f.phone.value.trim(),
      email: f.email.value.trim(),
      preferredSize: f.preferredSize.value,
      address: f.address.value.trim(),
      city: f.city.value.trim(),
      pincode: f.pincode.value.trim()
    });
    updateAuthUI();
    showToast('Profile saved to database!');
  }

  function reloadSavedDesign(index) {
    const user = AuraStore.getCurrentUser();
    if (!user || !user.savedDesigns || !user.savedDesigns[index]) return;
    closeAccountModal();
    AuraStudio.loadSavedDesign(user.savedDesigns[index]);
  }

  function renderOrderTrackingCard(ord) {
    const stages = AuraStore.ORDER_STAGES;
    const currentIdx = Math.max(0, stages.indexOf(ord.status));
    const itemsList = Array.isArray(ord.items)
      ? ord.items.map(i => `${i.name} (${i.size}) ×${i.quantity}`).join(', ')
      : ord.items;

    return `
      <div class="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div>
            <span class="font-mono text-xs font-bold text-[#ecd19a]">${ord.id}</span>
            <span class="text-[11px] text-neutral-400 ml-2">Placed ${ord.date}</span>
          </div>
          <span class="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#d4b072]/15 text-[#ecd19a] border border-[#d4b072]/40">
            ${ord.status}
          </span>
        </div>

        <!-- 6-Step Progress Bar -->
        <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
          ${stages
        .map((st, idx) => {
          const done = idx <= currentIdx;
          return `
                <div class="text-center">
                  <div class="h-1.5 rounded-full mb-1.5 ${done ? 'bg-gradient-to-r from-[#d4b072] to-[#ecd19a]' : 'bg-white/10'}"></div>
                  <div class="text-[9px] font-semibold leading-tight ${done ? 'text-[#ecd19a]' : 'text-neutral-500'}">${st}</div>
                </div>
              `;
        })
        .join('')}
        </div>

        <div class="text-xs text-neutral-300">
          <div><strong class="text-white">Items:</strong> ${itemsList}</div>
          <div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-neutral-400">
            <span>Total: <strong class="text-white">${AuraStore.formatINR(ord.amount)}</strong></span>
            <span>Payment: ${ord.paymentMethod} (${ord.paymentRef || 'Verified'})</span>
            ${ord.trackingId ? `<span>AWB / Tracking: <strong class="text-emerald-300 font-mono">${ord.trackingId}</strong> (${ord.courier || 'Express'})</span>` : ''}
          </div>
          ${ord.adminNote ? `<div class="mt-2 p-2.5 rounded-xl bg-black/40 text-[11px] text-neutral-300 border border-white/5">Atelier Update: ${ord.adminNote}</div>` : ''}
        </div>
      </div>
    `;
  }

  // Public Order Tracker Modal
  function openTrackOrderModal(prefillOrderId = '') {
    const modal = document.getElementById('track-order-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');

    const input = document.getElementById('public-track-order-id');
    if (input && prefillOrderId) {
      input.value = prefillOrderId;
      searchPublicOrder();
    }
  }

  function closeTrackOrderModal() {
    document.getElementById('track-order-modal')?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  async function searchPublicOrder(e) {
    if (e) e.preventDefault();
    const idVal = (document.getElementById('public-track-order-id')?.value || '').trim().toUpperCase();
    const resBox = document.getElementById('public-track-result');
    if (!resBox) return;

    resBox.innerHTML = `<div class="text-xs text-neutral-400">Checking live dispatch database...</div>`;
    const order = await AuraStore.trackOrderById(idVal);
    if (!order) {
      resBox.innerHTML = `<div class="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">No order found with ID <strong>${idVal}</strong>. Please check your confirmation receipt or sign in to view all your orders.</div>`;
      return;
    }
    resBox.innerHTML = renderOrderTrackingCard(order);
  }

  function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu');
    const overlay = document.getElementById('mobile-menu-overlay');
    if (!menu || !overlay) return;
    const isClosed = menu.classList.contains('-translate-x-full');
    if (isClosed) {
      menu.classList.remove('-translate-x-full');
      overlay.classList.remove('hidden');
      document.body.classList.add('overflow-hidden');
    } else {
      menu.classList.add('-translate-x-full');
      overlay.classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
    }
  }

  // =========================================================================
  // INITIALIZE
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    initPreloader();
    syncStoreSettings();
    renderDrops();
    updateBadges();
    updateAuthUI();
    if (global.AuraStudio) global.AuraStudio.init();

    document.getElementById('checkout-shipping-form')?.addEventListener('submit', processCheckoutSubmit);
    document.getElementById('customer-login-form')?.addEventListener('submit', handleCustomerLogin);
    document.getElementById('customer-register-form')?.addEventListener('submit', handleCustomerRegister);
    document.getElementById('public-track-form')?.addEventListener('submit', searchPublicOrder);

    // Load live catalog, studio pricing & settings from Node + SQLite Backend (if running)
    AuraStore.bootstrapFromBackend().then(ok => {
      if (ok) {
        syncStoreSettings();
        renderDrops();
        if (global.AuraStudio) global.AuraStudio.refreshPricing();
      } else {
        AuraStore.pullCloudSync(() => {
          syncStoreSettings();
          renderDrops();
          if (global.AuraStudio) global.AuraStudio.refreshPricing();
        });
      }
    });
  });

  global.AuraApp = {
    replayPreloader,
    openDropModal,
    closeDropModal,
    selectDropSize,
    adjustDropQty,
    toggleWishlist,
    addDropToCart,
    addCustomItemToCart,
    updateCartQty,
    removeCartItem,
    applyCouponCode,
    openCartDrawer,
    closeCartDrawer,
    openCheckoutModal,
    closeCheckoutModal,
    selectPaymentMethod,
    openOrderSuccessModal,
    closeOrderSuccessModal,
    openAuthModal,
    closeAuthModal,
    switchAuthTab,
    openAccountModal,
    closeAccountModal,
    switchAccountTab,
    saveProfileForm,
    reloadSavedDesign,
    logoutCustomer,
    openTrackOrderModal,
    closeTrackOrderModal,
    toggleMobileMenu
  };
})(window);
