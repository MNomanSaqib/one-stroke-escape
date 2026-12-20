/* ==========================================================================
   ONE STROKE ESCAPE — Settings, Accessibility & Built-in Diagnostics
   ========================================================================== */
(function (global) {
  'use strict';

  const Settings = {
    init() {
      this.syncUI();

      this.bindToggle('toggle-sound', 'sound', (val) => {
        global.OSE.Audio.setSound(val);
        global.OSE.App.updateSoundIcon();
      });
      this.bindToggle('toggle-music', 'music', (val) => {
        global.OSE.Audio.setMusic(val);
      });
      this.bindToggle('toggle-vibration', 'vibration', (val) => {
        global.OSE.Effects.setVibration(val);
        if (val) global.OSE.Effects.vibrate(25);
      });
      this.bindToggle('toggle-reduced', 'reducedAnimations', (val) => {
        global.OSE.Effects.setReduced(val);
      });

      document.getElementById('hand-left')?.addEventListener('click', () => this.setHandedness('left'));
      document.getElementById('hand-right')?.addEventListener('click', () => this.setHandedness('right'));

      document.getElementById('btn-open-privacy')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        global.OSE.App.openInfo(
          'Privacy Policy',
          '<p><strong>ONE STROKE ESCAPE</strong> is designed to work 100% offline with zero data collection.</p>' +
            '<p>• No accounts, logins, or personal information collected.<br>' +
            '• No ads, trackers, third-party SDKs, or remote servers.<br>' +
            '• No dangerous device permissions requested (only optional vibration for haptic feedback).<br>' +
            '• Progress, stars, streaks, and settings stay strictly on your device in local storage.</p>' +
            '<p>Delete all local data anytime via <em>Reset Game Progress</em> in Settings, or by clearing app storage / uninstalling.</p>' +
            '<p style="font-size:0.74rem;color:var(--text-muted);">A standalone hostable copy is included in <code>privacy-policy.html</code>.</p>'
        );
      });

      let aboutTapCount = 0;
      let aboutTapTimer = null;
      document.getElementById('btn-open-about')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        aboutTapCount += 1;
        clearTimeout(aboutTapTimer);
        aboutTapTimer = setTimeout(() => { aboutTapCount = 0; }, 1800);
        if (aboutTapCount >= 5) {
          aboutTapCount = 0;
          const diag = document.getElementById('settings-diagnostics-group');
          if (diag) {
            diag.classList.remove('hidden');
            global.OSE.App.toast('Developer diagnostics unlocked.');
          }
          return;
        }
        global.OSE.App.openInfo(
          'About',
          '<p><strong>ONE STROKE ESCAPE</strong> — Version 1.0.0</p>' +
            '<p><em>One Line. One Chance. Think Before You Draw.</em></p>' +
            '<p>Developed by <strong>Tap &amp; Code Solutions</strong><br>' +
            'Support: mnomansaqibgaming144@gmail.com</p>' +
            '<p>300 deterministic, solver-verified logic puzzles across 5 Worlds, plus a local-date offline Daily Challenge.</p>' +
            '<p>Built with HTML5, CSS3, Vanilla JS, SVG, Canvas, and Web Audio API synthesis. Zero external assets or internet required.</p>'
        );
      });

      document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        global.OSE.App.openConfirm(
          'Reset Progress?',
          'This will erase all completed levels, stars, hint credits, achievements, and your daily streak. This cannot be undone.',
          'Erase Everything',
          () => {
            global.OSE.Storage.resetProgress();
            global.OSE.App.refreshHome();
            global.OSE.App.toast('All progress has been reset.');
          }
        );
      });

      document.getElementById('btn-run-selftest')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        const wrap = document.getElementById('debug-output-wrap');
        const out = document.getElementById('debug-output');
        if (!wrap || !out) return;
        wrap.classList.remove('hidden');
        out.textContent = 'Running full 300-level + 14-day Daily Challenge verification...';
        setTimeout(() => {
          const res = global.OSE.Levels.runFullVerification();
          const lines = [
            `Campaign Levels: ${res.passed} / ${res.total} PASSED`,
            `Daily Challenges: ${res.dailyPassed} / ${res.dailyTotal} PASSED`,
            `Elapsed Time: ${res.elapsedMs} ms`,
            `Mechanics Coverage:`,
            `  Checkpoints: ${res.mechCounts.checkpoint}`,
            `  Blocked Edges: ${res.mechCounts.blocked}`,
            `  One-Way Paths: ${res.mechCounts.oneWay}`,
            `  Portals: ${res.mechCounts.portal}`,
            `  Color Gates: ${res.mechCounts.colorGate}`,
            `  Fragile Paths: ${res.mechCounts.fragile}`,
            res.failures.length === 0
              ? 'Status: ALL CHECKS PASSED (0 errors)'
              : `Failures: ${JSON.stringify(res.failures.slice(0, 5))}`
          ];
          out.textContent = lines.join('\n');
        }, 40);
      });
    },

    bindToggle(id, key, onChange) {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const data = global.OSE.Storage.get();
        const next = !data.settings[key];
        data.settings[key] = next;
        global.OSE.Storage.save();
        this.applySwitch(btn, next);
        if (onChange) onChange(next);
        if (key !== 'sound') global.OSE.Audio.click();
      });
    },

    applySwitch(btn, on) {
      if (!btn) return;
      btn.classList.toggle('on', !!on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    },

    setHandedness(hand) {
      const data = global.OSE.Storage.get();
      data.settings.handedness = hand === 'left' ? 'left' : 'right';
      global.OSE.Storage.save();
      this.applyHandedness(data.settings.handedness);
      global.OSE.Audio.click();
    },

    applyHandedness(hand) {
      document.body.classList.toggle('left-handed', hand === 'left');
      document.getElementById('hand-left')?.classList.toggle('active', hand === 'left');
      document.getElementById('hand-right')?.classList.toggle('active', hand !== 'left');
    },

    syncUI() {
      const s = global.OSE.Storage.get().settings;
      this.applySwitch(document.getElementById('toggle-sound'), s.sound !== false);
      this.applySwitch(document.getElementById('toggle-music'), !!s.music);
      this.applySwitch(document.getElementById('toggle-vibration'), s.vibration !== false);
      this.applySwitch(document.getElementById('toggle-reduced'), !!s.reducedAnimations);
      this.applyHandedness(s.handedness || 'right');
      global.OSE.Effects.setReduced(!!s.reducedAnimations);
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Settings = Settings;
})(window);
