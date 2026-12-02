/**
 * AURA — WEAR YOUR ENERGY
 * Interactive Visual Custom Design Studio Engine
 * Supports unlimited independent multi-line text layers + draggable artwork.
 */

(function (global) {
  'use strict';

  function createTextLayer(overrides = {}) {
    return Object.assign(
      {
        id: 'TXT-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        text: '',
        color: '#D4B072',
        size: 18,
        font: 'Cinzel, serif',
        x: 50,
        y: 78,
        rotate: 0
      },
      overrides
    );
  }

  const studioState = {
    categoryId: 'oversized-tee',
    colorName: 'Obsidian Black',
    colorHex: '#141518',
    view: 'front', // 'front' | 'back'
    size: 'M',
    fabric: '240 GSM French Terry Cotton',
    notes: '',
    layers: {
      front: {
        image: null,
        x: 50,
        y: 38,
        scale: 72,
        rotate: 0,
        opacity: 100,
        selectedTextIdx: 0,
        texts: [createTextLayer({ y: 76 })]
      },
      back: {
        image: null,
        x: 50,
        y: 38,
        scale: 78,
        rotate: 0,
        opacity: 100,
        selectedTextIdx: 0,
        texts: [createTextLayer({ y: 78, size: 20 })]
      }
    }
  };

  let dragTarget = null; // { type: 'art' } | { type: 'text', idx: number } | null
  let dragStart = { clientX: 0, clientY: 0, startX: 50, startY: 50 };
  let lastGarmentKey = '';
  let lastArtSrc = null;

  function ensureTextsArray(layer) {
    if (!Array.isArray(layer.texts) || layer.texts.length === 0) {
      layer.texts = [
        createTextLayer({
          text: layer.text || '',
          color: layer.textColor || '#D4B072',
          size: layer.textSize || 18,
          font: layer.textFont || 'Cinzel, serif',
          x: layer.textX ?? 50,
          y: layer.textY ?? 78,
          rotate: layer.textRotate || 0
        })
      ];
    }
    if (typeof layer.selectedTextIdx !== 'number' || layer.selectedTextIdx >= layer.texts.length || layer.selectedTextIdx < 0) {
      layer.selectedTextIdx = 0;
    }
    return layer.texts;
  }

  function getActiveTextObj(layer = studioState.layers[studioState.view]) {
    const list = ensureTextsArray(layer);
    return list[layer.selectedTextIdx] || list[0];
  }

  function sideHasContent(layer) {
    const texts = ensureTextsArray(layer);
    return Boolean(layer.image) || texts.some(t => Boolean(t.text && t.text.trim()));
  }

  function summarizeTexts(layer) {
    const texts = ensureTextsArray(layer)
      .map(t => (t.text || '').trim())
      .filter(Boolean);
    return texts.join(' / ');
  }

  function getSelectedCategory() {
    const cats = AuraStore.getCustomCategories();
    return cats.find(c => c.id === studioState.categoryId) || cats[0];
  }

  function calculateCustomPrice() {
    const cat = getSelectedCategory();
    const hasBack = sideHasContent(studioState.layers.back);
    return cat.basePrice + (hasBack ? cat.backPrintExtra : 0);
  }

  function isColorDark(hex) {
    const clean = (hex || '#141518').replace('#', '');
    if (clean.length !== 6) return true;
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.55;
  }

  function buildGarmentSVG(categoryId, hex, view) {
    const isDark = isColorDark(hex);
    const strokeCol = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(18,19,22,0.18)';
    const shadeCol = isDark ? 'rgba(0,0,0,0.38)' : 'rgba(0,0,0,0.09)';
    const highlightCol = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.55)';
    const labelTextCol = isDark ? '#ECD19A' : '#141518';

    let bodyPath = '';
    let details = '';

    if (categoryId === 'hoodie') {
      bodyPath = `
        M 145 78 Q 200 62 255 78
        L 332 104 L 372 250 L 326 264 L 298 164
        L 298 378 Q 200 386 102 378
        L 102 164 L 74 264 L 28 250 L 68 104 Z
      `;
      if (view === 'front') {
        details = `
          <path d="M 145 78 Q 200 128 255 78 Q 232 34 200 32 Q 168 34 145 78 Z" fill="${hex}" stroke="${strokeCol}" stroke-width="2"/>
          <path d="M 155 82 Q 200 118 245 82" fill="none" stroke="${shadeCol}" stroke-width="4"/>
          <line x1="184" y1="108" x2="184" y2="155" stroke="${strokeCol}" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="216" y1="108" x2="216" y2="155" stroke="${strokeCol}" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M 134 295 L 266 295 L 280 352 L 120 352 Z" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1.5"/>
          <rect x="102" y="364" width="196" height="15" rx="3" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1"/>
        `;
      } else {
        details = `
          <path d="M 142 78 Q 200 50 258 78 Q 246 135 200 142 Q 154 135 142 78 Z" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1.8"/>
          <rect x="102" y="364" width="196" height="15" rx="3" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1"/>
        `;
      }
    } else if (categoryId === 'sweatshirt') {
      bodyPath = `
        M 150 74 Q 200 94 250 74
        L 330 98 L 372 252 L 326 266 L 298 162
        L 298 378 Q 200 386 102 378
        L 102 162 L 74 266 L 28 252 L 70 98 Z
      `;
      details = `
        <path d="M 150 74 Q 200 ${view === 'front' ? 108 : 84} 250 74" fill="none" stroke="${strokeCol}" stroke-width="7"/>
        ${view === 'front' ? `<path d="M 186 98 L 200 116 L 214 98 Z" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1"/>` : ''}
        <rect x="102" y="364" width="196" height="15" rx="3" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1"/>
      `;
    } else if (categoryId === 'full-sleeve-tee') {
      bodyPath = `
        M 152 72 Q 200 92 248 72
        L 322 94 L 370 255 L 332 268 L 294 156
        L 294 378 Q 200 385 106 378
        L 106 156 L 68 268 L 30 255 L 78 94 Z
      `;
      details = `<path d="M 152 72 Q 200 ${view === 'front' ? 108 : 82} 248 72" fill="none" stroke="${strokeCol}" stroke-width="6"/>`;
    } else if (categoryId === 'polo-tee') {
      bodyPath = `
        M 154 70 Q 200 84 246 70
        L 326 94 L 356 178 L 298 196 L 292 152
        L 292 378 Q 200 385 108 378
        L 108 152 L 102 196 L 44 178 L 74 94 Z
      `;
      if (view === 'front') {
        details = `
          <path d="M 152 70 L 182 106 L 200 90 L 218 106 L 248 70 Q 200 58 152 70 Z" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1.8"/>
          <rect x="193" y="90" width="14" height="58" rx="2" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1.2"/>
          <circle cx="200" cy="110" r="3" fill="${labelTextCol}"/>
          <circle cx="200" cy="130" r="3" fill="${labelTextCol}"/>
        `;
      } else {
        details = `<path d="M 152 70 Q 200 54 248 70 L 246 84 Q 200 72 154 84 Z" fill="${shadeCol}" stroke="${strokeCol}" stroke-width="1.5"/>`;
      }
    } else if (categoryId === 'crop-tank') {
      bodyPath = `
        M 148 74 L 166 74 Q 200 108 234 74 L 252 74
        Q 264 136 286 158 L 284 326 Q 200 334 116 326 L 114 158
        Q 136 136 148 74 Z
      `;
      details = `<path d="M 166 74 Q 200 ${view === 'front' ? 114 : 92} 234 74" fill="none" stroke="${strokeCol}" stroke-width="5"/>`;
    } else if (categoryId === 'classic-tee') {
      bodyPath = `
        M 155 72 Q 200 92 245 72
        L 318 94 L 348 174 L 296 190 L 288 150
        L 288 378 Q 200 385 112 378
        L 112 150 L 104 190 L 52 174 L 82 94 Z
      `;
      details = `<path d="M 155 72 Q 200 ${view === 'front' ? 108 : 82} 245 72" fill="none" stroke="${strokeCol}" stroke-width="5.5"/>`;
    } else {
      bodyPath = `
        M 152 72 Q 200 92 248 72
        L 338 98 L 368 192 L 304 212 L 298 158
        L 298 380 Q 200 388 102 380
        L 102 158 L 96 212 L 32 192 L 62 98 Z
      `;
      details = `<path d="M 152 72 Q 200 ${view === 'front' ? 110 : 82} 248 72" fill="none" stroke="${strokeCol}" stroke-width="6.5"/>`;
    }

    const neckTag =
      view === 'front' && categoryId !== 'hoodie'
        ? `<text x="200" y="96" text-anchor="middle" font-family="Cinzel, serif" font-size="8" font-weight="700" letter-spacing="3" fill="${labelTextCol}" opacity="0.65">AURA</text>`
        : '';

    const acidTexture =
      categoryId === 'acid-wash-tee'
        ? `<path d="${bodyPath}" fill="url(#acidWashPattern)" opacity="0.28"/>`
        : '';

    return `
      <svg id="studio-garment-svg" viewBox="0 0 400 420" class="w-full h-full drop-shadow-[0_24px_38px_rgba(0,0,0,0.28)] select-none">
        <defs>
          <linearGradient id="fabricDrape" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${highlightCol}"/>
            <stop offset="45%" stop-color="rgba(255,255,255,0)"/>
            <stop offset="100%" stop-color="${shadeCol}"/>
          </linearGradient>
          <radialGradient id="acidWashPattern" cx="45%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/>
            <stop offset="50%" stop-color="#888888" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0.65"/>
          </radialGradient>
        </defs>
        <path d="${bodyPath}" fill="${hex}" stroke="${strokeCol}" stroke-width="2" stroke-linejoin="round"/>
        <path d="${bodyPath}" fill="url(#fabricDrape)"/>
        ${acidTexture}
        ${details}
        ${neckTag}
      </svg>
    `;
  }

  function renderTextLayersOnGarment(layer) {
    const container = document.getElementById('studio-texts-container');
    if (!container) return;

    const texts = ensureTextsArray(layer);
    container.innerHTML = '';

    texts.forEach((tObj, idx) => {
      if (!tObj.text || !tObj.text.trim()) return;
      const el = document.createElement('div');
      const isSelected = idx === layer.selectedTextIdx;
      el.className = `studio-text-node absolute pointer-events-auto cursor-grab active:cursor-grabbing px-1.5 py-0.5 rounded border whitespace-pre-line font-bold text-center select-none leading-tight ${
        isSelected ? 'border-dashed border-[#d4b072]' : 'border-transparent hover:border-dashed hover:border-[#d4b072]/60'
      }`;
      el.dataset.textIdx = String(idx);
      el.textContent = tObj.text;
      el.style.color = tObj.color;
      el.style.fontSize = `${tObj.size}px`;
      el.style.fontFamily = tObj.font;
      el.style.left = `${tObj.x}%`;
      el.style.top = `${tObj.y}%`;
      el.style.transform = `translate(-50%, -50%) rotate(${tObj.rotate || 0}deg)`;

      el.addEventListener('pointerdown', e => {
        e.stopPropagation();
        e.preventDefault();
        layer.selectedTextIdx = idx;
        dragTarget = { type: 'text', idx };
        const printZone = document.getElementById('studio-print-zone');
        if (printZone) printZone.setPointerCapture(e.pointerId);
        dragStart = {
          clientX: e.clientX,
          clientY: e.clientY,
          startX: tObj.x,
          startY: tObj.y
        };
        renderTextLayerTabs(layer);
        syncControlInputs();
      });

      container.appendChild(el);
    });
  }

  function renderTextLayerTabs(layer) {
    const tabsEl = document.getElementById('studio-text-layers-tabs');
    if (!tabsEl) return;
    const texts = ensureTextsArray(layer);

    tabsEl.innerHTML = texts
      .map((tObj, idx) => {
        const active = idx === layer.selectedTextIdx;
        const labelPreview = (tObj.text || '').trim().split('\n')[0].slice(0, 12);
        return `
          <div class="inline-flex items-center rounded-lg border text-[11px] overflow-hidden ${
            active ? 'bg-[#d4b072]/20 border-[#d4b072] text-[#ecd19a]' : 'bg-white/5 border-white/10 text-neutral-300'
          }">
            <button type="button" onclick="AuraStudio.selectTextLayer(${idx})" class="px-2.5 py-1 font-bold">
              Text ${idx + 1}${labelPreview ? `: ${labelPreview}` : ''}
            </button>
            ${
              texts.length > 1
                ? `<button type="button" onclick="AuraStudio.removeTextLayer(${idx})" class="px-1.5 py-1 text-neutral-400 hover:text-rose-400 border-l border-white/10" title="Remove Text ${idx + 1}">✕</button>`
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  function renderStudio() {
    const stage = document.getElementById('studio-garment-canvas');
    if (!stage) return;

    const cat = getSelectedCategory();
    const layer = studioState.layers[studioState.view];
    ensureTextsArray(layer);

    const garmentKey = `${studioState.categoryId}|${studioState.colorHex}|${studioState.view}`;
    const garmentContainer = document.getElementById('studio-svg-layer');
    if (garmentContainer && garmentKey !== lastGarmentKey) {
      garmentContainer.innerHTML = buildGarmentSVG(studioState.categoryId, studioState.colorHex, studioState.view);
      lastGarmentKey = garmentKey;
    }

    // Artwork Layer
    const artEl = document.getElementById('studio-artwork-layer');
    if (artEl) {
      if (layer.image) {
        if (lastArtSrc !== layer.image) {
          artEl.innerHTML = `<img src="${layer.image}" alt="Custom Artwork" draggable="false" class="w-full h-full object-contain pointer-events-none select-none" />`;
          lastArtSrc = layer.image;
        }
        artEl.style.display = 'block';
        artEl.style.left = `${layer.x}%`;
        artEl.style.top = `${layer.y}%`;
        artEl.style.width = `${layer.scale}%`;
        artEl.style.opacity = layer.opacity / 100;
        artEl.style.transform = `translate(-50%, -50%) rotate(${layer.rotate}deg)`;
      } else {
        if (lastArtSrc !== null) {
          artEl.innerHTML = '';
          lastArtSrc = null;
        }
        artEl.style.display = 'none';
      }
    }

    // Multiple Custom Text Layers
    renderTextLayersOnGarment(layer);
    renderTextLayerTabs(layer);

    const hintEl = document.getElementById('studio-empty-hint');
    if (hintEl) {
      hintEl.style.display = sideHasContent(layer) ? 'none' : 'flex';
    }

    const priceEl = document.getElementById('studio-live-price');
    if (priceEl) priceEl.textContent = AuraStore.formatINR(calculateCustomPrice());

    const summaryEl = document.getElementById('studio-summary-badge');
    if (summaryEl) {
      summaryEl.textContent = `${cat.shortName} • ${studioState.colorName} • Size ${studioState.size}`;
    }

    const backFeeBadge = document.getElementById('studio-back-extra-info');
    if (backFeeBadge) {
      const hasBack = sideHasContent(studioState.layers.back);
      backFeeBadge.textContent = hasBack
        ? `Includes Front + Back Custom Print (+${AuraStore.formatINR(cat.backPrintExtra)})`
        : `Add back artwork anytime (+${AuraStore.formatINR(cat.backPrintExtra)})`;
    }

    syncControlInputs();
  }

  function syncControlInputs() {
    const layer = studioState.layers[studioState.view];
    const activeTxt = getActiveTextObj(layer);

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    setVal('studio-scale-range', layer.scale);
    setVal('studio-rotate-range', layer.rotate);
    setVal('studio-opacity-range', layer.opacity);
    setVal('studio-x-range', layer.x);
    setVal('studio-y-range', layer.y);

    setVal('studio-custom-text', activeTxt.text);
    setVal('studio-text-color', activeTxt.color);
    setVal('studio-text-size', activeTxt.size);
    setVal('studio-text-font', activeTxt.font);
    setVal('studio-text-x-range', activeTxt.x);
    setVal('studio-text-y-range', activeTxt.y);
    setVal('studio-text-rotate-range', activeTxt.rotate);

    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText('studio-scale-val', `${layer.scale}%`);
    setText('studio-rotate-val', `${layer.rotate}°`);
    setText('studio-text-y-val', `${activeTxt.y}%`);
    setText('studio-text-x-val', `${activeTxt.x}%`);

    document.querySelectorAll('.studio-view-btn').forEach(btn => {
      const active = btn.dataset.view === studioState.view;
      btn.className = `studio-view-btn px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
        active
          ? 'bg-[#d4b072] text-[#090a0d] shadow-md'
          : 'bg-white/10 text-neutral-300 hover:bg-white/20'
      }`;
    });
  }

  function renderCategoryButtons() {
    const grid = document.getElementById('studio-category-grid');
    if (!grid) return;

    grid.innerHTML = AuraStore.getCustomCategories().map(cat => {
      const active = cat.id === studioState.categoryId;
      return `
        <button
          type="button"
          onclick="AuraStudio.selectCategory('${cat.id}')"
          class="text-left p-3 rounded-xl border transition-all ${
            active
              ? 'bg-[#d4b072]/15 border-[#d4b072] text-white shadow-[0_0_20px_rgba(212,176,114,0.18)]'
              : 'bg-white/5 border-white/10 text-neutral-300 hover:border-white/30'
          }"
        >
          <div class="text-xs font-bold leading-tight">${cat.shortName}</div>
          <div class="text-[10px] text-[#ecd19a] font-semibold mt-1">${AuraStore.formatINR(cat.basePrice)}</div>
        </button>
      `;
    }).join('');
  }

  function renderColorSwatches() {
    const wrap = document.getElementById('studio-color-swatches');
    if (!wrap) return;

    wrap.innerHTML = AuraStore.GARMENT_COLORS.map(c => {
      const active = c.hex.toLowerCase() === studioState.colorHex.toLowerCase();
      return `
        <button
          type="button"
          title="${c.name}"
          onclick="AuraStudio.selectColor('${c.name.replace(/'/g, "\\'")}', '${c.hex}')"
          class="color-swatch-btn w-8 h-8 rounded-full border border-white/25 transition ${active ? 'active' : ''}"
          style="background-color: ${c.hex};"
        ></button>
      `;
    }).join('');
  }

  function updateFabricOptions() {
    const select = document.getElementById('studio-fabric-select');
    if (!select) return;
    const cat = getSelectedCategory();
    select.innerHTML = cat.fabrics.map(f => `<option value="${f}">${f}</option>`).join('');
    studioState.fabric = cat.fabrics[0];
  }

  async function generateMockupSnapshot(viewToCapture = 'front') {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 600, 630);
    grad.addColorStop(0, '#f8f2e8');
    grad.addColorStop(1, '#e7dac5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 600, 630);

    const svgMarkup = buildGarmentSVG(studioState.categoryId, studioState.colorHex, viewToCapture);
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    await new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 600, 630);
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      img.src = url;
    });

    const zoneX = 600 * 0.29;
    const zoneY = 630 * 0.26;
    const zoneW = 600 * 0.42;
    const zoneH = 630 * 0.52;
    const layer = studioState.layers[viewToCapture];

    if (layer.image) {
      await new Promise(resolve => {
        const artImg = new Image();
        artImg.onload = () => {
          const targetW = (zoneW * layer.scale) / 100;
          const aspect = artImg.height / (artImg.width || 1);
          const targetH = targetW * aspect;
          const cx = zoneX + (zoneW * layer.x) / 100;
          const cy = zoneY + (zoneH * layer.y) / 100;

          ctx.save();
          ctx.globalAlpha = layer.opacity / 100;
          ctx.translate(cx, cy);
          ctx.rotate((layer.rotate * Math.PI) / 180);
          ctx.drawImage(artImg, -targetW / 2, -targetH / 2, targetW, targetH);
          ctx.restore();
          resolve();
        };
        artImg.onerror = resolve;
        artImg.src = layer.image;
      });
    }

    // Render all text layers (including multi-line breaks)
    const texts = ensureTextsArray(layer);
    texts.forEach(tObj => {
      if (!tObj.text || !tObj.text.trim()) return;
      ctx.save();
      const cx = zoneX + (zoneW * (tObj.x ?? 50)) / 100;
      const cy = zoneY + (zoneH * (tObj.y ?? 78)) / 100;
      ctx.translate(cx, cy);
      ctx.rotate(((tObj.rotate || 0) * Math.PI) / 180);
      ctx.fillStyle = tObj.color;
      const pxSize = Math.round(tObj.size * 1.4);
      ctx.font = `700 ${pxSize}px ${tObj.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = tObj.text.split('\n');
      const lineHeight = pxSize * 1.22;
      const startY = -((lines.length - 1) * lineHeight) / 2;
      lines.forEach((line, i) => {
        ctx.fillText(line, 0, startY + i * lineHeight);
      });
      ctx.restore();
    });

    ctx.fillStyle = 'rgba(15, 17, 23, 0.72)';
    ctx.fillRect(16, 586, 220, 28);
    ctx.fillStyle = '#ecd19a';
    ctx.font = '700 11px Cinzel, serif';
    ctx.fillText(`AURA CUSTOM • ${viewToCapture.toUpperCase()}`, 26, 604);

    return canvas.toDataURL('image/jpeg', 0.86);
  }

  function compressImageToDataURL(file, maxDim = 900) {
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
          const isPng = file.type === 'image/png' || file.type === 'image/svg+xml' || file.type === 'image/webp';
          resolve(c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.88));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function applyPresetEmblem(type) {
    let svg = '';
    if (type === 'phoenix') {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="78" fill="none" stroke="#D4B072" stroke-width="2" stroke-dasharray="4 4"/>
        <path d="M100 32 L106 58 L132 64 L106 70 L100 96 L94 70 L68 64 L94 58 Z" fill="#D4B072"/>
        <path d="M44 92 C44 142 74 166 100 176 C126 166 156 142 156 92 C142 128 118 148 100 156 C82 148 58 128 44 92 Z" fill="#D4B072"/>
        <text x="100" y="194" text-anchor="middle" font-family="serif" font-size="14" letter-spacing="6" fill="#D4B072">AURA</text>
      </svg>`;
    } else if (type === 'starburst') {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="68" fill="none" stroke="#F6F2EA" stroke-width="2.5"/>
        <path d="M100 20 L114 86 L180 100 L114 114 L100 180 L86 114 L20 100 L86 86 Z" fill="#D4B072"/>
      </svg>`;
    }
    const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    studioState.layers[studioState.view].image = url;
    renderStudio();
    if (global.showToast) global.showToast(`Applied Aura Emblem to ${studioState.view} view`);
  }

  function initPointerDrag() {
    const printZone = document.getElementById('studio-print-zone');
    const artEl = document.getElementById('studio-artwork-layer');
    if (!printZone) return;

    if (artEl) {
      artEl.addEventListener('pointerdown', e => {
        e.stopPropagation();
        e.preventDefault();
        const layer = studioState.layers[studioState.view];
        dragTarget = { type: 'art' };
        printZone.setPointerCapture(e.pointerId);
        dragStart = { clientX: e.clientX, clientY: e.clientY, startX: layer.x, startY: layer.y };
      });
    }

    printZone.addEventListener('pointermove', e => {
      if (!dragTarget) return;
      const rect = printZone.getBoundingClientRect();
      const dx = ((e.clientX - dragStart.clientX) / rect.width) * 100;
      const dy = ((e.clientY - dragStart.clientY) / rect.height) * 100;
      const layer = studioState.layers[studioState.view];
      const nextX = Math.max(8, Math.min(92, Math.round(dragStart.startX + dx)));
      const nextY = Math.max(5, Math.min(95, Math.round(dragStart.startY + dy)));

      if (dragTarget.type === 'text') {
        const texts = ensureTextsArray(layer);
        const tObj = texts[dragTarget.idx];
        if (tObj) {
          tObj.x = nextX;
          tObj.y = nextY;
        }
      } else {
        layer.x = nextX;
        layer.y = nextY;
      }
      renderStudio();
    });

    const endDrag = () => {
      dragTarget = null;
    };
    printZone.addEventListener('pointerup', endDrag);
    printZone.addEventListener('pointercancel', endDrag);
  }

  const AuraStudio = {
    state: studioState,

    init() {
      renderCategoryButtons();
      renderColorSwatches();
      updateFabricOptions();
      initPointerDrag();
      renderStudio();

      const uploadInput = document.getElementById('studio-art-upload');
      if (uploadInput) {
        uploadInput.addEventListener('change', async e => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const dataUrl = await compressImageToDataURL(file, 900);
            studioState.layers[studioState.view].image = dataUrl;
            renderStudio();
            if (global.showToast) {
              global.showToast(`Artwork placed on ${studioState.view.toUpperCase()}! Drag to position.`);
            }
          } catch (err) {
            if (global.showToast) global.showToast('Could not read image file.', 'info');
          }
          uploadInput.value = '';
        });
      }

      const customColorPicker = document.getElementById('studio-custom-hex');
      if (customColorPicker) {
        customColorPicker.addEventListener('input', e => {
          this.selectColor(`Custom (${e.target.value.toUpperCase()})`, e.target.value);
        });
      }
    },

    selectCategory(categoryId) {
      studioState.categoryId = categoryId;
      renderCategoryButtons();
      updateFabricOptions();
      renderStudio();
    },

    selectColor(name, hex) {
      studioState.colorName = name;
      studioState.colorHex = hex;
      renderColorSwatches();
      renderStudio();
    },

    switchView(view) {
      studioState.view = view === 'back' ? 'back' : 'front';
      renderStudio();
    },

    selectSize(size, btn) {
      studioState.size = size;
      document.querySelectorAll('.studio-size-btn').forEach(b => {
        b.classList.remove('bg-[#d4b072]', 'text-[#090a0d]', 'border-[#d4b072]');
        b.classList.add('bg-white/5', 'text-neutral-300', 'border-white/15');
      });
      if (btn) {
        btn.classList.remove('bg-white/5', 'text-neutral-300', 'border-white/15');
        btn.classList.add('bg-[#d4b072]', 'text-[#090a0d]', 'border-[#d4b072]');
      }
      renderStudio();
    },

    setFabric(val) {
      studioState.fabric = val;
    },

    setNotes(val) {
      studioState.notes = val;
    },

    updateLayerProp(prop, value) {
      const layer = studioState.layers[studioState.view];
      const numericProps = ['x', 'y', 'scale', 'rotate', 'opacity'];
      layer[prop] = numericProps.includes(prop) ? Number(value) : value;
      renderStudio();
    },

    addTextLayer() {
      const layer = studioState.layers[studioState.view];
      const texts = ensureTextsArray(layer);
      const last = texts[texts.length - 1];
      const nextY = last ? Math.min(92, (last.y ?? 76) + 12) : 76;
      texts.push(createTextLayer({ y: nextY, size: 16 }));
      layer.selectedTextIdx = texts.length - 1;
      renderStudio();
      document.getElementById('studio-custom-text')?.focus();
      if (global.showToast) global.showToast(`Added Text ${texts.length} — type below & drag anywhere!`);
    },

    selectTextLayer(idx) {
      const layer = studioState.layers[studioState.view];
      const texts = ensureTextsArray(layer);
      if (idx >= 0 && idx < texts.length) {
        layer.selectedTextIdx = idx;
        renderStudio();
      }
    },

    removeTextLayer(idx) {
      const layer = studioState.layers[studioState.view];
      const texts = ensureTextsArray(layer);
      if (texts.length <= 1) {
        texts[0].text = '';
      } else {
        texts.splice(idx, 1);
        layer.selectedTextIdx = Math.max(0, Math.min(layer.selectedTextIdx, texts.length - 1));
      }
      renderStudio();
    },

    updateActiveTextProp(prop, value) {
      const layer = studioState.layers[studioState.view];
      const tObj = getActiveTextObj(layer);
      const numericProps = ['size', 'x', 'y', 'rotate'];
      tObj[prop] = numericProps.includes(prop) ? Number(value) : value;
      renderStudio();
    },

    clearActiveLayer() {
      const layer = studioState.layers[studioState.view];
      layer.image = null;
      layer.x = 50;
      layer.y = 38;
      layer.scale = 75;
      layer.rotate = 0;
      layer.opacity = 100;
      layer.selectedTextIdx = 0;
      layer.texts = [createTextLayer({ y: 76 })];
      renderStudio();
      if (global.showToast) global.showToast(`Cleared ${studioState.view} layer`, 'info');
    },

    applyPresetEmblem,

    async addToCartFromStudio() {
      const hasFront = sideHasContent(studioState.layers.front);
      const hasBack = sideHasContent(studioState.layers.back);

      if (!hasFront && !hasBack) {
        if (global.showToast) {
          global.showToast('Upload a design or add custom text on Front or Back first!', 'info');
        }
        return;
      }

      const cat = getSelectedCategory();
      const price = calculateCustomPrice();
      const activePreviewView = hasFront ? 'front' : 'back';
      const frontSnapshot = await generateMockupSnapshot(activePreviewView);
      const backSnapshot = hasBack && hasFront ? await generateMockupSnapshot('back') : null;
      const frontTextSummary = summarizeTexts(studioState.layers.front);
      const backTextSummary = summarizeTexts(studioState.layers.back);

      const customItem = {
        cartItemId: 'CUSTOM-' + Date.now(),
        id: 'custom-' + cat.id,
        isCustom: true,
        name: `Custom ${cat.shortName}`,
        subtitle: `${studioState.colorName} • ${studioState.fabric}`,
        price,
        originalPrice: price,
        image: frontSnapshot,
        backImage: backSnapshot,
        rawFrontArt: studioState.layers.front.image,
        rawBackArt: studioState.layers.back.image,
        frontText: frontTextSummary,
        backText: backTextSummary,
        size: studioState.size,
        color: studioState.colorName,
        colorHex: studioState.colorHex,
        fabric: studioState.fabric,
        notes: studioState.notes,
        quantity: 1
      };

      AuraStore.addCustomInquiry({
        customerName: (AuraStore.getCurrentUser()?.name) || 'Studio Designer',
        customerPhone: (AuraStore.getCurrentUser()?.phone) || 'Via Online Bag',
        garmentType: cat.name,
        fabric: studioState.fabric,
        color: `${studioState.colorName} (${studioState.colorHex})`,
        sizeOption: studioState.size,
        description: `Front Text: "${frontTextSummary || '-'}" | Back Text: "${backTextSummary || '-'}" | Notes: ${studioState.notes || 'None'}`,
        image: frontSnapshot,
        rawFrontArt: studioState.layers.front.image,
        rawBackArt: studioState.layers.back.image
      });

      if (global.AuraApp) {
        global.AuraApp.addCustomItemToCart(customItem);
      }
    },

    async saveToCustomerProfile() {
      const user = AuraStore.getCurrentUser();
      if (!user) {
        if (global.showToast) global.showToast('Please Sign In / Register to save designs to your profile.', 'info');
        if (global.AuraApp) global.AuraApp.openAuthModal('login');
        return;
      }
      const cat = getSelectedCategory();
      const snapshot = await generateMockupSnapshot(studioState.view);
      await AuraStore.saveDesignToUser(user.id, {
        id: 'SAV-' + Date.now(),
        title: `Custom ${cat.shortName} (${studioState.colorName})`,
        categoryId: studioState.categoryId,
        colorName: studioState.colorName,
        colorHex: studioState.colorHex,
        size: studioState.size,
        fabric: studioState.fabric,
        price: calculateCustomPrice(),
        preview: snapshot,
        layers: JSON.parse(JSON.stringify(studioState.layers)),
        savedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      });
      if (global.showToast) global.showToast('Custom design saved to your Profile!');
    },

    loadSavedDesign(savedDesign) {
      studioState.categoryId = savedDesign.categoryId || 'oversized-tee';
      studioState.colorName = savedDesign.colorName || 'Obsidian Black';
      studioState.colorHex = savedDesign.colorHex || '#141518';
      studioState.size = savedDesign.size || 'M';
      if (savedDesign.layers) {
        studioState.layers = JSON.parse(JSON.stringify(savedDesign.layers));
        ensureTextsArray(studioState.layers.front);
        ensureTextsArray(studioState.layers.back);
      }
      renderCategoryButtons();
      renderColorSwatches();
      updateFabricOptions();
      renderStudio();
      const studioEl = document.getElementById('custom-studio');
      if (studioEl) studioEl.scrollIntoView({ behavior: 'smooth' });
      if (global.showToast) global.showToast(`Loaded "${savedDesign.title}" into Studio`);
    },

    refreshPricing() {
      renderCategoryButtons();
      renderStudio();
    }
  };

  global.AuraStudio = AuraStudio;
})(window);
