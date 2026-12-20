/* ==========================================================================
   ONE STROKE ESCAPE — Level & World Manager (5 Worlds, 300 Levels)
   ========================================================================== */
(function (global) {
  'use strict';

  const WORLDS = [
    {
      id: 1,
      name: 'Beginner',
      fullTitle: 'World 1: Beginner',
      range: [1, 20],
      color: '#10f0a0',
      desc: 'Small grids, clean paths, and core one-stroke rules.'
    },
    {
      id: 2,
      name: 'Thinker',
      fullTitle: 'World 2: Thinker',
      range: [21, 50],
      color: '#00e5ff',
      desc: 'Larger grids and ordered purple checkpoints.'
    },
    {
      id: 3,
      name: 'Strategist',
      fullTitle: 'World 3: Strategist',
      range: [51, 100],
      color: '#38bdf8',
      desc: 'Blocked paths, one-way arrows, and portal jumps.'
    },
    {
      id: 4,
      name: 'Master',
      fullTitle: 'World 4: Master',
      range: [101, 200],
      color: '#a855f7',
      desc: 'Color gates and demanding multi-mechanic grids.'
    },
    {
      id: 5,
      name: 'Legend',
      fullTitle: 'World 5: Legend',
      range: [201, 300],
      color: '#f472b6',
      desc: 'Fragile countdown paths and elite logical puzzles.'
    }
  ];

  const TOTAL_LEVELS = 300;
  const cache = new Map();

  const LevelManager = {
    TOTAL_LEVELS,
    WORLDS,

    getWorlds() {
      return WORLDS;
    },

    getWorldById(worldId) {
      return WORLDS.find((w) => w.id === worldId) || WORLDS[0];
    },

    getWorldForLevel(levelId) {
      return WORLDS.find((w) => levelId >= w.range[0] && levelId <= w.range[1]) || WORLDS[0];
    },

    getLevel(levelId) {
      const id = Math.max(1, Math.min(TOTAL_LEVELS, Number(levelId) || 1));
      if (!cache.has(id)) {
        cache.set(id, global.OSE.Generator.generateLevel(id));
      }
      return cache.get(id);
    },

    getLevelMeta(levelId) {
      const cfg = global.OSE.Generator.getConfigForLevel(levelId);
      const world = this.getWorldForLevel(levelId);
      return {
        id: levelId,
        world,
        cols: cfg.cols,
        rows: cfg.rows,
        difficulty: cfg.difficulty,
        hasSpecial:
          cfg.checkpoints > 0 ||
          cfg.blocked > 0 ||
          cfg.oneWay > 0 ||
          cfg.portals > 0 ||
          cfg.gates > 0 ||
          cfg.fragile > 0
      };
    },

    runFullVerification() {
      const Validator = global.OSE.Validator;
      const Generator = global.OSE.Generator;
      const t0 = performance.now();
      let passed = 0;
      const failures = [];
      const mechCounts = { checkpoint: 0, blocked: 0, oneWay: 0, portal: 0, colorGate: 0, fragile: 0 };

      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const p = this.getLevel(i);
        const res = Validator.validatePuzzle(p);
        if (res.valid) {
          passed++;
          (p.mechanics || []).forEach((m) => {
            if (mechCounts[m] !== undefined) mechCounts[m]++;
          });
        } else {
          failures.push({ id: i, errors: res.errors });
        }
      }

      // Also verify 14 consecutive daily challenges
      let dailyPassed = 0;
      const base = new Date();
      for (let d = 0; d < 14; d++) {
        const dt = new Date(base.getTime() + d * 86400000);
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        const dp = Generator.generateDaily(key);
        const v = Validator.validatePuzzle(dp);
        if (v.valid) dailyPassed++;
        else failures.push({ id: `daily_${key}`, errors: v.errors });
      }

      const elapsed = Math.round(performance.now() - t0);
      return {
        total: TOTAL_LEVELS,
        passed,
        dailyPassed,
        dailyTotal: 14,
        failures,
        mechCounts,
        elapsedMs: elapsed
      };
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Levels = LevelManager;
})(window);
