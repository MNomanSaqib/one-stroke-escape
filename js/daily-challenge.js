/* ==========================================================================
   ONE STROKE ESCAPE — Offline Daily Challenge System
   Uses local calendar date YYYY-MM-DD as a deterministic seed.
   ========================================================================== */
(function (global) {
  'use strict';

  function formatDateKey(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getYesterdayKey() {
    const dt = new Date();
    dt.setDate(dt.getDate() - 1);
    return formatDateKey(dt);
  }

  function formatPrettyDate(dateObj = new Date()) {
    try {
      return dateObj.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch (_) {
      return formatDateKey(dateObj);
    }
  }

  const DailyChallenge = {
    cachedDate: null,
    cachedPuzzle: null,

    getTodayKey() {
      return formatDateKey(new Date());
    },

    getTodayPuzzle() {
      const key = this.getTodayKey();
      if (this.cachedDate !== key || !this.cachedPuzzle) {
        this.cachedDate = key;
        this.cachedPuzzle = global.OSE.Generator.generateDaily(key);
      }
      return this.cachedPuzzle;
    },

    getStatus() {
      const data = global.OSE.Storage.get();
      const key = this.getTodayKey();
      const entry = (data.daily.history && data.daily.history[key]) || null;
      const yesterday = getYesterdayKey();
      const activeStreak =
        data.daily.lastCompletedDate === key || data.daily.lastCompletedDate === yesterday
          ? data.daily.streak || 0
          : 0;
      const puzzle = this.getTodayPuzzle();

      return {
        dateKey: key,
        prettyDate: formatPrettyDate(new Date()),
        difficulty: puzzle.difficulty,
        completed: !!entry,
        bestTime: entry ? entry.bestTime : null,
        stars: entry ? entry.stars : 0,
        streak: activeStreak
      };
    },

    recordComplete({ timeMs, moves, hintsUsed, undosUsed }) {
      const data = global.OSE.Storage.get();
      const key = this.getTodayKey();
      const puzzle = this.getTodayPuzzle();
      const stars = global.OSE.Progression.calculateStars(puzzle, timeMs, hintsUsed, undosUsed);
      const existing = data.daily.history[key];
      const isFirstClear = !existing;
      let hintsEarned = 0;

      if (!existing) {
        const yesterday = getYesterdayKey();
        if (data.daily.lastCompletedDate === yesterday) {
          data.daily.streak = (data.daily.streak || 0) + 1;
        } else {
          data.daily.streak = 1;
        }
        data.daily.lastCompletedDate = key;
        data.daily.history[key] = {
          completed: true,
          bestTime: timeMs,
          stars,
          completedAt: Date.now()
        };
        hintsEarned = 2;
        data.hints = Math.min(99, data.hints + hintsEarned);
      } else {
        existing.bestTime = Math.min(existing.bestTime || timeMs, timeMs);
        existing.stars = Math.max(existing.stars || 0, stars);
      }

      if (data.stats.quickestTimeMs === null || timeMs < data.stats.quickestTimeMs) {
        data.stats.quickestTimeMs = timeMs;
      }

      const newlyUnlockedAchievements = global.OSE.Progression.checkAchievements(data);
      global.OSE.Storage.save();

      return {
        stars,
        isFirstClear,
        hintsEarned,
        streak: data.daily.streak,
        newlyUnlockedAchievements
      };
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Daily = DailyChallenge;
})(window);
