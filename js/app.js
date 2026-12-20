/* ==========================================================================
   ONE STROKE ESCAPE — Main Application Controller & SPA Router
   Handles screens, modals, Android back-button, keyboard shortcuts, and PWA.
   ========================================================================== */
(function (global) {
  'use strict';

  const STAR_PATH = 'M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z';

  function achIconSvg(name) {
    const map = {
      flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
      zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
      star: `<path d="${STAR_PATH}"/>`,
      award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
      compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
      layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
      cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
      crown: '<path d="M2 18h20l-2-11-5 4-3-6-3 6-5-4-2 11z"/>',
      calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
      flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'
    };
    return `<svg class="ico" viewBox="0 0 24 24">${map[name] || map.star}</svg>`;
  }

  const App = {
    currentScreen: 'home',
    selectedWorldId: 1,
    activeLevelId: 1,
    activeIsDaily: false,
    confirmCallback: null,
    navStack: ['home'],

    init() {
      const data = global.OSE.Storage.load();
      global.OSE.Audio.init(data.settings);
      global.OSE.Effects.init(data.settings);
      global.OSE.Game.init();
      global.OSE.Tutorial.init();
      global.OSE.Settings.init();

      this.bindNavigation();
      this.bindGameplayButtons();
      this.bindModals();
      this.bindKeyboard();
      this.bindBackButton();
      this.registerServiceWorker();

      this.updateSoundIcon();
      this.refreshHome();

      // Smooth splash dismissal
      setTimeout(() => {
        const splash = document.getElementById('splash-screen');
        if (splash) splash.classList.add('hide');
      }, 650);
    },

    // ---- Navigation ----
    showScreen(name, pushHistory = true) {
      if (this.currentScreen === 'game' && name !== 'game') {
        global.OSE.Game.stopTimer();
        global.OSE.Game.setPaused(true);
      }

      document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
      const target = document.getElementById(`screen-${name}`);
      if (target) target.classList.add('active');

      this.currentScreen = name;
      this.closeAllModals();

      if (name === 'home') this.refreshHome();
      if (name === 'levels') this.renderLevelsScreen();
      if (name === 'daily') this.refreshDailyScreen();
      if (name === 'achievements') this.renderAchievements();
      if (name === 'howto') global.OSE.Tutorial.open();
      if (name === 'settings') global.OSE.Settings.syncUI();

      if (pushHistory && global.history && global.history.pushState) {
        if (this.navStack[this.navStack.length - 1] !== name) {
          this.navStack.push(name);
          try { global.history.pushState({ screen: name }, ''); } catch (_) {}
        }
      }
    },

    bindNavigation() {
      document.querySelectorAll('[data-back]').forEach((btn) => {
        btn.addEventListener('click', () => {
          global.OSE.Audio.click();
          this.showScreen(btn.getAttribute('data-back'));
        });
      });

      document.getElementById('btn-home-sound')?.addEventListener('click', () => {
        const data = global.OSE.Storage.get();
        data.settings.sound = !data.settings.sound;
        global.OSE.Storage.save();
        global.OSE.Audio.setSound(data.settings.sound);
        global.OSE.Settings.syncUI();
        this.updateSoundIcon();
      });

      document.getElementById('btn-home-ach')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.showScreen('achievements');
      });

      document.getElementById('btn-levels-ach')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.showScreen('achievements');
      });

      document.getElementById('btn-play')?.addEventListener('click', () => {
        global.OSE.Audio.unlock();
        global.OSE.Audio.click();
        const data = global.OSE.Storage.get();
        const nextLevel = Math.min(global.OSE.Levels.TOTAL_LEVELS, data.highestUnlocked || 1);
        this.startLevel(nextLevel);
      });

      document.getElementById('btn-levels')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        const data = global.OSE.Storage.get();
        this.selectedWorldId = global.OSE.Levels.getWorldForLevel(data.highestUnlocked || 1).id;
        this.showScreen('levels');
      });

      document.getElementById('btn-daily')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.showScreen('daily');
      });

      document.getElementById('btn-daily-play')?.addEventListener('click', () => {
        global.OSE.Audio.unlock();
        global.OSE.Audio.click();
        this.startDaily();
      });

      document.getElementById('btn-howto')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.showScreen('howto');
      });

      document.getElementById('btn-settings')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.showScreen('settings');
      });
    },

    updateSoundIcon() {
      const ico = document.getElementById('ico-home-sound');
      if (!ico) return;
      const on = global.OSE.Storage.get().settings.sound !== false;
      if (on) {
        ico.innerHTML =
          '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
          '<path d="M15.5 8.5a5 5 0 0 1 0 7"></path>' +
          '<path d="M19 5a9.5 9.5 0 0 1 0 14"></path>';
      } else {
        ico.innerHTML =
          '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
          '<line x1="23" y1="9" x2="17" y2="15"></line>' +
          '<line x1="17" y1="9" x2="23" y2="15"></line>';
      }
    },

    // ---- Home ----
    refreshHome() {
      const data = global.OSE.Storage.get();
      const completed = global.OSE.Progression.getCompletedCount();
      const total = global.OSE.Levels.TOTAL_LEVELS;
      const stars = global.OSE.Progression.getTotalStars();
      const hints = global.OSE.Progression.getHints();
      const world = global.OSE.Levels.getWorldForLevel(data.highestUnlocked || 1);

      document.getElementById('btn-play-label').textContent =
        completed === 0 ? 'Play' : `Play L${data.highestUnlocked}`;
      document.getElementById('home-world-name').textContent = `World ${world.id} · ${world.name}`;
      document.getElementById('home-completed-text').textContent = `${completed} / ${total}`;
      document.getElementById('home-progress-fill').style.width = `${Math.min(100, (completed / total) * 100)}%`;

      document.getElementById('home-stat-stars').textContent = String(stars);
      document.getElementById('home-stat-hints').textContent = String(hints);
      document.getElementById('home-stat-best').textContent = `L${data.highestUnlocked}`;

      const dStatus = global.OSE.Daily.getStatus();
      const badge = document.getElementById('home-daily-badge');
      if (badge) {
        if (dStatus.completed) {
          badge.textContent = 'DONE';
          badge.classList.add('done');
        } else {
          badge.textContent = 'NEW';
          badge.classList.remove('done');
        }
      }
    },

    // ---- Level Select ----
    renderLevelsScreen() {
      const tabs = document.getElementById('world-tabs');
      const grid = document.getElementById('level-grid');
      if (!tabs || !grid) return;

      const data = global.OSE.Storage.get();
      const totalCompleted = global.OSE.Progression.getCompletedCount();
      document.getElementById('levels-total-sub').textContent = `${totalCompleted} / ${global.OSE.Levels.TOTAL_LEVELS} Completed`;

      tabs.innerHTML = '';
      global.OSE.Levels.getWorlds().forEach((w) => {
        const btn = document.createElement('button');
        btn.className = `world-tab${w.id === this.selectedWorldId ? ' active' : ''}`;
        btn.innerHTML = `<span class="tab-dot" style="background:${w.color};box-shadow:0 0 8px ${w.color};"></span>${w.name}`;
        btn.addEventListener('click', () => {
          global.OSE.Audio.click();
          this.selectedWorldId = w.id;
          this.renderLevelsScreen();
        });
        tabs.appendChild(btn);
      });

      const world = global.OSE.Levels.getWorldById(this.selectedWorldId);
      const wDone = global.OSE.Progression.getWorldCompletedCount(world);
      const wTotal = world.range[1] - world.range[0] + 1;
      document.getElementById('world-banner-title').textContent = world.fullTitle;
      document.getElementById('world-banner-desc').textContent = world.desc;
      document.getElementById('world-banner-progress').textContent = `${wDone}/${wTotal}`;

      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      for (let id = world.range[0]; id <= world.range[1]; id++) {
        const meta = global.OSE.Levels.getLevelMeta(id);
        const record = data.levels[id];
        const unlocked = id <= (data.highestUnlocked || 1);
        const isCurrent = id === (data.highestUnlocked || 1);

        const card = document.createElement('button');
        card.className = 'level-card';
        if (record) card.classList.add('completed');
        else if (isCurrent) card.classList.add('current');
        if (!unlocked) card.classList.add('locked');

        const starsHtml = [1, 2, 3]
          .map((n) => `<svg viewBox="0 0 24 24" class="${record && record.stars >= n ? 'lit' : ''}"><path d="${STAR_PATH}"/></svg>`)
          .join('');

        const lockHtml = `<div class="level-lock-icon"><svg class="ico" viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>`;
        const dotHtml = meta.hasSpecial ? `<span class="level-mech-dot" style="background:${world.color};"></span>` : '';

        card.innerHTML =
          `${dotHtml}` +
          `<div class="level-num">${String(id).padStart(2, '0')}</div>` +
          `<div class="level-meta">${meta.cols}×${meta.rows} · ${meta.difficulty}</div>` +
          (unlocked ? `<div class="level-stars">${starsHtml}</div>` : lockHtml);

        if (unlocked) {
          card.addEventListener('click', () => {
            global.OSE.Audio.unlock();
            global.OSE.Audio.click();
            this.startLevel(id);
          });
        } else {
          card.addEventListener('click', () => {
            global.OSE.Audio.invalid();
            this.toast(`Clear Level ${id - 1} to unlock!`, 'warn');
          });
        }

        frag.appendChild(card);
      }
      grid.appendChild(frag);
    },

    // ---- Start Campaign Level / Daily Challenge ----
    startLevel(levelId) {
      const puzzle = global.OSE.Levels.getLevel(levelId);
      const world = global.OSE.Levels.getWorldForLevel(levelId);
      this.activeLevelId = levelId;
      this.activeIsDaily = false;

      document.getElementById('game-level-title').textContent = `Level ${String(levelId).padStart(2, '0')}`;
      document.getElementById('game-world-sub').textContent = `${world.name} · ${puzzle.cols}×${puzzle.rows} · ${puzzle.difficulty}`;

      this.showScreen('game');
      global.OSE.Game.loadPuzzle(puzzle, {
        isDaily: false,
        onComplete: (res) => this.handleLevelComplete(res)
      });
    },

    startDaily() {
      const puzzle = global.OSE.Daily.getTodayPuzzle();
      const status = global.OSE.Daily.getStatus();
      this.activeIsDaily = true;

      document.getElementById('game-level-title').textContent = 'Daily Challenge';
      document.getElementById('game-world-sub').textContent = `${status.dateKey} · ${puzzle.difficulty}`;

      this.showScreen('game');
      global.OSE.Game.loadPuzzle(puzzle, {
        isDaily: true,
        onComplete: (res) => this.handleDailyComplete(res)
      });
    },

    handleLevelComplete(res) {
      const outcome = global.OSE.Progression.recordLevelComplete(res.puzzle, res);
      this.showVictoryModal(res, outcome, false);
    },

    handleDailyComplete(res) {
      const outcome = global.OSE.Daily.recordComplete(res);
      this.showVictoryModal(res, outcome, true);
    },

    showVictoryModal(res, outcome, isDaily) {
      document.getElementById('victory-title').textContent = isDaily
        ? 'Daily Cleared!'
        : `Level ${String(res.puzzle.id).padStart(2, '0')} Cleared!`;

      const phrases = ['Good Escape!', 'Smart Path!', 'Flawless Stroke!'];
      document.getElementById('victory-sub').textContent = phrases[Math.max(0, outcome.stars - 1)];

      const starsWrap = document.getElementById('victory-stars');
      starsWrap.querySelectorAll('svg').forEach((s, i) => {
        s.classList.remove('lit', 'star-pop');
        void s.offsetWidth;
        if (i < outcome.stars) {
          s.classList.add('lit', 'star-pop');
        }
      });

      const reward = document.getElementById('victory-reward');
      if (outcome.hintsEarned > 0) {
        reward.textContent = `+${outcome.hintsEarned} Hint Credit${outcome.hintsEarned > 1 ? 's' : ''} Earned!`;
        reward.classList.remove('hidden');
      } else {
        reward.classList.add('hidden');
      }

      document.getElementById('v-time').textContent = global.OSE.Game.formatTime(res.timeMs);
      document.getElementById('v-moves').textContent = String(res.moves);
      document.getElementById('v-hints').textContent = String(res.hintsUsed);

      const nextBtn = document.getElementById('btn-victory-next');
      if (isDaily) {
        nextBtn.textContent = 'Play Campaign';
      } else if (res.puzzle.id >= global.OSE.Levels.TOTAL_LEVELS) {
        nextBtn.textContent = 'All Done! Home';
      } else {
        nextBtn.textContent = 'Next Level';
      }

      this.openModal('modal-victory');

      if (outcome.unlockedNewWorld) {
        setTimeout(() => {
          global.OSE.Audio.worldUnlock();
          this.toast(`Unlocked ${outcome.unlockedNewWorld.fullTitle}!`, 'gold');
        }, 700);
      }

      if (outcome.newlyUnlockedAchievements && outcome.newlyUnlockedAchievements.length > 0) {
        outcome.newlyUnlockedAchievements.forEach((a, idx) => {
          setTimeout(() => {
            this.toast(`Achievement: ${a.title}`, 'gold');
          }, 900 + idx * 1400);
        });
      }
    },

    // ---- Daily Screen ----
    refreshDailyScreen() {
      const s = global.OSE.Daily.getStatus();
      document.getElementById('daily-date-label').textContent = s.prettyDate;
      document.getElementById('daily-difficulty').textContent = s.difficulty;
      document.getElementById('daily-status').textContent = s.completed ? 'Completed' : 'Ready';
      document.getElementById('daily-best-time').textContent = s.bestTime ? global.OSE.Game.formatTime(s.bestTime) : '--:--';
      document.getElementById('daily-streak').textContent = `${s.streak} ${s.streak === 1 ? 'day' : 'days'}`;
      document.getElementById('btn-daily-play-label').textContent = s.completed ? 'Replay Today' : 'Start Challenge';
    },

    // ---- Achievements Screen ----
    renderAchievements() {
      const list = global.OSE.Progression.getAchievementList();
      const unlockedCount = list.filter((a) => a.unlocked).length;
      document.getElementById('ach-count-sub').textContent = `${unlockedCount} / ${list.length} Unlocked`;

      const container = document.getElementById('ach-list');
      container.innerHTML = '';
      list.forEach((a) => {
        const card = document.createElement('div');
        card.className = `ach-card${a.unlocked ? ' unlocked' : ''}`;
        card.innerHTML =
          `<div class="ach-icon">${achIconSvg(a.icon)}</div>` +
          `<div class="ach-body"><h4>${a.title}</h4><p>${a.desc}</p></div>` +
          `<div class="ach-status">${a.unlocked ? 'Unlocked' : 'Locked'}</div>`;
        container.appendChild(card);
      });
    },

    // ---- Gameplay Controls ----
    bindGameplayButtons() {
      document.getElementById('btn-game-home')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.showScreen('home');
      });

      document.getElementById('btn-game-pause')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        global.OSE.Game.setPaused(true);
        this.openModal('modal-pause');
      });

      document.getElementById('btn-undo')?.addEventListener('click', () => {
        global.OSE.Game.undo();
      });

      document.getElementById('btn-reset')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        if (global.OSE.Game.hasProgress()) {
          global.OSE.Game.setPaused(true);
          this.openConfirm(
            'Reset Level?',
            'Your current stroke progress on this puzzle will be cleared.',
            'Reset',
            () => {
              global.OSE.Game.setPaused(false);
              global.OSE.Game.reset();
            },
            () => {
              global.OSE.Game.setPaused(false);
            }
          );
        } else {
          global.OSE.Game.reset();
        }
      });

      document.getElementById('btn-hint')?.addEventListener('click', () => {
        global.OSE.Game.requestHint();
      });
    },

    // ---- Modals ----
    bindModals() {
      document.getElementById('btn-victory-next')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-victory');
        if (this.activeIsDaily) {
          const next = Math.min(global.OSE.Levels.TOTAL_LEVELS, global.OSE.Storage.get().highestUnlocked || 1);
          this.startLevel(next);
        } else if (this.activeLevelId < global.OSE.Levels.TOTAL_LEVELS) {
          this.startLevel(this.activeLevelId + 1);
        } else {
          this.showScreen('home');
        }
      });

      document.getElementById('btn-victory-replay')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-victory');
        if (this.activeIsDaily) this.startDaily();
        else this.startLevel(this.activeLevelId);
      });

      document.getElementById('btn-victory-home')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-victory');
        this.showScreen('home');
      });

      document.getElementById('btn-pause-resume')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-pause');
        global.OSE.Game.setPaused(false);
      });

      document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-pause');
        global.OSE.Game.setPaused(false);
        global.OSE.Game.reset();
      });

      document.getElementById('btn-pause-levels')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-pause');
        this.selectedWorldId = global.OSE.Levels.getWorldForLevel(this.activeLevelId).id;
        this.showScreen('levels');
      });

      document.getElementById('btn-pause-home')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-pause');
        this.showScreen('home');
      });

      document.getElementById('btn-confirm-yes')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        const cb = this.confirmCallback;
        this.confirmCallback = null;
        this.confirmCancelCallback = null;
        this.closeModal('modal-confirm');
        if (cb) cb();
      });

      document.getElementById('btn-confirm-no')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        const cb = this.confirmCancelCallback;
        this.confirmCallback = null;
        this.confirmCancelCallback = null;
        this.closeModal('modal-confirm');
        if (cb) cb();
      });

      document.getElementById('btn-info-close')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.closeModal('modal-info');
      });
    },

    openModal(id) {
      document.getElementById(id)?.classList.add('open');
    },

    closeModal(id) {
      document.getElementById(id)?.classList.remove('open');
    },

    closeAllModals() {
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
    },

    openConfirm(title, message, yesLabel, onYes, onCancel) {
      document.getElementById('confirm-title').textContent = title;
      document.getElementById('confirm-msg').textContent = message;
      document.getElementById('btn-confirm-yes').textContent = yesLabel || 'Confirm';
      this.confirmCallback = onYes || null;
      this.confirmCancelCallback = onCancel || null;
      this.openModal('modal-confirm');
    },

    openInfo(title, htmlBody) {
      document.getElementById('info-title').textContent = title;
      document.getElementById('info-body').innerHTML = htmlBody;
      this.openModal('modal-info');
    },

    // ---- Toasts ----
    toast(message, type = '') {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const t = document.createElement('div');
      t.className = `toast${type ? ' ' + type : ''}`;
      t.textContent = message;
      container.appendChild(t);
      setTimeout(() => {
        t.classList.add('leaving');
        setTimeout(() => t.remove(), 260);
      }, 2400);
    },

    // ---- Desktop Keyboard Shortcuts ----
    bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (this.currentScreen !== 'game') return;
        const k = e.key.toLowerCase();
        if (k === 'z') global.OSE.Game.undo();
        else if (k === 'h') global.OSE.Game.requestHint();
        else if (k === 'r') document.getElementById('btn-reset')?.click();
        else if (k === 'escape') {
          const pauseOpen = document.getElementById('modal-pause')?.classList.contains('open');
          if (pauseOpen) {
            this.closeModal('modal-pause');
            global.OSE.Game.setPaused(false);
          } else {
            document.getElementById('btn-game-pause')?.click();
          }
        }
      });
    },

    // ---- Android Back Button Support ----
    bindBackButton() {
      try {
        global.history.replaceState({ screen: 'home' }, '');
      } catch (_) {}
      window.addEventListener('popstate', () => {
        const openModal = document.querySelector('.modal-backdrop.open');
        if (openModal) {
          this.closeAllModals();
          if (this.currentScreen === 'game') global.OSE.Game.setPaused(false);
          return;
        }
        if (this.currentScreen !== 'home') {
          this.showScreen('home', false);
        }
      });
    },

    // ---- Offline PWA Service Worker ----
    registerServiceWorker() {
      if ('serviceWorker' in navigator && /^https?:/.test(global.location.protocol)) {
        navigator.serviceWorker.register('./service-worker.js').catch(() => {});
      }
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.App = App;

  document.addEventListener('DOMContentLoaded', () => App.init());
})(window);
