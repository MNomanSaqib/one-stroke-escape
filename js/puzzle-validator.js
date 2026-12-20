/* ==========================================================================
   ONE STROKE ESCAPE — Graph Puzzle Validator & Backtracking Solver
   Validates every special rule:
     - Hamiltonian path (visit every required node once, start -> end)
     - Ordered checkpoints (1, 2, 3...)
     - Blocked edges (unavailable)
     - One-way edges (dir: [from, to])
     - Portal nodes (auto-teleport to paired portal node)
     - Color gates (unlocked only after matching checkpoint visited)
     - Fragile edges (must be crossed at or before step deadline `maxStep`)
   Works in both Browser (window.OSE) and Node.js (module.exports) for QA!
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OSE = root.OSE || {};
    root.OSE.Validator = factory();
  }
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function edgeKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  function buildMaps(puzzle) {
    const nodeMap = new Map();
    const adj = new Map();
    const edgeMap = new Map();
    const portals = new Map();
    const checkpoints = [];

    for (const n of puzzle.nodes) {
      nodeMap.set(n.id, n);
      adj.set(n.id, []);
      if (typeof n.checkpoint === 'number' && n.checkpoint > 0) {
        checkpoints.push(n);
      }
      if (n.portalPair !== undefined && n.portalPair !== null) {
        portals.set(n.id, n.portalPair);
      }
    }
    checkpoints.sort((a, b) => a.checkpoint - b.checkpoint);

    for (const e of puzzle.edges) {
      const k = edgeKey(e.from, e.to);
      edgeMap.set(k, e);
      if (!e.blocked) {
        if (!adj.has(e.from)) adj.set(e.from, []);
        if (!adj.has(e.to)) adj.set(e.to, []);
        adj.get(e.from).push({ to: e.to, edge: e });
        if (!e.oneWay) {
          adj.get(e.to).push({ to: e.from, edge: e });
        }
      }
    }

    return { nodeMap, adj, edgeMap, portals, checkpoints };
  }

  function getEdge(maps, fromId, toId) {
    return maps.edgeMap.get(edgeKey(fromId, toId)) || null;
  }

  /**
   * Checks whether moving from `fromId` -> `toId` is legal given current state:
   *   visited: Set of node IDs visited so far
   *   nextCheckpoint: number (1-indexed next required checkpoint order)
   *   unlockedGates: Set of checkpoint numbers / gateIds unlocked
   *   movesCount: number of edges already taken (0 at start)
   * Returns { ok: boolean, reason?: string, code?: string, edge?: object, teleportTo?: number|null }
   */
  function canMove(puzzle, state, fromId, toId, cachedMaps) {
    const maps = cachedMaps || buildMaps(puzzle);
    const { nodeMap, edgeMap, portals, checkpoints } = maps;

    if (fromId === toId) {
      return { ok: false, code: 'SAME', reason: 'Already on this node' };
    }
    const targetNode = nodeMap.get(toId);
    if (!targetNode) {
      return { ok: false, code: 'INVALID_NODE', reason: 'Unknown node' };
    }
    if (state.visited.has(toId)) {
      return { ok: false, code: 'REVISIT', reason: 'Cannot revisit a node' };
    }

    const edge = edgeMap.get(edgeKey(fromId, toId));
    if (!edge) {
      return { ok: false, code: 'NO_EDGE', reason: 'No direct connection' };
    }
    if (edge.blocked) {
      return { ok: false, code: 'BLOCKED', reason: 'Path is blocked' };
    }
    if (edge.oneWay && edge.from !== fromId) {
      return { ok: false, code: 'ONE_WAY', reason: 'One-way path — follow the arrow' };
    }
    if (edge.gateCheckpoint !== undefined && edge.gateCheckpoint !== null) {
      if (!state.unlockedGates.has(edge.gateCheckpoint)) {
        return {
          ok: false,
          code: 'GATE_LOCKED',
          reason: `Visit checkpoint ${edge.gateCheckpoint} to unlock gate`
        };
      }
    }
    if (edge.fragileMaxStep !== undefined && edge.fragileMaxStep !== null) {
      const nextStep = state.movesCount + 1;
      if (nextStep > edge.fragileMaxStep) {
        return {
          ok: false,
          code: 'FRAGILE_EXPIRED',
          reason: `Fragile path collapsed (limit step ${edge.fragileMaxStep})`
        };
      }
    }

    // Check ordered checkpoint requirement on targetNode
    if (typeof targetNode.checkpoint === 'number' && targetNode.checkpoint > 0) {
      if (targetNode.checkpoint !== state.nextCheckpoint) {
        return {
          ok: false,
          code: 'WRONG_CHECKPOINT',
          reason: `Visit checkpoint ${state.nextCheckpoint} first`
        };
      }
    }

    // Portal handling: stepping onto portal node automatically warps to its pair
    let teleportTo = null;
    if (portals.has(toId)) {
      const pairId = portals.get(toId);
      const pairNode = nodeMap.get(pairId);
      if (!pairNode || state.visited.has(pairId) || pairId === toId) {
        return { ok: false, code: 'PORTAL_BLOCKED', reason: 'Portal exit is already visited' };
      }
      // If portal exit is a checkpoint, enforce its order
      if (typeof pairNode.checkpoint === 'number' && pairNode.checkpoint > 0) {
        const effectiveNext =
          targetNode.checkpoint === state.nextCheckpoint
            ? state.nextCheckpoint + 1
            : state.nextCheckpoint;
        if (pairNode.checkpoint !== effectiveNext) {
          return {
            ok: false,
            code: 'PORTAL_CHECKPOINT',
            reason: `Portal exit requires checkpoint ${pairNode.checkpoint}`
          };
        }
      }
      teleportTo = pairId;
    }

    // Prevent landing on the End node before visiting all required nodes
    const finalNodeId = teleportTo !== null ? teleportTo : toId;
    if (finalNodeId === puzzle.end) {
      const added = teleportTo !== null ? 2 : 1;
      const totalRequired = puzzle.nodes.length;
      if (state.visited.size + added < totalRequired) {
        return {
          ok: false,
          code: 'EARLY_END',
          reason: `Visit all dots first (${totalRequired - (state.visited.size + added)} left)`
        };
      }
      const nextCpAfter =
        (typeof targetNode.checkpoint === 'number' && targetNode.checkpoint === state.nextCheckpoint
          ? state.nextCheckpoint + 1
          : state.nextCheckpoint);
      if (nextCpAfter <= checkpoints.length) {
        return {
          ok: false,
          code: 'CP_INCOMPLETE',
          reason: 'Complete all checkpoints first'
        };
      }
    }

    return { ok: true, edge, teleportTo };
  }

  function createInitialState(puzzle) {
    const maps = buildMaps(puzzle);
    const startNode = maps.nodeMap.get(puzzle.start);
    const visited = new Set([puzzle.start]);
    const unlockedGates = new Set();
    let nextCheckpoint = 1;

    if (startNode && startNode.checkpoint === 1) {
      unlockedGates.add(1);
      nextCheckpoint = 2;
    }

    return {
      path: [puzzle.start],
      segments: [], // [{ from, to, isPortal? }]
      visited,
      nextCheckpoint,
      unlockedGates,
      movesCount: 0,
      completed: false
    };
  }

  function applyMove(puzzle, state, toId, cachedMaps) {
    const maps = cachedMaps || buildMaps(puzzle);
    const fromId = state.path[state.path.length - 1];
    const check = canMove(puzzle, state, fromId, toId, maps);
    if (!check.ok) return { ok: false, check };

    const targetNode = maps.nodeMap.get(toId);
    const prevSnapshot = {
      pathLen: state.path.length,
      segLen: state.segments.length,
      nextCheckpoint: state.nextCheckpoint,
      unlockedGates: Array.from(state.unlockedGates),
      movesCount: state.movesCount,
      addedNodes: [toId]
    };

    state.visited.add(toId);
    state.path.push(toId);
    state.segments.push({ from: fromId, to: toId, isPortal: false });
    state.movesCount += 1;

    let hitCheckpoint = null;
    let unlockedGate = false;

    if (typeof targetNode.checkpoint === 'number' && targetNode.checkpoint === state.nextCheckpoint) {
      hitCheckpoint = targetNode.checkpoint;
      state.unlockedGates.add(targetNode.checkpoint);
      if (puzzle.edges.some((e) => e.gateCheckpoint === targetNode.checkpoint)) {
        unlockedGate = true;
      }
      state.nextCheckpoint += 1;
    }

    if (check.teleportTo !== null) {
      const pairNode = maps.nodeMap.get(check.teleportTo);
      prevSnapshot.addedNodes.push(check.teleportTo);
      state.visited.add(check.teleportTo);
      state.path.push(check.teleportTo);
      state.segments.push({ from: toId, to: check.teleportTo, isPortal: true });
      if (pairNode && typeof pairNode.checkpoint === 'number' && pairNode.checkpoint === state.nextCheckpoint) {
        hitCheckpoint = pairNode.checkpoint;
        state.unlockedGates.add(pairNode.checkpoint);
        state.nextCheckpoint += 1;
      }
    }

    const head = state.path[state.path.length - 1];
    const allVisited = state.visited.size === puzzle.nodes.length;
    const allCpDone = state.nextCheckpoint > maps.checkpoints.length;
    if (allVisited && allCpDone && head === puzzle.end) {
      state.completed = true;
    }

    return {
      ok: true,
      check,
      snapshot: prevSnapshot,
      hitCheckpoint,
      unlockedGate,
      teleported: check.teleportTo !== null,
      completed: state.completed
    };
  }

  /**
   * Strictly verifies a candidate path (array of node IDs) against all rules.
   */
  function verifyPath(puzzle, path) {
    if (!Array.isArray(path) || path.length < 2) {
      return { valid: false, reason: 'Path too short' };
    }
    const maps = buildMaps(puzzle);
    if (path[0] !== puzzle.start) {
      return { valid: false, reason: 'Does not begin at start node' };
    }
    const state = createInitialState(puzzle);
    let i = 1;
    while (i < path.length) {
      const target = path[i];
      const res = applyMove(puzzle, state, target, maps);
      if (!res.ok) {
        return { valid: false, reason: `Step ${i} (${path[i - 1]} -> ${target}): ${res.check.reason}` };
      }
      if (res.teleported) {
        if (path[i + 1] !== res.check.teleportTo) {
          return { valid: false, reason: `Portal mismatch at ${target}` };
        }
        i += 2;
      } else {
        i += 1;
      }
    }
    if (!state.completed) {
      return { valid: false, reason: 'Path did not finish with all nodes and checkpoints visited' };
    }
    return { valid: true };
  }

  /**
   * Backtracking solver with MRV / Warnsdorff ordering + node budget.
   * Can also solve from any mid-game partial state (for smart hints!).
   */
  function solvePuzzle(puzzle, options = {}) {
    const maps = buildMaps(puzzle);
    const maxOps = options.maxOps || 40000;
    let ops = 0;

    const startState = options.fromState
      ? {
          path: options.fromState.path.slice(),
          visited: new Set(options.fromState.visited),
          nextCheckpoint: options.fromState.nextCheckpoint,
          unlockedGates: new Set(options.fromState.unlockedGates),
          movesCount: options.fromState.movesCount
        }
      : createInitialState(puzzle);

    const totalNodes = puzzle.nodes.length;
    const totalCheckpoints = maps.checkpoints.length;

    // Degree heuristic for Warnsdorff-like ordering
    function unvisitedDegree(id, visited) {
      const list = maps.adj.get(id) || [];
      let c = 0;
      for (const item of list) {
        if (!visited.has(item.to)) c++;
      }
      return c;
    }

    function dfs(curr, path, visited, nextCp, unlocked, movesCount) {
      ops++;
      if (ops > maxOps) return null;

      if (visited.size === totalNodes) {
        return curr === puzzle.end && nextCp > totalCheckpoints ? path.slice() : null;
      }

      const stateView = { visited, nextCheckpoint: nextCp, unlockedGates: unlocked, movesCount };
      const neighbors = maps.adj.get(curr) || [];
      const candidates = [];

      for (const item of neighbors) {
        const chk = canMove(puzzle, stateView, curr, item.to, maps);
        if (chk.ok) {
          const deg = unvisitedDegree(chk.teleportTo !== null ? chk.teleportTo : item.to, visited);
          candidates.push({ to: item.to, chk, deg });
        }
      }

      // Prefer low-degree neighbors (Warnsdorff's rule) — dramatically faster!
      candidates.sort((a, b) => a.deg - b.deg);

      for (const cand of candidates) {
        const toId = cand.to;
        const pairId = cand.chk.teleportTo;
        const nodeObj = maps.nodeMap.get(toId);
        const pairObj = pairId !== null ? maps.nodeMap.get(pairId) : null;

        visited.add(toId);
        path.push(toId);
        let nCp = nextCp;
        let addedGate = [];
        if (typeof nodeObj.checkpoint === 'number' && nodeObj.checkpoint === nCp) {
          if (!unlocked.has(nCp)) {
            unlocked.add(nCp);
            addedGate.push(nCp);
          }
          nCp++;
        }
        if (pairId !== null) {
          visited.add(pairId);
          path.push(pairId);
          if (pairObj && typeof pairObj.checkpoint === 'number' && pairObj.checkpoint === nCp) {
            if (!unlocked.has(nCp)) {
              unlocked.add(nCp);
              addedGate.push(nCp);
            }
            nCp++;
          }
        }

        const head = pairId !== null ? pairId : toId;
        const solved = dfs(head, path, visited, nCp, unlocked, movesCount + 1);
        if (solved) return solved;

        // Backtrack
        for (const g of addedGate) unlocked.delete(g);
        if (pairId !== null) {
          path.pop();
          visited.delete(pairId);
        }
        path.pop();
        visited.delete(toId);
      }

      return null;
    }

    const head = startState.path[startState.path.length - 1];
    const solution = dfs(
      head,
      startState.path,
      startState.visited,
      startState.nextCheckpoint,
      startState.unlockedGates,
      startState.movesCount
    );

    return {
      solvable: !!solution,
      solution: solution || null,
      ops,
      timedOut: !solution && ops > maxOps
    };
  }

  /**
   * Structural + solvability validation of a puzzle object.
   */
  function validatePuzzle(puzzle) {
    const errors = [];
    if (!puzzle || !Array.isArray(puzzle.nodes) || !Array.isArray(puzzle.edges)) {
      return { valid: false, errors: ['Missing nodes or edges array'] };
    }
    const maps = buildMaps(puzzle);
    if (!maps.nodeMap.has(puzzle.start)) errors.push('Start node missing');
    if (!maps.nodeMap.has(puzzle.end)) errors.push('End node missing');
    if (puzzle.start === puzzle.end) errors.push('Start and end must differ');

    // Check unique IDs
    if (maps.nodeMap.size !== puzzle.nodes.length) errors.push('Duplicate node IDs');

    // Check sequential checkpoints 1..k
    maps.checkpoints.forEach((cp, idx) => {
      if (cp.checkpoint !== idx + 1) {
        errors.push(`Checkpoints not contiguous: expected ${idx + 1}, got ${cp.checkpoint}`);
      }
    });

    // Check portal pairs symmetry
    for (const [id, pairId] of maps.portals.entries()) {
      if (maps.portals.get(pairId) !== id) {
        errors.push(`Portal ${id} <-> ${pairId} is not symmetric`);
      }
      if (id === puzzle.start || pairId === puzzle.start) {
        errors.push('Portal cannot be placed directly on start node');
      }
    }

    // Check edge references
    for (const e of puzzle.edges) {
      if (!maps.nodeMap.has(e.from) || !maps.nodeMap.has(e.to)) {
        errors.push(`Edge references missing node: ${e.from} -> ${e.to}`);
      }
      if (e.gateCheckpoint !== undefined && e.gateCheckpoint > maps.checkpoints.length) {
        errors.push(`Color gate references missing checkpoint ${e.gateCheckpoint}`);
      }
    }

    if (errors.length > 0) return { valid: false, errors };

    // First verify provided solution (fast O(N))
    if (Array.isArray(puzzle._solution)) {
      const pCheck = verifyPath(puzzle, puzzle._solution);
      if (!pCheck.valid) {
        return { valid: false, errors: [`Stored solution invalid: ${pCheck.reason}`] };
      }
      return { valid: true, errors: [], verifiedBy: 'solution' };
    }

    // Otherwise run solver
    const res = solvePuzzle(puzzle);
    if (!res.solvable) {
      return { valid: false, errors: ['No valid Hamiltonian solution found'] };
    }
    return { valid: true, errors: [], verifiedBy: 'solver', ops: res.ops };
  }

  return {
    edgeKey,
    buildMaps,
    getEdge,
    canMove,
    createInitialState,
    applyMove,
    verifyPath,
    solvePuzzle,
    validatePuzzle
  };
});
