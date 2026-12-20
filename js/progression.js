/* ==========================================================================
   ONE STROKE ESCAPE — Progression, Stars, Hint Economy & Achievements
   ========================================================================== */
(function (global) {
  'use strict';

  const ACHIEVEMENTS = [
    {
      id: 'first_escape',
      title: 'First Escape',
      desc: 'Complete your very first level.',
      icon: 'flag',
      check: (d) => Object.keys(d.levels).length >= 1
    },
    {
      id: 'quick_thinker',
      title: 'Quick Thinker',
      desc: 'Solve any level in under 10 seconds.',
      icon: 'zap',
      check: (d) => d.stats.quickestTimeMs !== null && d.stats.quickestTimeMs < 10000
    },
    {
      id: 'perfect_stroke',
      title: 'Perfect Stroke',
      desc: 'Complete a level with 3 stars and zero hints.',
      icon: 'star',
      check: (d) => Object.values(d.levels).some((l) => l.stars === 3)
    },
    {
      id: 'world_one',
      title: 'Beginner Mastered',
      desc: 'Complete all 20 levels in World 1.',
      icon: 'award',
      check: (d) => countRange(d, 1, 20) >= 20
    },
    {
      id: 'explorer_25',
      title: 'Puzzle Explorer',
      desc: 'Complete 25 campaign levels.',
      icon: 'compass',
      check: (d) => Object.keys(d.levels).length >= 25
    },
    {
      id: 'strategist_50',
      title: 'Rising Strategist',
      desc: 'Complete 50 campaign levels.',
      icon: 'layers',
      check: (d) => Object.keys(d.levels).length >= 50
    },
    {
      id: 'master_100',
      title: 'Master Mind',
      desc: 'Complete 100 campaign levels.',
      icon: 'cpu',
      check: (d) => Object.keys(d.levels).length >= 100
    },
    {
      id: 'legendary_300',
      title: 'Legendary',
      desc: 'Complete all 300 campaign levels!',
      icon: 'crown',
      check: (d) => Object.keys(d.levels).length >= 300
    },
    {
      id: 'daily_first',
      title: 'Daily Devotee',
      desc: 'Complete a Daily Challenge.',
      icon: 'calendar',
      check: (d) => Object.keys(d.daily.history || {}).length >= 1
    },
    {
      id: 'streak_7',
      title: 'Week Warrior',
      desc: 'Reach a 7-day Daily Challenge streak.',
      icon: 'flame',
      check: (d) => (d.daily.streak || 0) >= 7
    }
  ];

  function countRange(data, start, end) {
    let c = 0;
    for (let i = start; i <= end; i++) {
      if (data.levels[i]) c++;
    }
    return c;
  }

  const Progression = {
    ACHIEVEMENTS,

    calculateStars(puzzle, timeMs, hintsUsed, undosUsed) {
      if (hintsUsed >= 2) return 1;
      if (hintsUsed === 1) return 2;
      const timeSec = timeMs / 1000;
      const par = puzzle.parTime || 20;
      if (undosUsed <= 2 && timeSec <= par * 1.9) return 3;
      if (timeSec <= par * 3.0) return 2;
      return 2;
    },

    getCompletedCount() {
      const data = global.OSE.Storage.get();
      return Object.keys(data.levels).length;
    },

    getTotalStars() {
      const data = global.OSE.Storage.get();
      return Object.values(data.levels).reduce((sum, l) => sum + (l.stars || 0), 0);
    },

    getWorldCompletedCount(world) {
      const data = global.OSE.Storage.get();
      return countRange(data, world.range[0], world.range[1]);
    },

    getHints() {
      return global.OSE.Storage.get().hints;
    },

    useHint() {
      const data = global.OSE.Storage.get();
      if (data.hints <= 0) return false;
      data.hints -= 1;
      data.stats.totalHintsUsed += 1;
      global.OSE.Storage.save();
      return true;
    },

    addHints(amount) {
      const data = global.OSE.Storage.get();
      data.hints = Math.min(99, (data.hints || 0) + amount);
      global.OSE.Storage.save();
      return data.hints;
    },

    recordLevelComplete(puzzle, { timeMs, moves, hintsUsed, undosUsed }) {
      const data = global.OSE.Storage.get();
      const stars = this.calculateStars(puzzle, timeMs, hintsUsed, undosUsed);
      const isFirstClear = !data.levels[puzzle.id];
      const prev = data.levels[puzzle.id];
      const prevWorld = global.OSE.Levels.getWorldForLevel(data.highestUnlocked).id;

      if (!prev) {
        data.levels[puzzle.id] = {
          stars,
          bestTime: timeMs,
          bestMoves: moves,
          completedAt: Date.now()
        };
      } else {
        prev.stars = Math.max(prev.stars || 0, stars);
        prev.bestTime = Math.min(prev.bestTime || timeMs, timeMs);
        prev.bestMoves = Math.min(prev.bestMoves || moves, moves);
      }

      if (puzzle.id >= data.highestUnlocked && puzzle.id < global.OSE.Levels.TOTAL_LEVELS) {
        data.highestUnlocked = puzzle.id + 1;
      }

      data.stats.totalClears += 1;
      data.stats.totalMoves += moves;
      if (data.stats.quickestTimeMs === null || timeMs < data.stats.quickestTimeMs) {
        data.stats.quickestTimeMs = timeMs;
      }

      // Hint reward economy (no purchases needed!)
      let hintsEarned = 0;
      if (isFirstClear && (stars === 3 || Object.keys(data.levels).length % 3 === 0)) {
        hintsEarned = 1;
        data.hints = Math.min(99, data.hints + hintsEarned);
      }

      const newWorldObj = global.OSE.Levels.getWorldForLevel(data.highestUnlocked);
      const unlockedNewWorld = newWorldObj.id > prevWorld ? newWorldObj : null;

      const newlyUnlockedAchievements = this.checkAchievements(data);
      global.OSE.Storage.save();

      return {
        stars,
        isFirstClear,
        hintsEarned,
        unlockedNewWorld,
        newlyUnlockedAchievements
      };
    },

    checkAchievements(data) {
      const target = data || global.OSE.Storage.get();
      const unlocked = [];
      for (const a of ACHIEVEMENTS) {
        if (!target.achievements[a.id] && a.check(target)) {
          target.achievements[a.id] = Date.now();
          unlocked.push(a);
        }
      }
      return unlocked;
    },

    getAchievementList() {
      const data = global.OSE.Storage.get();
      return ACHIEVEMENTS.map((a) => ({
        id: a.id,
        title: a.title,
        desc: a.desc,
        icon: a.icon,
        unlocked: !!data.achievements[a.id],
        unlockedAt: data.achievements[a.id] || null
      }));
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Progression = Progression;
})(window);
