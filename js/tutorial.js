/* ==========================================================================
   ONE STROKE ESCAPE — Interactive Playable 3-Step Tutorial
   Uses a live mini SVG board so players learn by drawing!
   ========================================================================== */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs = {}) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  }

  const STEPS = [
    {
      title: 'Step 1: Draw One Line',
      msg: 'Start at the green dot and drag through every dot in one line to the purple target.',
      doneMsg: 'Nice! You connected every dot cleanly.',
      nodes: [
        { id: 0, x: 70, y: 155 },
        { id: 1, x: 70, y: 65 },
        { id: 2, x: 160, y: 65 },
        { id: 3, x: 250, y: 65 },
        { id: 4, x: 250, y: 155 }
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 3]],
      start: 0,
      end: 4
    },
    {
      title: 'Step 2: Checkpoints In Order',
      msg: 'Visit purple checkpoint 1 before checkpoint 2, then finish at the target!',
      doneMsg: 'Awesome! Checkpoints always follow 1 → 2 → 3.',
      nodes: [
        { id: 0, x: 65, y: 155 },
        { id: 1, x: 65, y: 65, checkpoint: 1 },
        { id: 2, x: 160, y: 65 },
        { id: 3, x: 160, y: 155, checkpoint: 2 },
        { id: 4, x: 255, y: 155 }
      ],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 3]],
      start: 0,
      end: 4
    },
    {
      title: 'Step 3: Avoid Blocked Paths',
      msg: 'Red dashed edges with × are blocked. Route around them to escape!',
      doneMsg: 'You are ready! Tap Finish to jump into World 1.',
      nodes: [
        { id: 0, x: 65, y: 155 },
        { id: 1, x: 160, y: 155 },
        { id: 2, x: 65, y: 65 },
        { id: 3, x: 160, y: 65 },
        { id: 4, x: 255, y: 110 }
      ],
      edges: [
        [0, 1], [0, 2], [2, 3], [1, 3], [3, 4],
        [1, 4, true] // blocked!
      ],
      start: 0,
      end: 4
    }
  ];

  const Tutorial = {
    svg: null,
    stepIdx: 0,
    path: [0],
    completed: false,
    dragging: false,

    init() {
      this.svg = document.getElementById('tutorial-svg');
      if (!this.svg) return;

      document.getElementById('btn-tut-reset')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.resetStep();
      });
      document.getElementById('btn-tut-next')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        if (this.stepIdx < STEPS.length - 1) {
          this.stepIdx++;
          this.resetStep();
        } else {
          this.finish();
        }
      });
      document.getElementById('btn-tutorial-skip')?.addEventListener('click', () => {
        global.OSE.Audio.click();
        this.finish();
      });

      this.bindEvents();
    },

    open() {
      this.stepIdx = 0;
      this.resetStep();
    },

    finish() {
      const data = global.OSE.Storage.get();
      data.tutorialCompleted = true;
      global.OSE.Storage.save();
      global.OSE.App.showScreen('home');
    },

    resetStep() {
      const step = STEPS[this.stepIdx];
      this.path = [step.start];
      this.completed = false;
      this.dragging = false;

      document.getElementById('tutorial-step-title').textContent = step.title;
      document.getElementById('tutorial-msg').textContent = step.msg;
      document.getElementById('btn-tut-next').textContent =
        this.stepIdx === STEPS.length - 1 ? 'Start Playing' : 'Next Step';

      const dots = document.querySelectorAll('#tutorial-dots span');
      dots.forEach((d, i) => {
        d.classList.toggle('active', i === this.stepIdx);
        d.classList.toggle('done', i < this.stepIdx);
      });

      this.render();
    },

    getNextCheckpoint() {
      const step = STEPS[this.stepIdx];
      let next = 1;
      for (const id of this.path) {
        const node = step.nodes.find((n) => n.id === id);
        if (node && node.checkpoint === next) next++;
      }
      return next;
    },

    isEdgeValid(a, b) {
      const step = STEPS[this.stepIdx];
      return step.edges.some(
        (e) => !e[2] && ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))
      );
    },

    isEdgeBlocked(a, b) {
      const step = STEPS[this.stepIdx];
      return step.edges.some(
        (e) => e[2] && ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))
      );
    },

    tryMove(toId) {
      const step = STEPS[this.stepIdx];
      if (this.completed || this.path.includes(toId)) return;
      const head = this.path[this.path.length - 1];

      if (this.isEdgeBlocked(head, toId)) {
        global.OSE.Audio.invalid();
        document.getElementById('tutorial-msg').textContent = 'That edge is blocked! Route around it.';
        return;
      }
      if (!this.isEdgeValid(head, toId)) return;

      const node = step.nodes.find((n) => n.id === toId);
      const nextCp = this.getNextCheckpoint();
      if (node.checkpoint && node.checkpoint !== nextCp) {
        global.OSE.Audio.invalid();
        document.getElementById('tutorial-msg').textContent = `Visit checkpoint ${nextCp} first!`;
        return;
      }
      if (toId === step.end && this.path.length + 1 < step.nodes.length) {
        global.OSE.Audio.invalid();
        document.getElementById('tutorial-msg').textContent = 'Visit every dot before reaching the target!';
        return;
      }

      this.path.push(toId);
      global.OSE.Audio.connect(this.path.length / step.nodes.length);

      if (this.path.length === step.nodes.length && toId === step.end) {
        this.completed = true;
        global.OSE.Audio.levelComplete();
        document.getElementById('tutorial-msg').textContent = step.doneMsg;
      }
      this.render();
    },

    bindEvents() {
      const svg = this.svg;
      const toPt = (ev) => {
        const pt = svg.createSVGPoint();
        pt.x = ev.clientX;
        pt.y = ev.clientY;
        const ctm = svg.getScreenCTM();
        return ctm ? pt.matrixTransform(ctm.inverse()) : { x: 0, y: 0 };
      };
      const hitNode = (pt) => {
        const step = STEPS[this.stepIdx];
        for (const n of step.nodes) {
          if (Math.hypot(pt.x - n.x, pt.y - n.y) < 32) return n.id;
        }
        return null;
      };

      svg.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        global.OSE.Audio.unlock();
        const id = hitNode(toPt(ev));
        if (id === null) return;
        this.dragging = true;
        try { svg.setPointerCapture(ev.pointerId); } catch (_) {}
        if (id !== this.path[this.path.length - 1]) this.tryMove(id);
      });
      svg.addEventListener('pointermove', (ev) => {
        if (!this.dragging) return;
        ev.preventDefault();
        const id = hitNode(toPt(ev));
        if (id !== null && id !== this.path[this.path.length - 1]) this.tryMove(id);
      });
      svg.addEventListener('pointerup', () => { this.dragging = false; });
      svg.addEventListener('pointercancel', () => { this.dragging = false; });
    },

    render() {
      const svg = this.svg;
      const step = STEPS[this.stepIdx];
      svg.innerHTML = '';

      // Edges
      for (const e of step.edges) {
        const a = step.nodes.find((n) => n.id === e[0]);
        const b = step.nodes.find((n) => n.id === e[1]);
        if (e[2]) {
          svg.appendChild(el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'edge-blocked' }));
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          svg.appendChild(el('circle', { cx: mx, cy: my, r: 9, fill: '#260814', stroke: '#ff4d6d', 'stroke-width': 1.8 }));
          const t = el('text', { x: mx, y: my, fill: '#ff4d6d', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 12, 'font-weight': 800 });
          t.textContent = '×';
          svg.appendChild(t);
        } else {
          svg.appendChild(el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'edge-base' }));
        }
      }

      // Active stroke
      if (this.path.length > 1) {
        const d = this.path
          .map((id, i) => {
            const n = step.nodes.find((x) => x.id === id);
            return `${i === 0 ? 'M' : 'L'} ${n.x} ${n.y}`;
          })
          .join(' ');
        svg.appendChild(el('path', { d, fill: 'none', stroke: this.completed ? '#10f0a0' : '#00e5ff', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.9 }));
        svg.appendChild(el('path', { d, fill: 'none', stroke: '#ecfeff', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      }

      // Nodes
      for (const n of step.nodes) {
        const isStart = n.id === step.start;
        const isEnd = n.id === step.end;
        const visited = this.path.includes(n.id);
        const r = isStart || isEnd ? 22 : n.checkpoint ? 20 : 18;
        const fill = isStart ? '#05261f' : isEnd ? '#1f0c3a' : n.checkpoint ? '#1b0f38' : visited ? '#0a2647' : '#07132c';
        const stroke = isStart ? '#10f0a0' : isEnd ? '#c084fc' : n.checkpoint ? '#a855f7' : visited ? '#00e5ff' : '#3f6ca8';
        svg.appendChild(el('circle', { cx: n.x, cy: n.y, r, fill, stroke, 'stroke-width': 4 }));
        if (n.checkpoint) {
          const t = el('text', { x: n.x, y: n.y, class: 'node-label', 'font-size': 13 });
          t.textContent = String(n.checkpoint);
          svg.appendChild(t);
        } else if (isStart) {
          svg.appendChild(el('circle', { cx: n.x, cy: n.y, r: 7, fill: '#6ee7b7' }));
        } else if (isEnd) {
          svg.appendChild(el('circle', { cx: n.x, cy: n.y, r: 9, fill: 'none', stroke: '#f5d0fe', 'stroke-width': 2 }));
          svg.appendChild(el('circle', { cx: n.x, cy: n.y, r: 3.5, fill: '#fff' }));
        }
      }
    }
  };

  global.OSE = global.OSE || {};
  global.OSE.Tutorial = Tutorial;
})(window);
