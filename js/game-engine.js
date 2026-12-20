/* ==========================================================================
   ONE STROKE ESCAPE — Interactive SVG Puzzle Board & Game Engine
   - Crisp responsive SVG rendering with layered electric neon glow filters
   - Unified Pointer Events (Android touch + Desktop mouse)
   - Forgiving hit radius & anti-scroll touch capture
   - Full rule enforcement via OSE.Validator (never exposes full solution)
   - Smart Hint solver (extends from current prefix or warns if dead-end)
   ========================================================================== */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    return node;
  }

  function formatTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  const GameEngine = {
    svg: null,
    puzzle: null,
    maps: null,
    state: null,
    history: [],
    positions: new Map(), // nodeId -> { x, y }
    nodeRadius: 22,
    hitRadius: 34,
    dragging: false,
    pointerId: null,
    pointerPos: null,
    hintTargetId: null,
    lastInvalidTime: 0,
    invalidNodeId: null,
    isDaily: false,

    // Timing & telemetry
    timerInterval: null,
    elapsedMs: 0,
    timerRunning: false,
    timerStarted: false,
    paused: false,
    hintsUsed: 0,
    undosUsed: 0,
    onCompleteCallback: null,

    // Cached SVG layer groups
    layers: {},

    init() {
      this.svg = document.getElementById('puzzle-svg');
      if (!this.svg) return;
      this.bindPointerEvents();
    },

    loadPuzzle(puzzle, options = {}) {
      this.stopTimer();
      this.puzzle = puzzle;
      this.isDaily = !!options.isDaily;
      this.onCompleteCallback = options.onComplete || null;
      this.maps = global.OSE.Validator.buildMaps(puzzle);
      this.state = global.OSE.Validator.createInitialState(puzzle);
      this.history = [];
      this.hintTargetId = null;
      this.invalidNodeId = null;
      this.dragging = false;
      this.pointerId = null;
      this.pointerPos = null;
      this.elapsedMs = 0;
      this.timerStarted = false;
      this.timerRunning = false;
      this.paused = false;
      this.hintsUsed = 0;
      this.undosUsed = 0;

      this.computeLayout();
      this.buildSvgScaffold();
      this.render();
      this.updateHud();
      this.setStatusHint(puzzle.tip || 'Drag from the green node to visit every dot');
      this.clearUndoPulse();
    },

    computeLayout() {
      const p = this.puzzle;
      const W = 400;
      const H = 400;
      const pad = 54;
      const spanX = Math.max(1, p.cols - 1);
      const spanY = Math.max(1, p.rows - 1);
      const step = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
      const gridW = step * spanX;
      const gridH = step * spanY;
      const offX = (W - gridW) / 2;
      const offY = (H - gridH) / 2;

      this.positions.clear();
      for (const n of p.nodes) {
        this.positions.set(n.id, {
          x: offX + n.x * step,
          y: offY + n.y * step
        });
      }

      // Scale node & hit radii cleanly with density
      const maxDim = Math.max(p.cols, p.rows);
      this.nodeRadius = maxDim <= 2 ? 28 : maxDim === 3 ? 24 : maxDim === 4 ? 20 : maxDim === 5 ? 17 : 15;
      this.hitRadius = Math.max(24, Math.min(44, step * 0.44));
    },

    buildSvgScaffold() {
      const svg = this.svg;
      svg.innerHTML = '';
      svg.classList.remove('stroke-victory');

      const defs = el('defs');
      const grad = el('linearGradient', { id: 'pathGrad', x1: '0%', y1: '100%', x2: '100%', y2: '0%' });
      grad.appendChild(el('stop', { offset: '0%', 'stop-color': '#10f0a0' }));
      grad.appendChild(el('stop', { offset: '45%', 'stop-color': '#00e5ff' }));
      grad.appendChild(el('stop', { offset: '100%', 'stop-color': '#c084fc' }));
      defs.appendChild(grad);

      const glow = el('filter', { id: 'neonGlow', x: '-45%', y: '-45%', width: '190%', height: '190%' });
      glow.appendChild(el('feGaussianBlur', { stdDeviation: '5', result: 'b1' }));
      const merge = el('feMerge');
      merge.appendChild(el('feMergeNode', { in: 'b1' }));
      merge.appendChild(el('feMergeNode', { in: 'SourceGraphic' }));
      glow.appendChild(merge);
      defs.appendChild(glow);

      svg.appendChild(defs);

      this.layers = {
        edges: el('g', { id: 'layer-edges' }),
        portals: el('g', { id: 'layer-portals' }),
        stroke: el('g', { id: 'layer-stroke', filter: 'url(#neonGlow)' }),
        live: el('g', { id: 'layer-live' }),
        nodes: el('g', { id: 'layer-nodes' }),
        labels: el('g', { id: 'layer-labels' }),
        hit: el('g', { id: 'layer-hit' })
      };

      Object.values(this.layers).forEach((g) => svg.appendChild(g));
    },

    render() {
      if (!this.puzzle || !this.svg) return;
      this.renderEdges();
      this.renderPortalLinks();
      this.renderStroke();
      this.renderLiveLine();
      this.renderNodes();
    },

    renderEdges() {
      const g = this.layers.edges;
      g.innerHTML = '';

      for (const e of this.puzzle.edges) {
        const a = this.positions.get(e.from);
        const b = this.positions.get(e.to);
        if (!a || !b) continue;

        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

        if (e.blocked) {
          g.appendChild(el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'edge-blocked' }));
          // Crisp red X badge at midpoint
          const xg = el('g', { transform: `translate(${mx},${my})` });
          xg.appendChild(el('circle', { r: 9, fill: '#260814', stroke: '#ff4d6d', 'stroke-width': 1.8 }));
          xg.appendChild(el('line', { x1: -4, y1: -4, x2: 4, y2: 4, stroke: '#ff4d6d', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
          xg.appendChild(el('line', { x1: 4, y1: -4, x2: -4, y2: 4, stroke: '#ff4d6d', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
          g.appendChild(xg);
        } else if (e.gateCheckpoint !== undefined) {
          const unlocked = this.state.unlockedGates.has(e.gateCheckpoint);
          g.appendChild(el('line', {
            x1: a.x, y1: a.y, x2: b.x, y2: b.y,
            class: unlocked ? 'edge-gate-unlocked' : 'edge-gate-locked'
          }));
          const gg = el('g', { transform: `translate(${mx},${my})` });
          gg.appendChild(el('circle', {
            r: 10,
            fill: unlocked ? '#242309' : '#2b1507',
            stroke: unlocked ? '#fbbf24' : '#f97316',
            'stroke-width': 1.8
          }));
          const txt = el('text', {
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            fill: unlocked ? '#fef08a' : '#fdba74',
            'font-size': '10',
            'font-weight': '800'
          });
          txt.textContent = unlocked ? '✓' : `G${e.gateCheckpoint}`;
          gg.appendChild(txt);
          g.appendChild(gg);
        } else if (e.fragileMaxStep !== undefined) {
          const expired = this.state.movesCount + 1 > e.fragileMaxStep;
          const used = this.state.segments.some(
            (s) => (s.from === e.from && s.to === e.to) || (s.from === e.to && s.to === e.from)
          );
          g.appendChild(el('line', {
            x1: a.x, y1: a.y, x2: b.x, y2: b.y,
            class: `edge-fragile${expired && !used ? ' expired' : ''}`
          }));
          const rem = Math.max(0, e.fragileMaxStep - this.state.movesCount);
          if (!used) {
            const fg = el('g', { transform: `translate(${mx},${my})` });
            fg.appendChild(el('rect', {
              x: -11, y: -9, width: 22, height: 18, rx: 6,
              fill: expired ? '#290a14' : '#2b1f05',
              stroke: expired ? '#ff4d6d' : '#fbbf24',
              'stroke-width': 1.6
            }));
            const txt = el('text', {
              'text-anchor': 'middle',
              'dominant-baseline': 'central',
              fill: expired ? '#ff8fa3' : '#fde68a',
              'font-size': '10',
              'font-weight': '800'
            });
            txt.textContent = expired ? '×' : String(rem);
            fg.appendChild(txt);
            g.appendChild(fg);
          }
        } else if (e.oneWay) {
          g.appendChild(el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'edge-oneway' }));
          // Crisp chevron arrow at midpoint pointing from -> to
          const ag = el('g', { transform: `translate(${mx},${my}) rotate(${angle})` });
          ag.appendChild(el('polygon', {
            points: '-5,-6 7,0 -5,6 -2,0',
            fill: '#38bdf8',
            stroke: '#031528',
            'stroke-width': 0.8
          }));
          g.appendChild(ag);
        } else {
          g.appendChild(el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'edge-base' }));
        }
      }
    },

    renderPortalLinks() {
      const g = this.layers.portals;
      g.innerHTML = '';
      const drawn = new Set();
      for (const [id, pairId] of this.maps.portals.entries()) {
        const k = global.OSE.Validator.edgeKey(id, pairId);
        if (drawn.has(k)) continue;
        drawn.add(k);
        const a = this.positions.get(id);
        const b = this.positions.get(pairId);
        if (!a || !b) continue;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const curve = Math.min(48, dist * 0.22);
        const cx = mx - (dy / dist) * curve;
        const cy = my + (dx / dist) * curve;
        g.appendChild(el('path', {
          d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`,
          class: 'edge-portal-link'
        }));
      }
    },

    renderStroke() {
      const g = this.layers.stroke;
      g.innerHTML = '';
      const segs = this.state.segments;
      if (!segs.length) return;

      // Group consecutive non-portal segments into polylines
      const paths = [];
      let currentD = '';
      let lastWasPortal = true;

      for (const seg of segs) {
        if (seg.isPortal) {
          lastWasPortal = true;
          continue;
        }
        const a = this.positions.get(seg.from);
        const b = this.positions.get(seg.to);
        if (!a || !b) continue;
        if (lastWasPortal) {
          if (currentD) paths.push(currentD);
          currentD = `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
        } else {
          currentD += ` L ${b.x} ${b.y}`;
        }
        lastWasPortal = false;
      }
      if (currentD) paths.push(currentD);

      for (const d of paths) {
        g.appendChild(el('path', { d, class: 'stroke-glow-outer' }));
        g.appendChild(el('path', { d, class: 'stroke-main' }));
        g.appendChild(el('path', { d, class: 'stroke-core' }));
      }
    },

    renderLiveLine() {
      const g = this.layers.live;
      g.innerHTML = '';
      if (!this.dragging || !this.pointerPos || this.state.completed) return;
      const headId = this.state.path[this.state.path.length - 1];
      const headPos = this.positions.get(headId);
      if (!headPos) return;
      const isBad = Date.now() - this.lastInvalidTime < 260;
      g.appendChild(el('line', {
        x1: headPos.x,
        y1: headPos.y,
        x2: this.pointerPos.x,
        y2: this.pointerPos.y,
        class: `stroke-live${isBad ? ' invalid' : ''}`
      }));
    },

    renderNodes() {
      const gNodes = this.layers.nodes;
      const gHit = this.layers.hit;
      gNodes.innerHTML = '';
      gHit.innerHTML = '';

      const headId = this.state.path[this.state.path.length - 1];
      const totalCps = this.maps.checkpoints.length;
      const readyToFinish =
        this.state.visited.size === this.puzzle.nodes.length - 1 &&
        this.state.nextCheckpoint > totalCps;

      for (const n of this.puzzle.nodes) {
        const pos = this.positions.get(n.id);
        const isStart = n.id === this.puzzle.start;
        const isEnd = n.id === this.puzzle.end;
        const isVisited = this.state.visited.has(n.id);
        const isCurrent = n.id === headId && !this.state.completed;
        const isCp = typeof n.checkpoint === 'number' && n.checkpoint > 0;
        const isNextCp = isCp && n.checkpoint === this.state.nextCheckpoint;
        const isPortal = this.maps.portals.has(n.id);
        const isHint = n.id === this.hintTargetId;
        const isInvalid = n.id === this.invalidNodeId;

        const r = isStart || isEnd ? this.nodeRadius + 3 : isCp || isPortal ? this.nodeRadius + 1 : this.nodeRadius;
        const classes = ['node-group'];
        if (isStart) classes.push('start');
        if (isEnd) classes.push('end');
        if (isEnd && readyToFinish) classes.push('ready');
        if (isVisited) classes.push('visited');
        if (isCurrent) classes.push('current');
        if (isCp) classes.push('checkpoint');
        if (isNextCp) classes.push('next-cp');
        if (isPortal) classes.push('portal');
        if (isHint) classes.push('hint-target');
        if (isInvalid) classes.push('invalid-flash');

        const ng = el('g', {
          class: classes.join(' '),
          transform: `translate(${pos.x},${pos.y})`
        });

        // Pulsing halo ring
        ng.appendChild(el('circle', { r: r + 8, class: 'node-outer-halo' }));

        // Main node body
        ng.appendChild(el('circle', { r, class: 'node-body' }));

        // Node inner emblem / label
        if (isStart) {
          ng.appendChild(el('circle', { r: Math.max(5, r * 0.34), fill: '#6ee7b7' }));
        } else if (isEnd) {
          ng.appendChild(el('circle', { r: r * 0.5, fill: 'none', stroke: '#f5d0fe', 'stroke-width': 2.2 }));
          ng.appendChild(el('circle', { r: Math.max(3, r * 0.2), fill: '#ffffff' }));
        } else if (isCp) {
          const txt = el('text', { class: 'node-label', 'font-size': String(Math.max(11, Math.round(r * 0.62))) });
          txt.textContent = String(n.checkpoint);
          ng.appendChild(txt);
        } else if (isPortal) {
          ng.appendChild(el('circle', { r: r * 0.52, fill: 'none', stroke: '#f5d0fe', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
          ng.appendChild(el('circle', { r: Math.max(3.2, r * 0.22), fill: '#f0abfc' }));
        } else if (isVisited) {
          ng.appendChild(el('circle', { r: Math.max(3.5, r * 0.26), fill: '#67e8f9' }));
        }

        gNodes.appendChild(ng);

        // Generous invisible touch target
        gHit.appendChild(el('circle', {
          cx: pos.x,
          cy: pos.y,
          r: this.hitRadius,
          class: 'node-hit',
          'data-node': n.id
        }));
      }
    },

    // ---- Pointer & Input Handling ----
    bindPointerEvents() {
      const svg = this.svg;

      const toSvgCoords = (ev) => {
        const pt = svg.createSVGPoint();
        pt.x = ev.clientX;
        pt.y = ev.clientY;
        const ctm = svg.getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const res = pt.matrixTransform(ctm.inverse());
        return { x: res.x, y: res.y };
      };

      const findNearestNode = (pos, maxDist = this.hitRadius) => {
        let bestId = null;
        let bestD = maxDist;
        for (const [id, p] of this.positions.entries()) {
          const d = Math.hypot(pos.x - p.x, pos.y - p.y);
          if (d < bestD) {
            bestD = d;
            bestId = id;
          }
        }
        return bestId;
      };

      svg.addEventListener('pointerdown', (ev) => {
        if (!this.puzzle || this.paused || this.state.completed) return;
        global.OSE.Audio.unlock();
        ev.preventDefault();

        const pos = toSvgCoords(ev);
        const hitId = findNearestNode(pos, this.hitRadius + 8);
        const headId = this.state.path[this.state.path.length - 1];

        if (hitId === null) return;

        // Allow starting/continuing from the current glowing head node
        if (hitId === headId) {
          this.dragging = true;
          this.pointerId = ev.pointerId;
          this.pointerPos = pos;
          try { svg.setPointerCapture(ev.pointerId); } catch (_) {}
          this.startTimerIfNeeded();
          global.OSE.Audio.nodeSelect();
          global.OSE.Effects.vibrate(12);
          this.renderLiveLine();
          return;
        }

        // Also allow tap-to-move directly to an adjacent valid node (great accessibility!)
        const chk = global.OSE.Validator.canMove(this.puzzle, this.state, headId, hitId, this.maps);
        if (chk.ok) {
          this.startTimerIfNeeded();
          this.dragging = true;
          this.pointerId = ev.pointerId;
          this.pointerPos = pos;
          try { svg.setPointerCapture(ev.pointerId); } catch (_) {}
          this.attemptMove(hitId, ev.clientX, ev.clientY);
        } else {
          this.flashInvalid(hitId, chk.reason);
        }
      });

      svg.addEventListener('pointermove', (ev) => {
        if (!this.dragging || ev.pointerId !== this.pointerId || !this.puzzle || this.paused || this.state.completed) return;
        ev.preventDefault();
        const pos = toSvgCoords(ev);
        this.pointerPos = pos;

        const headId = this.state.path[this.state.path.length - 1];
        const hitId = findNearestNode(pos, this.hitRadius);

        if (hitId !== null && hitId !== headId) {
          // Ignore hovering directly back over the immediately previous node unless user taps it
          const prevId = this.state.path.length >= 2 ? this.state.path[this.state.path.length - 2] : null;
          if (hitId === prevId) {
            this.renderLiveLine();
            return;
          }

          const chk = global.OSE.Validator.canMove(this.puzzle, this.state, headId, hitId, this.maps);
          if (chk.ok) {
            this.attemptMove(hitId, ev.clientX, ev.clientY);
          } else if (chk.code !== 'NO_EDGE' && chk.code !== 'REVISIT') {
            // Only flash on meaningful rule violations (blocked, one-way, wrong checkpoint, gate, early end)
            this.flashInvalid(hitId, chk.reason);
          }
        }
        this.renderLiveLine();
      });

      const endDrag = (ev) => {
        if (!this.dragging) return;
        if (ev && this.pointerId !== null && ev.pointerId !== this.pointerId) return;
        this.dragging = false;
        this.pointerId = null;
        this.pointerPos = null;
        this.renderLiveLine();
        if (!this.state.completed && this.state.path.length > 1) {
          this.setStatusHint('Continue from the glowing node — or use Undo / Hint');
        }
      };

      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);
    },

    attemptMove(toId, clientX, clientY) {
      const res = global.OSE.Validator.applyMove(this.puzzle, this.state, toId, this.maps);
      if (!res.ok) {
        this.flashInvalid(toId, res.check.reason);
        return false;
      }

      this.history.push(res.snapshot);
      if (this.hintTargetId === toId || (res.teleported && this.hintTargetId === res.check.teleportTo)) {
        this.hintTargetId = null;
      }
      this.clearUndoPulse();

      const progress = this.state.visited.size / this.puzzle.nodes.length;
      if (res.teleported) {
        global.OSE.Audio.portal();
        global.OSE.Effects.vibrate([18, 28, 18]);
        if (clientX && clientY) global.OSE.Effects.burst(clientX, clientY, ['#d946ef', '#00e5ff', '#ffffff'], 16);
        this.setStatusHint('Portal warp!', 'good');
      } else if (res.unlockedGate) {
        global.OSE.Audio.gateUnlock();
        global.OSE.Effects.vibrate([15, 25, 15]);
        if (clientX && clientY) global.OSE.Effects.burst(clientX, clientY, ['#fbbf24', '#a855f7'], 16);
        this.setStatusHint('Color gate unlocked!', 'good');
      } else if (res.hitCheckpoint !== null) {
        global.OSE.Audio.checkpoint();
        global.OSE.Effects.vibrate(20);
        if (clientX && clientY) global.OSE.Effects.burst(clientX, clientY, ['#a855f7', '#e879f9', '#00e5ff'], 14);
        this.setStatusHint(`Checkpoint ${res.hitCheckpoint} reached!`, 'good');
      } else {
        global.OSE.Audio.connect(progress);
        global.OSE.Effects.vibrate(10);
      }

      this.render();
      this.updateHud();

      if (res.completed) {
        this.handleWin();
      }
      return true;
    },

    flashInvalid(nodeId, reason) {
      const now = Date.now();
      if (now - this.lastInvalidTime < 340) return;
      this.lastInvalidTime = now;
      this.invalidNodeId = nodeId;
      global.OSE.Audio.invalid();
      global.OSE.Effects.vibrate([30, 40, 30]);
      this.setStatusHint(reason || 'Invalid move', 'warn');

      const wrap = document.getElementById('board-wrap');
      if (wrap) {
        wrap.classList.remove('shake');
        void wrap.offsetWidth;
        wrap.classList.add('shake');
      }
      this.renderNodes();
      setTimeout(() => {
        if (this.invalidNodeId === nodeId) {
          this.invalidNodeId = null;
          this.renderNodes();
        }
      }, 360);
    },

    handleWin() {
      this.dragging = false;
      this.pointerPos = null;
      this.stopTimer();
      this.svg.classList.add('stroke-victory');
      this.renderLiveLine();
      this.setStatusHint('Puzzle Solved!', 'good');
      global.OSE.Audio.levelComplete();
      global.OSE.Effects.vibrate([25, 45, 50]);
      global.OSE.Effects.celebrate();

      const resultData = {
        puzzle: this.puzzle,
        timeMs: Math.max(500, this.elapsedMs),
        moves: this.state.movesCount,
        hintsUsed: this.hintsUsed,
        undosUsed: this.undosUsed,
        isDaily: this.isDaily
      };

      setTimeout(() => {
        if (typeof this.onCompleteCallback === 'function') {
          this.onCompleteCallback(resultData);
        }
      }, 520);
    },

    // ---- Controls: Undo, Reset, Hint, Pause ----
    undo() {
      if (!this.puzzle || this.state.completed || this.history.length === 0) return false;
      const snap = this.history.pop();
      for (const id of snap.addedNodes) {
        this.state.visited.delete(id);
      }
      this.state.path.length = snap.pathLen;
      this.state.segments.length = snap.segLen;
      this.state.nextCheckpoint = snap.nextCheckpoint;
      this.state.unlockedGates = new Set(snap.unlockedGates);
      this.state.movesCount = snap.movesCount;
      this.hintTargetId = null;
      this.undosUsed += 1;
      this.clearUndoPulse();
      global.OSE.Audio.undo();
      global.OSE.Effects.vibrate(10);
      this.render();
      this.updateHud();
      return true;
    },

    hasProgress() {
      return this.state && this.state.path.length > 1 && !this.state.completed;
    },

    reset() {
      if (!this.puzzle) return;
      this.state = global.OSE.Validator.createInitialState(this.puzzle);
      this.history = [];
      this.hintTargetId = null;
      this.invalidNodeId = null;
      this.dragging = false;
      this.pointerPos = null;
      this.elapsedMs = 0;
      this.timerStarted = false;
      this.stopTimer();
      this.clearUndoPulse();
      this.svg.classList.remove('stroke-victory');
      global.OSE.Audio.undo();
      this.render();
      this.updateHud();
      this.setStatusHint(this.puzzle.tip || 'Drag from the green node to visit every dot');
    },

    requestHint() {
      if (!this.puzzle || this.state.completed || this.paused) return { ok: false };
      if (global.OSE.Progression.getHints() <= 0) {
        global.OSE.Audio.invalid();
        global.OSE.App.toast('No hints left! Clear levels or Daily Challenge to earn more.', 'gold');
        return { ok: false, reason: 'no_hints' };
      }

      // Check if current partial path can still be solved
      const res = global.OSE.Validator.solvePuzzle(this.puzzle, {
        fromState: this.state,
        maxOps: 55000
      });

      if (!res.solvable || !res.solution) {
        // Dead end! Don't waste player's hint credit — help them undo!
        global.OSE.Audio.invalid();
        this.setStatusHint('Dead end detected — press Undo to step back!', 'warn');
        const undoBtn = document.getElementById('btn-undo');
        if (undoBtn) undoBtn.classList.add('undo-pulse');
        global.OSE.App.toast('Dead end! Hint not spent — tap Undo.', 'warn');
        return { ok: false, reason: 'dead_end' };
      }

      const nextIdx = this.state.path.length;
      const nextNodeId = res.solution[nextIdx];
      if (nextNodeId === undefined) return { ok: false };

      global.OSE.Progression.useHint();
      this.hintsUsed += 1;
      this.hintTargetId = nextNodeId;
      global.OSE.Audio.hint();
      global.OSE.Effects.vibrate(15);
      this.renderNodes();
      this.updateHud();
      this.setStatusHint('Move to the pulsing golden node!', 'good');
      return { ok: true, nodeId: nextNodeId };
    },

    clearUndoPulse() {
      const undoBtn = document.getElementById('btn-undo');
      if (undoBtn) undoBtn.classList.remove('undo-pulse');
    },

    // ---- Timer ----
    startTimerIfNeeded() {
      if (this.timerStarted || this.paused || this.state.completed) return;
      this.timerStarted = true;
      this.resumeTimer();
    },

    resumeTimer() {
      if (this.timerRunning || !this.timerStarted || this.state.completed) return;
      this.timerRunning = true;
      let lastTick = performance.now();
      this.timerInterval = setInterval(() => {
        if (this.paused) {
          lastTick = performance.now();
          return;
        }
        const now = performance.now();
        this.elapsedMs += now - lastTick;
        lastTick = now;
        const tEl = document.getElementById('hud-timer');
        if (tEl) tEl.textContent = formatTime(this.elapsedMs);
      }, 250);
    },

    stopTimer() {
      this.timerRunning = false;
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    },

    setPaused(flag) {
      this.paused = !!flag;
      if (this.paused) {
        this.dragging = false;
        this.pointerPos = null;
        this.renderLiveLine();
      }
    },

    // ---- HUD Sync ----
    updateHud() {
      const nEl = document.getElementById('hud-nodes');
      if (nEl && this.state && this.puzzle) {
        nEl.textContent = `${this.state.visited.size} / ${this.puzzle.nodes.length}`;
      }
      const tEl = document.getElementById('hud-timer');
      if (tEl) tEl.textContent = formatTime(this.elapsedMs);

      const cpPill = document.getElementById('hud-cp-pill');
      const cpEl = document.getElementById('hud-cp');
      const totalCps = this.maps ? this.maps.checkpoints.length : 0;
      if (cpPill && cpEl) {
        if (totalCps > 0) {
          cpPill.classList.remove('hidden');
          const doneCps = Math.min(totalCps, this.state.nextCheckpoint - 1);
          cpEl.textContent = `${doneCps}/${totalCps}`;
        } else {
          cpPill.classList.add('hidden');
        }
      }

      const undoBtn = document.getElementById('btn-undo');
      if (undoBtn) undoBtn.disabled = this.history.length === 0;

      const hintCount = document.getElementById('hud-hint-count');
      if (hintCount) hintCount.textContent = String(global.OSE.Progression.getHints());

      const banner = document.getElementById('mechanic-banner');
      if (banner && this.puzzle) {
        if (this.puzzle.tip) {
          banner.textContent = this.puzzle.tip;
          banner.classList.remove('hidden');
        } else {
          banner.classList.add('hidden');
        }
      }
    },

    setStatusHint(text, mode = '') {
      const elHint = document.getElementById('board-status-hint');
      if (!elHint) return;
      elHint.textContent = text;
      elHint.className = `board-status-hint${mode ? ' ' + mode : ''}`;
    },

    formatTime
  };

  global.OSE = global.OSE || {};
  global.OSE.Game = GameEngine;
})(window);
