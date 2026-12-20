/* ==========================================================================
   ONE STROKE ESCAPE — Canvas VFX, Ambient Geometric Network & Haptics
   Lightweight 60fps ambient background + neon particles + vibration API.
   ========================================================================== */
(function (global) {
  'use strict';

  const Effects = {
    ambCanvas: null,
    ambCtx: null,
    fxCanvas: null,
    fxCtx: null,
    dots: [],
    particles: [],
    w: 0,
    h: 0,
    reduced: false,
    vibrationEnabled: true,
    waveTime: 0,
    ambRaf: null,
    fxRaf: null,

    init(settings) {
      this.ambCanvas = document.getElementById('ambient-canvas');
      this.fxCanvas = document.getElementById('fx-canvas');
      if (this.ambCanvas) this.ambCtx = this.ambCanvas.getContext('2d');
      if (this.fxCanvas) this.fxCtx = this.fxCanvas.getContext('2d');
      if (settings) {
        this.reduced = !!settings.reducedAnimations;
        this.vibrationEnabled = settings.vibration !== false;
      }

      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.seedDots();
      this.startAmbient();
    },

    setReduced(on) {
      this.reduced = !!on;
      document.body.classList.toggle('reduced-motion', this.reduced);
      if (this.reduced) {
        this.drawAmbientFrame();
      }
    },

    setVibration(on) {
      this.vibrationEnabled = !!on;
    },

    vibrate(pattern) {
      if (!this.vibrationEnabled) return;
      try {
        if (navigator && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern);
        }
      } catch (_) {}
    },

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      if (this.ambCanvas) {
        this.ambCanvas.width = Math.floor(this.w * dpr);
        this.ambCanvas.height = Math.floor(this.h * dpr);
        this.ambCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (this.fxCanvas) {
        this.fxCanvas.width = Math.floor(this.w * dpr);
        this.fxCanvas.height = Math.floor(this.h * dpr);
        this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    },

    seedDots() {
      const count = Math.min(34, Math.max(16, Math.floor((this.w * this.h) / 26000)));
      this.dots = [];
      for (let i = 0; i < count; i++) {
        this.dots.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.34,
          r: 1.4 + Math.random() * 2.1,
          hue: i % 3 === 0 ? '#a855f7' : i % 3 === 1 ? '#00e5ff' : '#38bdf8'
        });
      }
    },

    startAmbient() {
      const loop = () => {
        if (!this.reduced) {
          this.waveTime += 0.008;
          this.updateDots();
        }
        this.drawAmbientFrame();
        this.ambRaf = requestAnimationFrame(loop);
      };
      if (this.ambRaf) cancelAnimationFrame(this.ambRaf);
      this.ambRaf = requestAnimationFrame(loop);
    },

    updateDots() {
      for (const d of this.dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < -10) d.x = this.w + 10;
        if (d.x > this.w + 10) d.x = -10;
        if (d.y < -10) d.y = this.h + 10;
        if (d.y > this.h + 10) d.y = -10;
      }
    },

    drawAmbientFrame() {
      const ctx = this.ambCtx;
      if (!ctx) return;
      const w = this.w, h = this.h;
      ctx.clearRect(0, 0, w, h);

      // Sweeping translucent neon ribbons inspired by futuristic reference
      const drawRibbon = (yBase, amp, freq, phase, color, lw) => {
        ctx.save();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 24) {
          const y = yBase + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 0.5 - phase * 0.7) * (amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.restore();
      };

      drawRibbon(h * 0.19, 34, 0.006, this.waveTime, 'rgba(0, 229, 255, 0.09)', 28);
      drawRibbon(h * 0.21, 26, 0.007, this.waveTime + 0.8, 'rgba(168, 85, 247, 0.09)', 18);
      drawRibbon(h * 0.82, 30, 0.0055, -this.waveTime * 0.8, 'rgba(56, 189, 248, 0.06)', 24);

      // Connected geometric dot network
      const maxDist = 115;
      ctx.lineWidth = 1;
      for (let i = 0; i < this.dots.length; i++) {
        const a = this.dots[i];
        for (let j = i + 1; j < this.dots.length; j++) {
          const b = this.dots[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.14;
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const d of this.dots) {
        ctx.fillStyle = d.hue;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },

    burst(x, y, colors = ['#00e5ff', '#a855f7', '#10f0a0'], count = 18) {
      if (this.reduced || !this.fxCtx) return;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 1.6 + Math.random() * 4.2;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          r: 2 + Math.random() * 3.5,
          life: 1,
          decay: 0.02 + Math.random() * 0.02,
          color: colors[i % colors.length],
          gravity: 0.08
        });
      }
      this.startFx();
    },

    celebrate() {
      if (this.reduced || !this.fxCtx) return;
      const palette = ['#00e5ff', '#10f0a0', '#a855f7', '#fbbf24', '#f472b6', '#ffffff'];
      const cx = this.w / 2;
      const cy = this.h * 0.4;
      for (let i = 0; i < 64; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.5 + Math.random() * 6.8;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 60,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.6,
          r: 2.5 + Math.random() * 4.5,
          life: 1,
          decay: 0.011 + Math.random() * 0.011,
          color: palette[i % palette.length],
          gravity: 0.14
        });
      }
      this.startFx();
    },

    startFx() {
      if (this.fxRaf) return;
      const tick = () => {
        const ctx = this.fxCtx;
        ctx.clearRect(0, 0, this.w, this.h);
        for (let i = this.particles.length - 1; i >= 0; i--) {
          const p = this.particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.gravity;
          p.vx *= 0.985;
          p.life -= p.decay;
          if (p.life <= 0) {
            this.particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (this.particles.length > 0) {
          this.fxRaf = requestAnimationFrame(tick);
        } else {
          this.fxRaf = null;
          ctx.clearRect(0, 0, this.w, this.h);
        }
      };
      this.fxRaf = requestAnimationFrame(tick);
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Effects = Effects;
})(window);
