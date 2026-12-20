/* ==========================================================================
   ONE STROKE ESCAPE — Deterministic Seeded Puzzle Generator
   - 20 curated beginner levels + dedicated mechanic tutorial levels
   - Validated procedural Hamiltonian-path generator for Levels 1–300
   - Deterministic date-seeded Daily Challenge generator
   Works in both Browser (window.OSE) and Node.js (module.exports) for QA!
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./puzzle-validator.js'));
  } else {
    root.OSE = root.OSE || {};
    root.OSE.Generator = factory(root.OSE.Validator);
  }
})(typeof window !== 'undefined' ? window : this, function (Validator) {
  'use strict';

  // FNV-1a 32-bit string hash for deterministic seeds
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // Fast deterministic PRNG (Mulberry32)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // Helper to build a handcrafted puzzle cleanly from coordinates & edge list
  function makeHandcrafted(def) {
    const nodes = def.coords.map((c, idx) => {
      const n = { id: idx, x: c[0], y: c[1] };
      if (def.checkpoints && def.checkpoints[idx]) n.checkpoint = def.checkpoints[idx];
      if (def.portals && def.portals[idx] !== undefined) n.portalPair = def.portals[idx];
      return n;
    });

    const edges = [];
    const seen = new Set();
    const addEdge = (from, to, extra) => {
      const k = Validator.edgeKey(from, to);
      if (seen.has(k)) return;
      seen.add(k);
      edges.push(Object.assign({ from, to }, extra || {}));
    };

    (def.edges || []).forEach((e) => {
      if (Array.isArray(e)) addEdge(e[0], e[1], e[2]);
      else addEdge(e.from, e.to, e);
    });

    // Ensure solution non-portal edges exist
    if (Array.isArray(def.solution)) {
      for (let i = 0; i < def.solution.length - 1; i++) {
        const a = def.solution[i];
        const b = def.solution[i + 1];
        if (def.portals && def.portals[a] === b) continue;
        addEdge(a, b);
      }
    }

    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    const cols = Math.max(...xs) + 1;
    const rows = Math.max(...ys) + 1;

    return {
      id: def.id,
      title: def.title || `Level ${String(def.id).padStart(2, '0')}`,
      world: def.world || 1,
      cols,
      rows,
      nodes,
      edges,
      start: def.start,
      end: def.end,
      difficulty: def.difficulty || 'Easy',
      tip: def.tip || null,
      parTime: def.parTime || Math.max(8, nodes.length * 2.2),
      mechanics: def.mechanics || [],
      _solution: def.solution ? def.solution.slice() : null
    };
  }

  // --------------------------------------------------------------------------
  // CURATED HANDCRAFTED LEVELS (World 1: 1–20 + Mechanic Intros)
  // --------------------------------------------------------------------------
  const CURATED_SPECS = [
    // Level 1: 2x2 intro
    {
      id: 1, world: 1, difficulty: 'Easy', parTime: 8,
      tip: 'Drag from the green node through every dot to reach the purple target.',
      coords: [[0, 1], [0, 0], [1, 0], [1, 1]],
      edges: [[0, 1], [1, 2], [2, 3]],
      solution: [0, 1, 2, 3]
    },
    // Level 2: 2x2 with diagonal decoy
    {
      id: 2, world: 1, difficulty: 'Easy', parTime: 9,
      tip: 'Every dot must be visited once — avoid taking the shortcut early.',
      coords: [[0, 0], [1, 0], [0, 1], [1, 1]],
      edges: [[0, 1], [1, 3], [3, 2], [2, 0], [0, 3]],
      solution: [0, 1, 3, 2]
    },
    // Level 3: 3x2 grid
    {
      id: 3, world: 1, difficulty: 'Easy', parTime: 10,
      coords: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
      edges: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5]],
      solution: [0, 3, 4, 1, 2, 5]
    },
    // Level 4: L-fold house shape (inspired by reference image!)
    {
      id: 4, world: 1, difficulty: 'Easy', parTime: 11,
      coords: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [1, 3]],
      edges: [[0, 1], [0, 3], [1, 4], [3, 5], [5, 4], [2, 3], [2, 4], [0, 2]],
      solution: [5, 3, 0, 1, 4, 2]
    },
    // Level 5: 3x2 zigzag
    {
      id: 5, world: 1, difficulty: 'Easy', parTime: 12,
      coords: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
      edges: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [0, 4], [1, 5]],
      solution: [3, 0, 1, 4, 5, 2]
    },
    // Level 6: 3x2 + bottom nose (7 nodes)
    {
      id: 6, world: 1, difficulty: 'Easy', parTime: 14,
      coords: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
      edges: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 6], [5, 6]],
      solution: [0, 3, 6, 5, 4, 1, 2]
    },
    // Level 7: Crown shape (7 nodes)
    {
      id: 7, world: 1, difficulty: 'Easy', parTime: 15,
      coords: [[0, 2], [1, 2], [2, 2], [0, 1], [1, 1], [2, 1], [1, 0]],
      edges: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 6], [5, 6]],
      solution: [0, 1, 2, 5, 4, 3, 6]
    },
    // Level 8: Hourglass / Bowtie (7 nodes)
    {
      id: 8, world: 1, difficulty: 'Easy', parTime: 16,
      coords: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]],
      edges: [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6], [0, 3], [1, 3], [3, 5], [3, 6]],
      solution: [0, 2, 5, 6, 4, 1, 3]
    },
    // Level 9: 3x3 snake intro (9 nodes)
    {
      id: 9, world: 1, difficulty: 'Easy', parTime: 18,
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]],
      solution: [0, 1, 2, 5, 4, 3, 6, 7, 8]
    },
    // Level 10: 3x3 spiral
    {
      id: 10, world: 1, difficulty: 'Easy', parTime: 20,
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]],
      solution: [6, 3, 0, 1, 2, 5, 8, 7, 4]
    },
    // Level 11: 3x3 with central hole + peak (8 nodes)
    {
      id: 11, world: 1, difficulty: 'Easy', parTime: 18,
      coords: [[0,1],[1,1],[2,1],[0,2],[2,2],[0,3],[1,3],[2,3]],
      edges: [[0,1],[1,2],[0,3],[2,4],[3,5],[4,7],[5,6],[6,7],[1,3],[1,4],[3,6],[4,6]],
      solution: [1, 0, 3, 5, 6, 7, 4, 2]
    },
    // Level 12: 3x3 diagonal twists
    {
      id: 12, world: 1, difficulty: 'Easy', parTime: 20,
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[0,4],[4,8]],
      solution: [0, 3, 6, 7, 8, 5, 4, 1, 2]
    },
    // Level 13: Diamond lattice (9 nodes)
    {
      id: 13, world: 1, difficulty: 'Easy', parTime: 22,
      coords: [[1,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2],[1,3],[2,3]],
      edges: [[0,1],[0,2],[0,3],[1,2],[2,3],[1,4],[2,5],[3,6],[4,5],[5,6],[4,7],[5,7],[6,8],[7,8]],
      solution: [0, 1, 4, 5, 2, 3, 6, 8, 7]
    },
    // Level 14: 3x3 corner trap
    {
      id: 14, world: 1, difficulty: 'Easy', parTime: 22,
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[1,3],[5,7]],
      solution: [2, 1, 0, 3, 6, 7, 4, 5, 8]
    },
    // Level 15: 3x3 cross hub
    {
      id: 15, world: 1, difficulty: 'Medium', parTime: 24,
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[0,4],[2,4],[6,4],[8,4]],
      solution: [6, 3, 0, 4, 1, 2, 5, 8, 7]
    },
    // Level 16: Introduce Checkpoint 1!
    {
      id: 16, world: 1, difficulty: 'Easy', parTime: 18,
      mechanics: ['checkpoint'],
      tip: 'Purple numbered nodes are checkpoints — visit them in order!',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]],
      checkpoints: { 4: 1 },
      solution: [0, 3, 6, 7, 4, 1, 2, 5, 8]
    },
    // Level 17: Checkpoint in a corner
    {
      id: 17, world: 1, difficulty: 'Easy', parTime: 20,
      mechanics: ['checkpoint'],
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[1,5]],
      checkpoints: { 2: 1 },
      solution: [6, 7, 8, 5, 2, 1, 0, 3, 4]
    },
    // Level 18: 2 Checkpoints intro
    {
      id: 18, world: 1, difficulty: 'Medium', parTime: 22,
      mechanics: ['checkpoint'],
      tip: 'Visit Checkpoint 1 before Checkpoint 2!',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]],
      checkpoints: { 3: 1, 5: 2 },
      solution: [0, 1, 4, 3, 6, 7, 8, 5, 2]
    },
    // Level 19: 3x4 intro (10 nodes, sculpted)
    {
      id: 19, world: 1, difficulty: 'Medium', parTime: 25,
      mechanics: ['checkpoint'],
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2],[1,3]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[6,9],[7,9],[8,9]],
      checkpoints: { 4: 1 },
      solution: [0, 1, 2, 5, 4, 3, 6, 9, 8, 7]
    },
    // Level 20: World 1 Finale (3x4 full 11-node)
    {
      id: 20, world: 1, difficulty: 'Medium', parTime: 28,
      mechanics: ['checkpoint'],
      tip: 'World 1 Finale! Plan both checkpoints carefully.',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2],[0,3],[2,3]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[6,9],[8,10],[7,9],[7,10]],
      checkpoints: { 3: 1, 4: 2 },
      solution: [9, 6, 3, 0, 1, 2, 5, 4, 7, 8, 10]
    }
  ];

  // Mechanic Introduction Levels (World 2, 3, 4, 5 openers)
  const MECHANIC_INTROS = {
    // World 2 opener: ordered checkpoints
    21: {
      id: 21, world: 2, difficulty: 'Medium', parTime: 26,
      mechanics: ['checkpoint'],
      tip: 'World 2: Thinker — Follow checkpoints 1 → 2 in exact order.',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2],[0,3],[1,3],[2,3]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],[6,9],[7,10],[8,11],[9,10],[10,11]],
      checkpoints: { 1: 1, 7: 2 },
      solution: [0, 3, 4, 1, 2, 5, 8, 7, 6, 9, 10, 11]
    },
    // World 3 opener: blocked edge
    51: {
      id: 51, world: 3, difficulty: 'Medium', parTime: 28,
      mechanics: ['blocked'],
      tip: 'World 3: Strategist — Dashed red edges are blocked and cannot be crossed.',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [
        [0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8],
        [0,4,{blocked:true}],[4,8,{blocked:true}]
      ],
      solution: [0, 1, 2, 5, 4, 3, 6, 7, 8]
    },
    // One-way path intro
    61: {
      id: 61, world: 3, difficulty: 'Medium', parTime: 28,
      mechanics: ['oneWay'],
      tip: 'Blue chevron edges are one-way — follow the arrow direction.',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [
        [0,1,{oneWay:true}],[1,2],[0,3],[1,4],[2,5,{oneWay:true}],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]
      ],
      solution: [0, 1, 2, 5, 4, 3, 6, 7, 8]
    },
    // Portal pair intro
    76: {
      id: 76, world: 3, difficulty: 'Medium', parTime: 30,
      mechanics: ['portal'],
      tip: 'Step into a glowing magenta portal to warp straight to its twin!',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [[0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]],
      portals: { 2: 6, 6: 2 },
      solution: [0, 3, 4, 1, 2, 6, 7, 8, 5]
    },
    // World 4 opener: color gate intro
    101: {
      id: 101, world: 4, difficulty: 'Hard', parTime: 32,
      mechanics: ['checkpoint', 'colorGate'],
      tip: 'World 4: Master — Orange dashed gates unlock after visiting their matching checkpoint!',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [
        [0,1],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],
        [7,8,{gateCheckpoint:1}]
      ],
      checkpoints: { 2: 1 },
      solution: [0, 1, 2, 5, 4, 3, 6, 7, 8]
    },
    // World 5 opener: fragile path intro
    201: {
      id: 201, world: 5, difficulty: 'Expert', parTime: 35,
      mechanics: ['fragile'],
      tip: 'World 5: Legend — Amber dashed fragile paths must be crossed before their step limit!',
      coords: [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
      edges: [
        [0,1,{fragileMaxStep:2}],[1,2],[0,3],[1,4],[2,5],[3,4],[4,5],[3,6],[4,7],[5,8],[6,7],[7,8]
      ],
      solution: [0, 1, 2, 5, 4, 3, 6, 7, 8]
    }
  };

  // --------------------------------------------------------------------------
  // PROCEDURAL HAMILTONIAN PATH GENERATOR
  // --------------------------------------------------------------------------
  function getWorldForLevel(levelId) {
    if (levelId <= 20) return 1;
    if (levelId <= 50) return 2;
    if (levelId <= 100) return 3;
    if (levelId <= 200) return 4;
    return 5;
  }

  function getConfigForLevel(levelId) {
    const world = getWorldForLevel(levelId);
    if (world === 1) {
      return { world, cols: 3, rows: 3, holes: 0, checkpoints: levelId >= 16 ? 1 : 0, blocked: 0, oneWay: 0, portals: 0, gates: 0, fragile: 0, extraEdges: 0.35, difficulty: 'Easy' };
    }
    if (world === 2) {
      const t = (levelId - 21) / 29;
      return {
        world,
        cols: t < 0.45 ? 3 : 4,
        rows: t < 0.2 ? 3 : 4,
        holes: t < 0.2 ? 0 : (levelId % 3 === 0 ? 1 : 0),
        checkpoints: levelId >= 35 ? 2 : 1,
        blocked: levelId >= 40 ? 1 : 0,
        oneWay: 0,
        portals: 0,
        gates: 0,
        fragile: 0,
        extraEdges: 0.32,
        difficulty: t < 0.5 ? 'Easy' : 'Medium'
      };
    }
    if (world === 3) {
      const t = (levelId - 51) / 49;
      return {
        world,
        cols: t < 0.65 ? 4 : 4,
        rows: t < 0.45 ? 4 : 5,
        holes: levelId % 2 === 0 ? 1 : (levelId % 5 === 0 ? 2 : 0),
        checkpoints: levelId % 3 === 0 ? 2 : 1,
        blocked: 1 + (t > 0.5 ? 1 : 0),
        oneWay: levelId >= 61 ? (t > 0.6 ? 2 : 1) : 0,
        portals: levelId >= 76 && levelId % 4 === 0 ? 1 : 0,
        gates: 0,
        fragile: 0,
        extraEdges: 0.38,
        difficulty: t < 0.5 ? 'Medium' : 'Hard'
      };
    }
    if (world === 4) {
      const t = (levelId - 101) / 99;
      return {
        world,
        cols: t < 0.5 ? 4 : 5,
        rows: 5,
        holes: (levelId % 3) + (t > 0.5 ? 1 : 0),
        checkpoints: t > 0.4 ? 3 : 2,
        blocked: 2,
        oneWay: t > 0.3 ? 2 : 1,
        portals: levelId % 3 === 1 ? 1 : 0,
        gates: levelId % 2 === 0 ? 1 : 0,
        fragile: 0,
        extraEdges: 0.36,
        difficulty: t < 0.5 ? 'Hard' : 'Expert'
      };
    }
    // World 5: Legend (201–300)
    const t = (levelId - 201) / 99;
    return {
      world,
      cols: 5,
      rows: t < 0.55 ? 5 : 6,
      holes: (levelId % 4) + (t > 0.5 ? 2 : 1),
      checkpoints: t > 0.4 ? 3 : 2,
      blocked: 2 + (t > 0.6 ? 1 : 0),
      oneWay: 2,
      portals: levelId % 2 === 0 ? 1 : 0,
      gates: levelId % 3 !== 0 ? 1 : 0,
      fragile: levelId % 2 === 1 ? 1 : 0,
      extraEdges: 0.4,
      difficulty: 'Expert'
    };
  }

  /**
   * Generates a connected grid graph with optional holes and finds a valid
   * winding Hamiltonian path covering 100% of active nodes.
   */
  function buildGridAndPath(cols, rows, holeCount, rng) {
    // 1. Construct base snake Hamiltonian path over the full cols x rows grid
    // We can randomly choose horizontal or vertical snake & flip orientation
    const horiz = rng() < 0.5;
    const revX = rng() < 0.5;
    const revY = rng() < 0.5;

    const gridOrder = [];
    if (horiz) {
      for (let r = 0; r < rows; r++) {
        const y = revY ? rows - 1 - r : r;
        const leftToRight = (r % 2 === 0) !== revX;
        for (let c = 0; c < cols; c++) {
          const x = leftToRight ? c : cols - 1 - c;
          gridOrder.push({ x, y });
        }
      }
    } else {
      for (let c = 0; c < cols; c++) {
        const x = revX ? cols - 1 - c : c;
        const topToBottom = (c % 2 === 0) !== revY;
        for (let r = 0; r < rows; r++) {
          const y = topToBottom ? r : rows - 1 - r;
          gridOrder.push({ x, y });
        }
      }
    }

    // 2. Carve organic holes ONLY by shortening endpoints or bypassing corners?
    // Even better: run randomized DFS with backtracking from a random start on a hole-carved grid
    const coordKey = (x, y) => `${x},${y}`;
    const targetCount = cols * rows - Math.min(holeCount, Math.max(0, cols * rows - 6));

    // Try carving holes & finding Hamiltonian path quickly
    for (let attempt = 0; attempt < 18; attempt++) {
      const removed = new Set();
      if (holeCount > 0) {
        const candidates = [];
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) candidates.push({ x, y });
        }
        shuffle(candidates, rng);
        for (let i = 0; i < candidates.length && removed.size < (cols * rows - targetCount); i++) {
          removed.add(coordKey(candidates[i].x, candidates[i].y));
        }
      }

      const nodes = [];
      const posMap = new Map();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (removed.has(coordKey(x, y))) continue;
          const id = nodes.length;
          nodes.push({ id, x, y });
          posMap.set(coordKey(x, y), id);
        }
      }
      if (nodes.length < 5) continue;

      const adj = nodes.map(() => []);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const n of nodes) {
        for (const [dx, dy] of dirs) {
          const nid = posMap.get(coordKey(n.x + dx, n.y + dy));
          if (nid !== undefined) adj[n.id].push(nid);
        }
      }

      // Quick connectivity + degree check
      if (adj.some((a) => a.length === 0)) continue;
      if (adj.filter((a) => a.length === 1).length > 2) continue;

      // Pick start (prefer degree-1 node if present, else random)
      const deg1 = nodes.filter((n) => adj[n.id].length === 1);
      const startId = deg1.length > 0 ? deg1[0].id : Math.floor(rng() * nodes.length);

      // Randomized Warnsdorff DFS to produce a winding, organic Hamiltonian path
      const visited = new Uint8Array(nodes.length);
      const path = [startId];
      visited[startId] = 1;
      let ops = 0;
      const maxOps = 1800;

      function dfs(u) {
        ops++;
        if (ops > maxOps) return false;
        if (path.length === nodes.length) return true;
        const nexts = adj[u].filter((v) => !visited[v]);
        if (nexts.length === 0) return false;
        // Random jitter + Warnsdorff degree
        nexts.sort((a, b) => {
          const da = adj[a].reduce((s, w) => s + (visited[w] ? 0 : 1), 0);
          const db = adj[b].reduce((s, w) => s + (visited[w] ? 0 : 1), 0);
          if (da !== db) return da - db;
          return rng() - 0.5;
        });
        for (const v of nexts) {
          visited[v] = 1;
          path.push(v);
          if (dfs(v)) return true;
          path.pop();
          visited[v] = 0;
        }
        return false;
      }

      if (dfs(startId)) {
        return { nodes, posMap, path };
      }
    }

    // Guaranteed fallback: the snake Hamiltonian path (100% succeeds every time)
    if (rng() < 0.5) gridOrder.reverse();
    const nodes = gridOrder.map((p, idx) => ({ id: idx, x: p.x, y: p.y }));
    const posMap = new Map();
    nodes.forEach((n) => posMap.set(`${n.x},${n.y}`, n.id));
    const path = nodes.map((n) => n.id);
    return { nodes, posMap, path };
  }

  function generateProcedural(seedKey, id, cfg, meta = {}) {
    for (let retry = 0; retry < 12; retry++) {
      const rng = mulberry32(hashSeed(`${seedKey}_r${retry}`));
      const { nodes, posMap, path } = buildGridAndPath(cfg.cols, cfg.rows, cfg.holes, rng);
      const start = path[0];
      const end = path[path.length - 1];
      const nCount = nodes.length;

      const solEdgeKeys = new Set();
      for (let i = 0; i < path.length - 1; i++) {
        solEdgeKeys.add(Validator.edgeKey(path[i], path[i + 1]));
      }

      // Collect all possible grid-adjacent decoy edges
      const decoyCandidates = [];
      const seenAll = new Set(solEdgeKeys);
      const dirs = [[1, 0], [0, 1]];
      for (const n of nodes) {
        for (const [dx, dy] of dirs) {
          const nid = posMap.get(`${n.x + dx},${n.y + dy}`);
          if (nid === undefined) continue;
          const k = Validator.edgeKey(n.id, nid);
          if (!seenAll.has(k)) {
            seenAll.add(k);
            decoyCandidates.push([n.id, nid]);
          }
        }
      }
      // Also allow occasional crisp diagonal decoys on larger grids
      if (cfg.world >= 3 && rng() < 0.55) {
        const dDirs = [[1, 1], [1, -1]];
        for (const n of nodes) {
          if (rng() > 0.25) continue;
          const [dx, dy] = dDirs[Math.floor(rng() * dDirs.length)];
          const nid = posMap.get(`${n.x + dx},${n.y + dy}`);
          if (nid === undefined) continue;
          const k = Validator.edgeKey(n.id, nid);
          if (!seenAll.has(k)) {
            seenAll.add(k);
            decoyCandidates.push([n.id, nid]);
          }
        }
      }
      shuffle(decoyCandidates, rng);

      const usedMechanics = new Set();

      // Place optional portal pair across two consecutive solution nodes (removing their physical edge)
      let portalEdgeKey = null;
      const portalIndices = new Set();
      if (cfg.portals > 0 && nCount >= 8) {
        // Choose a non-start, non-end consecutive pair in the middle of the path
        const candidates = [];
        for (let i = 2; i < path.length - 3; i++) {
          const a = nodes[path[i]];
          const b = nodes[path[i + 1]];
          // Swap visual positions? No, even cleaner: pick any pair & connect them as a warp jump
          candidates.push(i);
        }
        if (candidates.length > 0) {
          const pIdx = candidates[Math.floor(rng() * candidates.length)];
          const a = path[pIdx];
          const b = path[pIdx + 1];
          nodes[a].portalPair = b;
          nodes[b].portalPair = a;
          portalEdgeKey = Validator.edgeKey(a, b);
          portalIndices.add(pIdx);
          portalIndices.add(pIdx + 1);
          usedMechanics.add('portal');
        }
      }

      // Place ordered checkpoints strictly in ascending path order
      const cpIndices = [];
      if (cfg.checkpoints > 0 && nCount >= 6) {
        const count = Math.min(cfg.checkpoints, Math.floor((nCount - 3) / 3));
        for (let k = 1; k <= count; k++) {
          let idx = Math.floor((k / (count + 1)) * (path.length - 2)) + 1;
          // Avoid portal entry/exit nodes to keep portal rules ultra clear
          while (portalIndices.has(idx) && idx < path.length - 2) idx++;
          if (idx > 0 && idx < path.length - 1 && !cpIndices.includes(idx) && !portalIndices.has(idx)) {
            cpIndices.push(idx);
          }
        }
        cpIndices.sort((a, b) => a - b);
        cpIndices.forEach((pIdx, i) => {
          nodes[path[pIdx]].checkpoint = i + 1;
        });
        if (cpIndices.length > 0) usedMechanics.add('checkpoint');
      }

      // Build solution edges (skipping portal jump edge)
      const edges = [];
      const solEdgeIdxMap = new Map();
      let stepCounter = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const k = Validator.edgeKey(a, b);
        if (k === portalEdgeKey) continue;
        stepCounter++;
        solEdgeIdxMap.set(i, edges.length);
        edges.push({ from: a, to: b, _solIndex: i, _step: stepCounter });
      }

      // Apply one-way arrows on some solution edges (strictly oriented along path!)
      if (cfg.oneWay > 0 && edges.length >= 4) {
        const pick = edges.slice(1, edges.length - 1);
        shuffle(pick, rng);
        let placed = 0;
        for (const e of pick) {
          if (placed >= cfg.oneWay) break;
          e.oneWay = true;
          placed++;
          usedMechanics.add('oneWay');
        }
      }

      // Apply color gate on a solution edge AFTER checkpoint 1
      if (cfg.gates > 0 && cpIndices.length >= 1) {
        const firstCpIdx = cpIndices[0];
        const eligible = edges.filter((e) => e._solIndex > firstCpIdx && !e.oneWay);
        if (eligible.length > 0) {
          const targetEdge = eligible[Math.floor(rng() * eligible.length)];
          targetEdge.gateCheckpoint = 1;
          usedMechanics.add('colorGate');
        }
      }

      // Apply fragile edge with a fair, solvable step deadline
      if (cfg.fragile > 0) {
        const eligible = edges.filter((e) => !e.gateCheckpoint && e._step >= 2 && e._step <= Math.ceil(stepCounter * 0.65));
        if (eligible.length > 0) {
          const targetEdge = eligible[Math.floor(rng() * eligible.length)];
          targetEdge.fragileMaxStep = targetEdge._step + (cfg.world >= 5 ? 1 : 2);
          usedMechanics.add('fragile');
        }
      }

      // Clean temporary tags from solution edges
      edges.forEach((e) => {
        delete e._solIndex;
        delete e._step;
      });

      // Add extra valid decoy edges
      const extraCount = Math.max(1, Math.floor(decoyCandidates.length * cfg.extraEdges));
      let blockedPlaced = 0;
      for (let i = 0; i < decoyCandidates.length; i++) {
        const [a, b] = decoyCandidates[i];
        const k = Validator.edgeKey(a, b);
        if (k === portalEdgeKey) continue;
        if (i < extraCount) {
          edges.push({ from: a, to: b });
        } else if (blockedPlaced < cfg.blocked) {
          edges.push({ from: a, to: b, blocked: true });
          blockedPlaced++;
          usedMechanics.add('blocked');
        }
      }

      const puzzle = {
        id,
        title: meta.title || `Level ${String(id).padStart(2, '0')}`,
        world: cfg.world,
        cols: cfg.cols,
        rows: cfg.rows,
        nodes,
        edges,
        start,
        end,
        difficulty: cfg.difficulty,
        tip: meta.tip || null,
        parTime: Math.max(12, Math.round(nCount * (cfg.world >= 4 ? 3.2 : 2.5))),
        mechanics: Array.from(usedMechanics),
        isDaily: !!meta.isDaily,
        dailyDate: meta.dailyDate || null,
        _solution: path
      };

      const check = Validator.validatePuzzle(puzzle);
      if (check.valid) {
        return puzzle;
      }
    }

    // Ultra-safe deterministic snake fallback (mathematically guaranteed solvable)
    const rng = mulberry32(hashSeed(`${seedKey}_safe`));
    const { nodes, path } = buildGridAndPath(cfg.cols, cfg.rows, 0, rng);
    const edges = [];
    for (let i = 0; i < path.length - 1; i++) {
      edges.push({ from: path[i], to: path[i + 1] });
    }
    return {
      id,
      title: meta.title || `Level ${String(id).padStart(2, '0')}`,
      world: cfg.world,
      cols: cfg.cols,
      rows: cfg.rows,
      nodes,
      edges,
      start: path[0],
      end: path[path.length - 1],
      difficulty: cfg.difficulty,
      tip: meta.tip || null,
      parTime: Math.max(12, nodes.length * 2.5),
      mechanics: [],
      isDaily: !!meta.isDaily,
      dailyDate: meta.dailyDate || null,
      _solution: path
    };
  }

  // Public API
  function generateLevel(levelId) {
    const id = Math.max(1, Math.min(300, Math.floor(levelId)));

    // 1. Handcrafted World 1 levels (1–20)
    if (id >= 1 && id <= 20) {
      const spec = CURATED_SPECS[id - 1];
      const p = makeHandcrafted({
        id: spec.id,
        world: spec.world,
        difficulty: spec.difficulty,
        parTime: spec.parTime,
        tip: spec.tip,
        coords: spec.coords,
        edges: spec.edges,
        checkpoints: spec.checkpoints,
        portals: spec.portals,
        mechanics: spec.mechanics,
        start: spec.solution[0],
        end: spec.solution[spec.solution.length - 1],
        solution: spec.solution
      });
      const v = Validator.validatePuzzle(p);
      if (v.valid) return p;
    }

    // 2. Handcrafted mechanic introduction levels
    if (MECHANIC_INTROS[id]) {
      const spec = MECHANIC_INTROS[id];
      const p = makeHandcrafted({
        id: spec.id,
        world: spec.world,
        difficulty: spec.difficulty,
        parTime: spec.parTime,
        tip: spec.tip,
        coords: spec.coords,
        edges: spec.edges,
        checkpoints: spec.checkpoints,
        portals: spec.portals,
        mechanics: spec.mechanics,
        start: spec.solution[0],
        end: spec.solution[spec.solution.length - 1],
        solution: spec.solution
      });
      const v = Validator.validatePuzzle(p);
      if (v.valid) return p;
    }

    // 3. Deterministic procedural level
    const cfg = getConfigForLevel(id);
    return generateProcedural(`OSE_LEVEL_V1_${id}`, id, cfg);
  }

  function generateDaily(dateStr) {
    const h = hashSeed(`OSE_DAILY_V1_${dateStr}`);
    const dayMod = h % 3;
    const cfg = {
      world: 4,
      cols: dayMod === 0 ? 4 : 5,
      rows: dayMod === 2 ? 5 : 4,
      holes: (h % 3),
      checkpoints: (h % 2) + 1,
      blocked: 1 + (h % 2),
      oneWay: 1,
      portals: (h % 4 === 0) ? 1 : 0,
      gates: (h % 3 === 1) ? 1 : 0,
      fragile: (h % 5 === 0) ? 1 : 0,
      extraEdges: 0.36,
      difficulty: dayMod === 0 ? 'Medium' : dayMod === 1 ? 'Hard' : 'Expert'
    };
    return generateProcedural(`OSE_DAILY_V1_${dateStr}`, `daily_${dateStr}`, cfg, {
      title: 'Daily Challenge',
      isDaily: true,
      dailyDate: dateStr,
      tip: 'Today\'s unique offline puzzle — earn +2 Hints on clear!'
    });
  }

  return {
    hashSeed,
    mulberry32,
    getWorldForLevel,
    getConfigForLevel,
    generateLevel,
    generateDaily
  };
});
