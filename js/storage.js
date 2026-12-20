/* ==========================================================================
   ONE STROKE ESCAPE — Local Persistence Layer
   Safe LocalStorage wrapper with in-memory fallback (works 100% offline).
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'one_stroke_escape_v1';
  const memoryFallback = {};

  const DEFAULT_DATA = {
    version: 1,
    highestUnlocked: 1,
    levels: {}, // { [levelId]: { stars: 1..3, bestTime: ms, bestMoves: n, completedAt: ts } }
    hints: 6,
    achievements: {}, // { [id]: unlockedTimestamp }
    tutorialCompleted: false,
    daily: {
      streak: 0,
      lastCompletedDate: null,
      history: {} // { 'YYYY-MM-DD': { bestTime: ms, stars: n, completed: true } }
    },
    stats: {
      totalClears: 0,
      totalHintsUsed: 0,
      totalMoves: 0,
      quickestTimeMs: null
    },
    settings: {
      sound: true,
      music: false,
      vibration: true,
      handedness: 'right', // 'left' | 'right'
      reducedAnimations: false
    }
  };

  let cache = null;

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDefaults(target, defaults) {
    const out = deepClone(defaults);
    if (!target || typeof target !== 'object') return out;
    for (const key of Object.keys(target)) {
      if (
        target[key] &&
        typeof target[key] === 'object' &&
        !Array.isArray(target[key]) &&
        defaults[key] &&
        typeof defaults[key] === 'object'
      ) {
        out[key] = Object.assign({}, defaults[key], target[key]);
        if (key === 'daily' && target.daily && target.daily.history) {
          out.daily.history = deepClone(target.daily.history);
        }
      } else {
        out[key] = target[key];
      }
    }
    return out;
  }

  function storageAvailable() {
    try {
      const test = '__ose_test__';
      global.localStorage.setItem(test, '1');
      global.localStorage.removeItem(test);
      return true;
    } catch (_) {
      return false;
    }
  }

  const hasLS = storageAvailable();

  const Storage = {
    load() {
      if (cache) return cache;
      try {
        const raw = hasLS ? global.localStorage.getItem(STORAGE_KEY) : memoryFallback[STORAGE_KEY];
        if (raw) {
          cache = mergeDefaults(JSON.parse(raw), DEFAULT_DATA);
        } else {
          cache = deepClone(DEFAULT_DATA);
        }
      } catch (_) {
        cache = deepClone(DEFAULT_DATA);
      }
      return cache;
    },

    save() {
      if (!cache) this.load();
      try {
        const raw = JSON.stringify(cache);
        if (hasLS) {
          global.localStorage.setItem(STORAGE_KEY, raw);
        } else {
          memoryFallback[STORAGE_KEY] = raw;
        }
        return true;
      } catch (_) {
        return false;
      }
    },

    get() {
      return this.load();
    },

    resetProgress() {
      const prevSettings = deepClone(this.load().settings);
      cache = deepClone(DEFAULT_DATA);
      cache.settings = prevSettings;
      this.save();
      return cache;
    },

    isPersistent() {
      return hasLS;
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Storage = Storage;
})(window);
