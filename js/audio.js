/* ==========================================================================
   ONE STROKE ESCAPE — Web Audio API Synthesizer
   100% procedural electronic sound effects & optional ambient synth pad.
   Zero external audio files.
   ========================================================================== */
(function (global) {
  'use strict';

  const AudioEngine = {
    ctx: null,
    soundEnabled: true,
    musicEnabled: false,
    musicTimer: null,
    musicStep: 0,
    masterGain: null,
    musicGain: null,

    init(settings) {
      if (settings) {
        this.soundEnabled = settings.sound !== false;
        this.musicEnabled = !!settings.music;
      }
    },

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.7;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.14;
        this.musicGain.connect(this.masterGain);
        if (this.musicEnabled) this.startMusic();
      } catch (_) {
        return null;
      }
      return this.ctx;
    },

    unlock() {
      this.ensureContext();
    },

    setSound(on) {
      this.soundEnabled = !!on;
      if (on) this.click();
    },

    setMusic(on) {
      this.musicEnabled = !!on;
      if (on) {
        this.ensureContext();
        this.startMusic();
      } else {
        this.stopMusic();
      }
    },

    tone(freq, dur, type = 'sine', vol = 0.22, delay = 0, slideTo = null) {
      if (!this.soundEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },

    click() {
      this.tone(540, 0.06, 'triangle', 0.16, 0, 720);
    },

    nodeSelect() {
      this.tone(330, 0.09, 'sine', 0.18, 0, 440);
    },

    connect(progressRatio = 0) {
      // Pleasant ascending pentatonic pitch as the stroke grows
      const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
      const idx = Math.min(scale.length - 1, Math.floor(progressRatio * scale.length));
      const f = scale[idx];
      this.tone(f, 0.12, 'sine', 0.18, 0, f * 1.04);
      this.tone(f * 2, 0.09, 'triangle', 0.06, 0.01);
    },

    undo() {
      this.tone(360, 0.09, 'triangle', 0.14, 0, 240);
    },

    invalid() {
      this.tone(165, 0.15, 'sawtooth', 0.13, 0, 120);
      this.tone(140, 0.15, 'sawtooth', 0.10, 0.07, 98);
    },

    checkpoint() {
      this.tone(523.25, 0.14, 'sine', 0.2, 0);
      this.tone(659.25, 0.16, 'triangle', 0.18, 0.06);
      this.tone(783.99, 0.22, 'sine', 0.2, 0.12);
    },

    portal() {
      this.tone(320, 0.22, 'sine', 0.2, 0, 880);
      this.tone(880, 0.18, 'triangle', 0.12, 0.06, 440);
    },

    gateUnlock() {
      this.tone(440, 0.12, 'triangle', 0.16, 0);
      this.tone(660, 0.2, 'sine', 0.18, 0.07);
    },

    hint() {
      this.tone(587.33, 0.14, 'sine', 0.16, 0);
      this.tone(880.0, 0.24, 'sine', 0.18, 0.08);
      this.tone(1174.66, 0.28, 'triangle', 0.10, 0.16);
    },

    levelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.tone(f, 0.34, 'sine', 0.22, i * 0.09);
        this.tone(f * 0.5, 0.3, 'triangle', 0.09, i * 0.09);
      });
    },

    worldUnlock() {
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      notes.forEach((f, i) => {
        this.tone(f, 0.42, 'sine', 0.2, i * 0.08);
      });
    },

    startMusic() {
      this.stopMusic();
      if (!this.musicEnabled) return;
      const chords = [
        [146.83, 220.0, 261.63], // Dm7 feel
        [130.81, 196.0, 246.94], // Cmaj7
        [110.0, 164.81, 220.0],  // Am
        [116.54, 174.61, 233.08] // Bbmaj
      ];
      const playPad = () => {
        if (!this.musicEnabled) return;
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running') return;
        const chord = chords[this.musicStep % chords.length];
        this.musicStep++;
        const t0 = ctx.currentTime;
        chord.forEach((freq) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          filter.type = 'lowpass';
          filter.frequency.value = 520;
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.18, t0 + 1.1);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.4);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.musicGain);
          osc.start(t0);
          osc.stop(t0 + 4.6);
        });
      };
      playPad();
      this.musicTimer = setInterval(playPad, 4000);
    },

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Audio = AudioEngine;
})(window);
