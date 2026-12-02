/**
 * AURA — WEAR YOUR ENERGY
 * High-DPI Retina Canvas Golden Energy Ring & Silk Spark Particle Engine
 * Renders razor-sharp at native devicePixelRatio (2x/3x/4K) with zero video blur.
 */

(function (global) {
  'use strict';

  let rafId = null;
  let startTime = 0;
  let particles = [];

  function createParticles(cx, cy, baseRadius) {
    const list = [];
    const count = 90;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 0.35 + Math.random() * 1.15;
      list.push({
        angle,
        dist: baseRadius * (0.75 + Math.random() * 0.35),
        radialVel: speed,
        tangentialVel: (Math.random() - 0.5) * 0.014,
        size: 1.2 + Math.random() * 3.0,
        alpha: 0.4 + Math.random() * 0.6,
        hue: 36 + Math.random() * 14, // warm champagne gold to amber fire
        lifeOffset: Math.random() * 0.8
      });
    }
    return list;
  }

  function runCanvas(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w / 2;
    const cy = h / 2 - 20;
    const ringRadius = Math.min(w, h) * 0.24;
    particles = createParticles(cx, cy, ringRadius);
    startTime = performance.now();

    const draw = now => {
      const elapsed = (now - startTime) / 1000; // seconds
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      const centerX = cw / 2;
      const centerY = ch / 2 - 20;

      ctx.clearRect(0, 0, cw, ch);

      // Phase 1 (0s - 1.0s): Central Golden Ignition Spark
      if (elapsed < 1.8) {
        const sparkProgress = Math.min(1, elapsed / 0.85);
        const fadeOut = elapsed > 1.0 ? Math.max(0, 1 - (elapsed - 1.0) / 0.8) : 1;
        const glowR = (18 + sparkProgress * 95) * fadeOut;

        const g = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(4, glowR));
        g.addColorStop(0, `rgba(255, 250, 230, ${0.95 * fadeOut})`);
        g.addColorStop(0.3, `rgba(246, 206, 120, ${0.75 * fadeOut})`);
        g.addColorStop(0.7, `rgba(212, 162, 76, ${0.22 * fadeOut})`);
        g.addColorStop(1, 'rgba(212, 162, 76, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(4, glowR), 0, Math.PI * 2);
        ctx.fill();
      }

      // Phase 2 (0.45s - 3.6s): Expanding Golden Energy Flame Ring
      if (elapsed >= 0.35 && elapsed <= 4.0) {
        const ringT = Math.min(1, (elapsed - 0.35) / 1.15);
        const eased = 1 - Math.pow(1 - ringT, 3);
        const r = ringRadius * (0.35 + eased * 0.72);
        const ringAlpha =
          elapsed < 1.2
            ? (elapsed - 0.35) / 0.85
            : Math.max(0, 1 - (elapsed - 2.1) / 1.7);

        if (ringAlpha > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          // Soft outer aura halo
          ctx.strokeStyle = `rgba(229, 184, 96, ${0.32 * ringAlpha})`;
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
          ctx.stroke();

          // Crisp inner energy filament
          ctx.strokeStyle = `rgba(255, 240, 194, ${0.85 * ringAlpha})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
          ctx.stroke();

          // Dynamic wavy energy corona
          ctx.beginPath();
          const steps = 120;
          for (let s = 0; s <= steps; s++) {
            const a = (Math.PI * 2 * s) / steps;
            const wave = Math.sin(a * 9 + elapsed * 7) * 5 + Math.cos(a * 5 - elapsed * 5) * 4;
            const px = centerX + Math.cos(a) * (r + wave);
            const py = centerY + Math.sin(a) * (r + wave);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.strokeStyle = `rgba(244, 198, 108, ${0.55 * ringAlpha})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Phase 3 (0.5s - 5.0s): Floating Champagne-Gold Embers
      if (elapsed >= 0.45) {
        const globalFade = elapsed > 3.6 ? Math.max(0, 1 - (elapsed - 3.6) / 1.4) : 1;
        particles.forEach(p => {
          p.angle += p.tangentialVel;
          p.dist += p.radialVel * 0.55;
          const x = centerX + Math.cos(p.angle) * p.dist;
          const y = centerY + Math.sin(p.angle) * p.dist;
          const flicker = 0.55 + 0.45 * Math.sin(elapsed * 8 + p.lifeOffset * 10);
          const a = p.alpha * flicker * globalFade;
          if (a <= 0.02) return;

          ctx.fillStyle = `hsla(${p.hue}, 92%, 72%, ${a})`;
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (elapsed < 5.5) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = null;
      }
    };

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(draw);
  }

  global.AuraIntro = {
    start() {
      const canvas = document.getElementById('aura-intro-canvas');
      if (canvas) runCanvas(canvas);
    },
    stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  };
})(window);
