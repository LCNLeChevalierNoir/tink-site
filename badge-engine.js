/* Badge de dictée — moteur de référence du prototype.
   K est la source unique de la fiche de cotes. Unités : pt (= px CSS) et ms.
   Tout ce qui est animé ici existe dans Core Animation : opacity, transform, bounds, position,
   strokeStart/strokeEnd, strokeColor, backgroundColor, path, CASpringAnimation (mass, stiffness, damping). */
(function () {
  const C = { shell: '#161614', ink: '#1B1A16', sub: '#6E6C63', faint: '#9C9A8F', line: '#C9C7BC', hair: '#DAD8CE', canvas: '#EBE9E2', ivory: '#FBF9F2', accent: '#F4641D', soft: '#B2B0A5', dim: '#8D8B81' };
  const SANS = "'Helvetica Neue', Geist, system-ui, sans-serif";
  const NUM = SANS; // compteur : chiffres à chasse fixe de Helvetica Neue
  const K = {
    C,
    G: { h: 40, r: 20, padL: 12, lamp: 16, gap: 8, gapM: 10, padR: 16, barN: 9, barW: 2, barPitch: 5, barMin: 2, barMax: 20, meterW: 42, lift: 12 },
    SP: { width: { m: 1, k: 380, c: 30 }, enter: { m: 1, k: 420, c: 26 }, pop: { m: 1, k: 520, c: 22 }, settle: { m: 1, k: 480, c: 18 } },
    E: { out: [0.2, 0, 0, 1], inn: [0.4, 0, 1, 1], io: [0.3, 0, 0.2, 1], wave: [0.2, 0.6, 0.35, 1] },
    HOLD: { pasted: 900, silence: 1200, clipboard: 2200, error: 2200 },
    BANDS: { hz: [110, 175, 280, 440, 700, 1100, 1750, 2800, 4400, 7000], p0: [0.7, 0.9, 1, 0.9, 0.56, 0.32, 0.18, 0.13, 0.08], avg: 3000, eps: 0.02, pow: 0.6, base: 0.2 },
    LVL: { hz: 50, up: 25, down: 120, upRM: 60, downRM: 320, floor: 0.04, gamma: 0.6 },
    LABEL: { arming: 'Un instant…', listening: 'Parle', writing: 'J’écris…', pasted: 'Collé', silence: 'Rien entendu', clipboard: 'À coller', error: 'Je n’ai pas pu écrire' },
    LCOL: { arming: C.soft, listening: C.ivory, writing: C.soft, pasted: C.ivory, silence: C.soft, clipboard: C.ivory, error: C.ivory },
    ICON: {
      pasted: ['M3.5 8.5l3 3 6-7'],
      silence: ['M8 8H4.5', 'M8 8h3.5'],
      clipboard: ['M5.75 3.25H4.5a1 1 0 0 0-1 1v8.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-8.5a1 1 0 0 0-1-1h-1.25', 'M6.25 2.25h3.5v2h-3.5z'],
      error: ['M8 1.75a6.25 6.25 0 1 1 0 12.5 6.25 6.25 0 1 1 0-12.5', 'M8 4.75v3.75', 'M8 11.1v.01']
    },
    DRAW: { pasted: [[240, 80]], silence: [[180, 0], [180, 0]], clipboard: [[320, 0], [200, 160]], error: [[280, 0], [120, 180], [1, 280]] }
  };
  const { G, SP, E, HOLD, LVL, BANDS } = K;
  const P0 = BANDS.p0.map(x => x / BANDS.p0.reduce((a, b) => a + b, 0));
  const cb = e => e ? 'cubic-bezier(' + e.join(',') + ')' : 'linear';

  function bez(p) {
    if (!p) return t => t;
    const f = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
    return x => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 16; i++) { if (f(p[0], p[2], t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } return f(p[1], p[3], t); };
  }

  // Valeur animable : ressort (masse, raideur, amortissement) ou interpolation (durée, courbe).
  class Val {
    constructor(x) { this.x = x; this.v = 0; this.m = 0; }
    snap(x) { this.x = x; this.v = 0; this.m = 0; this.then = null; }
    spring(to, p) { this.to = to; this.p = p; this.m = 1; this.then = null; }
    tween(to, dur, e, then) { if (!(dur > 0)) { this.snap(to); if (then) then(); return; } this.a = this.x; this.to = to; this.d = dur; this.t = 0; this.f = bez(e); this.then = then; this.v = 0; this.m = 2; }
    step(dt) {
      if (this.m === 1) {
        const p = this.p, n = Math.max(1, Math.ceil(dt / 2)), h = dt / n / 1000;
        for (let i = 0; i < n; i++) { this.v += (-p.k * (this.x - this.to) - p.c * this.v) / p.m * h; this.x += this.v * h; }
        if (Math.abs(this.x - this.to) < 0.002 && Math.abs(this.v) < 0.02) this.snap(this.to);
      } else if (this.m === 2) {
        this.t += dt; const u = Math.min(1, this.t / this.d); this.x = this.a + (this.to - this.a) * this.f(u);
        if (u >= 1) { this.m = 0; const th = this.then; this.then = null; if (th) th(); }
      }
    }
  }

  function springKF(from, to, p) {
    const out = []; let x = from, v = 0; const h = 1 / 240;
    for (let i = 0; i < 480; i++) {
      if (i % 4 === 0) out.push(x);
      v += (-p.k * (x - to) - p.c * v) / p.m * h; x += v * h;
      if (i > 24 && Math.abs(x - to) < 0.001 && Math.abs(v) < 0.01) break;
    }
    out.push(to);
    return { vals: out, dur: (out.length - 1) * 1000 / 60 };
  }

  const el = (tag, css, parent, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
  const sv = (tag, attrs, parent, css) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (css) e.style.cssText = css; if (parent) parent.appendChild(e); return e; };

  const LOOP = {
    set: new Set(), raf: 0, last: 0,
    tick(t) { const dt = LOOP.last ? Math.min(64, t - LOOP.last) : 16; LOOP.last = t; LOOP.set.forEach(b => b.frame(dt)); LOOP.raf = LOOP.set.size ? requestAnimationFrame(LOOP.tick) : 0; },
    add(b) { LOOP.set.add(b); if (!LOOP.raf) { LOOP.last = 0; LOOP.raf = requestAnimationFrame(LOOP.tick); } },
    remove(b) { LOOP.set.delete(b); }
  };

  // Voix simulée : syllabes à ~3,7 Hz, phrases et pauses. Renvoie un niveau 0..1.
  function voice(t) {
    const phrase = Math.sin(t * 1.9 + 1.3) + Math.sin(t * 0.83);
    if (phrase < -0.9) return 0.015;
    const syl = 0.5 + 0.5 * Math.sin(t * 23 + 2 * Math.sin(t * 3.1));
    const grain = 0.5 + 0.5 * Math.sin(t * 61.7) * Math.sin(t * 37.3);
    return Math.max(0, Math.min(1, 0.1 + 0.66 * syl * (0.55 + 0.45 * grain) + 0.1 * Math.sin(t * 7.3)));
  }

  // Bandes simulées pour la même voix : 9 amplitudes linéaires, des graves aux aigus.
  // Voyelles à deux formants qui glissent d'une syllabe à l'autre, fricatives en attaque, bruit de fond.
  const VOW = [[750, 1300], [280, 2300], [300, 800], [400, 2100], [450, 900], [550, 1800], [280, 1800], [400, 1400]];
  const FRI = [5600, 3200, 6400];
  const bandAt = f => Math.log(f / BANDS.hz[0]) / Math.log(BANDS.hz[9] / BANDS.hz[0]) * 9 - 0.5;
  const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const bump = (i, c, w) => Math.exp(-((i - c) / w) * ((i - c) / w));
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function voiceBands(t, amp) {
    const u = (t * 23 + 2 * Math.sin(t * 3.1) + Math.PI / 2) / (2 * Math.PI), k = Math.floor(u), x = u - k;
    const A = VOW[Math.floor(rnd(k) * 8)], B = VOW[Math.floor(rnd(k + 1) * 8)], g = sstep(0.72, 1, x);
    const p0 = bandAt(170), p1 = bandAt(A[0] + (B[0] - A[0]) * g), p2 = bandAt(A[1] + (B[1] - A[1]) * g), p3 = bandAt(2700);
    const fr = rnd(k + 0.5) < 0.35 ? 1 - sstep(0.12, 0.3, x) : 0, pf = bandAt(FRI[Math.floor(rnd(k + 0.25) * 3)]);
    const out = [];
    for (let i = 0; i < 9; i++) {
      const vow = BANDS.p0[i] * (0.3 * bump(i, p0, 1.2) + bump(i, p1, 0.9) + 0.8 * bump(i, p2, 0.9) + 0.3 * bump(i, p3, 1));
      const fl = 0.85 + 0.15 * Math.sin(t * (31 + 7.3 * i) + i * 1.7);
      out.push(amp * fl * ((1 - fr) * vow + fr * 0.22 * bump(i, pf, 1.1)) + 0.004 * (1 + Math.sin(t * (53 + 11 * i) + i)));
    }
    return out;
  }

  class Badge {
    constructor(host, opt) {
      this.o = Object.assign({ reduce: false, timer: 'toujours', bars: 'orange', freeze: false, rate: 1, level: () => 0, bands: null, onState: null, onTink: null, onFit: null }, opt);
      this.state = 'hidden'; this.vis = false; this.inst = false; this.timers = []; this.loops = [];
      this.w = new Val(0); this.mx = new Val(0); this.tx = new Val(0); this.ty = new Val(8); this.sc = new Val(0.9); this.op = new Val(0);
      this.vs = [this.w, this.mx, this.tx, this.ty, this.sc, this.op];
      this.meterMode = 'off'; this.timerVis = false; this.timerOn = false; this.coreOn = false;
      this.s = 0; this.peak = 0; this.bh = new Array(G.barN).fill(0); this.avg = P0.slice(); this.acc = 0; this.el = 0; this.sec = 0; this.dirty = true;
      this.build(host); this.measure(); LOOP.add(this);
      this._fit = () => this.refit();
      if (document.fonts) { document.fonts.ready.then(this._fit); document.fonts.addEventListener('loadingdone', this._fit); }
      this.timers.push(setTimeout(this._fit, 700));
    }

    build(host) {
      this.host = host;
      this.mover = el('div', 'position:absolute;left:50%;bottom:0;pointer-events:none;transform-origin:50% 50%', host);
      this.shaker = el('div', '', this.mover);
      this.pill = el('div', `position:relative;height:${G.h}px;width:0;border-radius:${G.r}px;overflow:hidden;opacity:0;background:rgba(27,26,22,.94);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:inset 0 0 0 1px rgba(251,249,242,.14),0 6px 24px rgba(27,26,22,.3);font:500 13px/${G.h}px ${SANS};white-space:nowrap;-webkit-user-select:none;user-select:none;-webkit-font-smoothing:antialiased`, this.shaker);
      const svg = sv('svg', { viewBox: '0 0 16 16', width: 16, height: 16 }, this.pill, `position:absolute;left:${G.padL}px;top:${(G.h - 16) / 2}px;overflow:visible`);
      const o8 = 'transform-origin:8px 8px;';
      const circ = { cx: 8, cy: 8, r: 5, fill: 'none', 'stroke-width': 1.5 };
      this.rip = sv('circle', Object.assign({ stroke: C.accent, 'vector-effect': 'non-scaling-stroke' }, circ), svg, o8 + 'opacity:0');
      this.ring = sv('g', {}, svg, o8);
      this.track = sv('circle', Object.assign({ stroke: C.ivory, 'stroke-opacity': 0.22 }, circ), this.ring);
      this.arc = sv('circle', Object.assign({ stroke: C.soft, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, transform: 'rotate(-90 8 8)' }, circ), this.ring, 'stroke-dashoffset:1');
      this.core = sv('circle', { cx: 8, cy: 8, r: 5.75, fill: C.accent }, svg, o8 + 'transform:scale(0)');
      this.icons = {};
      for (const k in K.ICON) {
        const g = sv('g', { fill: 'none', stroke: k === 'silence' ? C.soft : C.ivory, 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg, o8 + 'opacity:0');
        g.p = K.ICON[k].map(d => sv('path', { d, pathLength: 1, 'stroke-dasharray': 1 }, g, 'stroke-dashoffset:1'));
        this.icons[k] = g;
      }
      this.lab = {};
      const x0 = G.padL + G.lamp + G.gap;
      for (const k in K.LABEL) this.lab[k] = el('span', `position:absolute;left:${x0}px;top:0;opacity:0;color:${K.LCOL[k]}`, this.pill, K.LABEL[k]);
      el('span', `color:${C.dim};margin:0 6px`, this.lab.clipboard, '·');
      this.kv = el('span', 'display:inline-block', this.lab.clipboard, '⌘V');
      this.meter = el('div', `position:absolute;left:0;top:${(G.h - G.barMax) / 2}px;width:${G.meterW}px;height:${G.barMax}px;opacity:0`, this.pill);
      this.bars = Array.from({ length: G.barN }, (_, i) => el('div', `position:absolute;left:${i * G.barPitch}px;top:0;bottom:0;margin:auto 0;width:${G.barW}px;height:${G.barMin}px;border-radius:${G.barW / 2}px;background:${C.accent}`, this.meter));
      this.timer = el('span', `position:absolute;left:0;top:0;opacity:0;color:${C.soft};font:400 12px/${G.h}px ${NUM};font-variant-numeric:tabular-nums`, this.pill, '0:00');
    }

    measure() { this.lw = {}; for (const k in this.lab) this.lw[k] = this.lab[k].offsetWidth; }
    refit() { this.measure(); const L = this.layout(); if (L) { this.w.snap(L.w); if (L.mx != null) this.mx.snap(L.mx); if (L.tx != null) this.tx.snap(L.tx); this.dirty = true; } if (this.o.onFit) this.o.onFit(); }
    widths() {
      const r = {};
      for (const k in this.lab) { let x = G.padL + G.lamp + G.gap + this.lw[k]; if (k === 'listening' || k === 'writing') x += G.gapM + G.meterW; if (k === 'listening' && this.o.timer !== 'jamais') x += G.gapM + this.timer.offsetWidth; r[k] = x + G.padR; }
      return r;
    }
    layout() {
      const st = this.state; if (st === 'hidden') return null;
      const L = {}; let x = G.padL + G.lamp + G.gap + this.lw[st];
      if (st === 'listening' || st === 'writing') { x += G.gapM; L.mx = x; x += G.meterW; }
      if (st === 'listening' && this.timerOn) { x += G.gapM; L.tx = x; x += this.timer.offsetWidth; }
      L.w = x + G.padR; return L;
    }

    set(opts) { Object.assign(this.o, opts); }
    emit() { if (this.o.onState) this.o.onState(this.state); }
    after(ms, fn) { this.timers.push(setTimeout(fn, ms / this.o.rate)); }
    clear() { this.timers.forEach(clearTimeout); this.timers = []; this.loops.forEach(a => a.cancel()); this.loops = []; }
    destroy() { this.clear(); LOOP.remove(this); if (document.fonts) document.fonts.removeEventListener('loadingdone', this._fit); if (this.mover.parentNode) this.mover.parentNode.removeChild(this.mover); }
    hideNow() { this.clear(); this.state = 'hidden'; this.vis = false; this.op.snap(0); this.dirty = true; }
    // fn enfoncée pendant un résultat : la disparition attend la fin des 300 ms de doute.
    hold(on) { this.held = on; if (!on && this.due) { this.due = false; this.go('hidden'); } }

    // Interpolation d'une propriété depuis sa valeur à l'écran.
    tw(e, prop, to, dur, o) {
      o = o || {};
      const from = o.from != null ? o.from : getComputedStyle(e)[prop];
      e.getAnimations().forEach(a => { if (a.p === prop) a.cancel(); });
      e.style[prop] = to;
      if ((this.inst && !o.force) || !(dur > 0)) return;
      const a = e.animate({ [prop]: [from, to] }, { duration: dur, delay: o.delay || 0, easing: cb(o.ease), fill: 'backwards' });
      a.p = prop; a.playbackRate = this.o.rate;
    }
    spr(e, from, to, p, delay) {
      const k = springKF(from, to, p);
      e.getAnimations().forEach(a => { if (a.p === 'transform') a.cancel(); });
      e.style.transform = 'scale(' + to + ')';
      const a = e.animate({ transform: k.vals.map(v => 'scale(' + v.toFixed(4) + ')') }, { duration: k.dur, delay: delay || 0, fill: 'backwards' });
      a.p = 'transform'; a.playbackRate = this.o.rate;
    }
    fx(e, kf, opt, keep) { const a = e.animate(kf, opt); a.playbackRate = this.o.rate; if (keep) this.loops.push(a); return a; }

    labels(st) {
      const rm = this.o.reduce;
      for (const k in this.lab) {
        const e = this.lab[k];
        if (k === st) { if (e.style.opacity !== '1') this.tw(e, 'opacity', 1, rm ? 120 : 140, { ease: rm ? null : E.out }); }
        else if (e.style.opacity !== '0') this.tw(e, 'opacity', 0, rm ? 120 : 80, { ease: rm ? null : E.inn });
      }
    }

    coreSet(on) {
      if (on === this.coreOn) return; this.coreOn = on;
      const rm = this.o.reduce, c = this.core;
      if (rm) { if (on) { this.tw(c, 'opacity', 0, 0); this.tw(c, 'transform', 'scale(1)', 0); this.tw(c, 'opacity', 1, 120); } else this.tw(c, 'opacity', 0, 120); }
      else if (on) { this.tw(c, 'opacity', 1, 0); if (this.inst) this.tw(c, 'transform', 'scale(1)', 0); else this.spr(c, 0, 1, SP.pop); }
      else this.tw(c, 'transform', 'scale(0)', 140, { ease: E.inn });
    }

    lamp(st) {
      const rm = this.o.reduce, I = this.icons, icon = I[st];
      for (const k in I) if (k !== st && I[k].style.opacity !== '0') this.tw(I[k], 'opacity', 0, 90);
      if (icon) {
        this.coreSet(false);
        if (st === 'pasted' && !rm) { this.tw(this.arc, 'strokeDashoffset', 0, 0); this.tw(this.arc, 'stroke', C.ivory, 0); this.tw(this.ring, 'transform', 'scale(1.7)', 380, { ease: E.out }); this.tw(this.ring, 'opacity', 0, 380, { ease: E.out }); }
        else { this.tw(this.ring, 'opacity', 0, 120, { ease: rm ? null : E.inn }); this.tw(this.ring, 'transform', 'scale(0.6)', rm ? 0 : 120, { ease: E.inn }); }
        this.tw(icon, 'opacity', 1, rm ? 120 : 60, { force: true });
        icon.p.forEach((p, i) => { const d = K.DRAW[st][i]; this.tw(p, 'strokeDashoffset', 0, rm ? 0 : d[0], { from: 1, delay: d[1], ease: E.io, force: true }); });
        if (st === 'pasted' && !rm) this.spr(icon, 0.6, 1, SP.pop, 80);
        return;
      }
      this.tw(this.ring, 'transform', 'scale(1)', 0); this.tw(this.ring, 'opacity', 1, 100);
      if (st === 'arming') {
        this.coreSet(false); this.tw(this.arc, 'stroke', C.soft, 0);
        if (rm) this.tw(this.arc, 'strokeDashoffset', 0, 0); else this.tw(this.arc, 'strokeDashoffset', 0.15, 600, { from: 1, ease: E.out, force: true });
      } else if (st === 'listening') {
        this.tw(this.arc, 'strokeDashoffset', 0, rm ? 0 : 100); this.tw(this.arc, 'stroke', C.accent, rm ? 120 : 100);
        this.coreSet(true);
        if (!rm && !this.inst) this.fx(this.rip, [{ transform: 'scale(1)', opacity: 0.6 }, { transform: 'scale(3.4)', opacity: 0 }], { duration: 520, easing: cb(E.wave) });
      } else {
        this.tw(this.arc, 'strokeDashoffset', 0, 0); this.tw(this.arc, 'stroke', C.dim, rm ? 120 : 160); this.coreSet(false);
      }
    }

    meterSet(mode) {
      const rm = this.o.reduce, prev = this.meterMode, r = this.o.rate, live = this.o.bars === 'ivoire' ? C.ivory : C.accent;
      this.meterMode = mode;
      if (mode === 'off') { if (prev !== 'off') this.tw(this.meter, 'opacity', 0, rm ? 120 : 80); return; }
      if (prev === 'off') {
        this.bars.forEach(b => { b.style.transition = 'none'; b.style.height = G.barMin + 'px'; });
        this.tw(this.meter, 'opacity', 1, rm ? 120 : 0);
        if (!rm && !this.inst) this.bars.forEach((b, i) => this.fx(b, { opacity: [0, 1] }, { duration: 120, delay: 60 + 25 * Math.abs(i - 4), fill: 'backwards' }));
      }
      if (mode === 'live') this.bars.forEach(b => { this.tw(b, 'opacity', 1, 0); b.style.transition = 'height ' + 40 / r + 'ms linear'; b.style.background = live; });
      else {
        this.bars.forEach((b, i) => {
          b.style.transition = this.inst ? 'none' : 'height ' + 160 / r + 'ms ' + cb(E.io) + ', background-color ' + 160 / r + 'ms linear';
          b.style.height = G.barMin + 'px'; b.style.background = C.soft;
          if (rm) { this.tw(b, 'opacity', 1, 0); this.fx(b, { opacity: [1, 0.35] }, { duration: 1200, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }, true); }
          else {
            this.tw(b, 'opacity', 0.3, 160);
            this.fx(b, [{ opacity: 0.3, transform: 'scale(1)', offset: 0, easing: 'ease-in-out' }, { opacity: 1, transform: 'scale(1.6)', offset: 0.2, easing: 'ease-in-out' }, { opacity: 0.3, transform: 'scale(1)', offset: 0.45 }, { opacity: 0.3, transform: 'scale(1)', offset: 1 }], { duration: 1080, delay: 160 + 70 * i, iterations: Infinity }, true);
          }
        });
      }
    }

    timerSet(on) {
      if (on === this.timerVis) return; this.timerVis = on;
      const rm = this.o.reduce;
      this.tw(this.timer, 'opacity', on ? 1 : 0, rm ? 120 : on ? 160 : 80, { delay: on && !rm ? 100 : 0 });
    }

    relayout() {
      const L = this.layout(), rm = this.o.reduce; if (!L) return;
      const tWas = this.timerVis; this.timerSet(this.timerOn);
      if (rm) this.w.snap(L.w); else this.w.spring(L.w, SP.width);
      if (L.tx != null) { if (tWas && !rm) this.tx.spring(L.tx, SP.width); else this.tx.snap(L.tx); }
      this.dirty = true;
    }

    go(st) {
      const o = this.o, rm = o.reduce, wasVis = this.vis, mWas = this.meterMode !== 'off', tWas = this.timerVis;
      this.clear(); this.due = false; this.held = false;
      if (st === 'hidden') {
        this.state = st;
        if (wasVis) { this.vis = false; this.op.tween(0, rm ? 120 : 160, rm ? null : E.inn); if (!rm) { this.ty.tween(6, 180, E.inn); this.sc.tween(0.96, 180, E.inn); } }
        return this.emit();
      }
      this.state = st; this.vis = true; this.inst = this.op.x < 0.05;
      if (st === 'listening') { this.el = 0; this.sec = 0; this.acc = 0; this.s = 0; this.peak = 0; this.bh.fill(0); this.timer.textContent = '0:00'; }
      this.timerOn = st === 'listening' && o.timer === 'toujours';
      this.labels(st); this.lamp(st); this.meterSet(st === 'listening' ? 'live' : st === 'writing' ? 'wave' : 'off'); this.timerSet(this.timerOn);
      const L = this.layout(), sp = !this.inst && !rm;
      const mv = (v, to, was) => { if (to == null) return; if (sp && was) v.spring(to, SP.width); else v.snap(to); };
      mv(this.w, L.w, true); mv(this.mx, L.mx, mWas); mv(this.tx, L.tx, tWas);
      if (rm) { this.ty.snap(0); this.sc.snap(1); }
      if (this.inst || !wasVis) {
        this.op.tween(1, rm ? 120 : 100, null);
        if (!rm) { if (this.inst) { this.ty.snap(8); this.sc.snap(0.9); } this.ty.spring(0, SP.enter); this.sc.spring(1, SP.enter); }
      } else if (!rm) {
        if (st === 'pasted') this.sc.tween(0.955, 80, E.out, () => this.sc.spring(1, SP.settle));
        if (st === 'error') this.fx(this.shaker, { transform: [0, -4, 4, -2.5, 2.5, 0].map(x => 'translateX(' + x + 'px)') }, { duration: 360, easing: 'ease-in-out' });
      }
      if (st === 'clipboard' && !rm) this.fx(this.kv, { transform: ['scale(1)', 'scale(1.14)', 'scale(1)'] }, { duration: 360, delay: 320, easing: 'ease-in-out' });
      if (st === 'listening' && o.onTink) o.onTink();
      if (HOLD[st] && !o.freeze) this.after(HOLD[st], () => { if (this.held) this.due = true; else this.go('hidden'); });
      this.inst = false; this.dirty = true; this.emit();
    }

    // Un échantillon (50 Hz). Le niveau global donne l'amplitude v ; les 9 bandes donnent la forme f[i].
    // Chaque bande est rapportée à sa propre moyenne lente (this.avg), puis chaque barre est lissée (montée/retombée).
    sample() {
      const rm = this.o.reduce, raw = Math.max(0, Math.min(1, this.o.level()));
      const tau = raw > this.s ? (rm ? LVL.upRM : LVL.up) : (rm ? LVL.downRM : LVL.down), step = 1000 / LVL.hz;
      this.s += (raw - this.s) * (1 - Math.exp(-step / tau));
      this.peak = Math.max(this.peak, this.s);
      const v = Math.pow(Math.max(0, (raw - LVL.floor) / (1 - LVL.floor)), LVL.gamma), b = v > 0 && this.o.bands ? this.o.bands() : null;
      let f = null, sum = 0;
      if (b) for (let i = 0; i < G.barN; i++) sum += b[i];
      if (sum > 0) {
        const ka = 1 - Math.exp(-step / BANDS.avg); let mx = 0; f = [];
        for (let i = 0; i < G.barN; i++) { const d = b[i] / sum; this.avg[i] += (d - this.avg[i]) * ka; f[i] = d / (this.avg[i] + BANDS.eps); if (f[i] > mx) mx = f[i]; }
        for (let i = 0; i < G.barN; i++) f[i] = Math.pow(f[i] / mx, BANDS.pow);
      }
      const up = 1 - Math.exp(-step / (rm ? LVL.upRM : LVL.up)), dn = 1 - Math.exp(-step / (rm ? LVL.downRM : LVL.down));
      for (let i = 0; i < G.barN; i++) {
        const c = v * (f ? BANDS.base + (1 - BANDS.base) * f[i] : 1);
        this.bh[i] += (c - this.bh[i]) * (c > this.bh[i] ? up : dn);
        this.bars[i].style.height = (G.barMin + (G.barMax - G.barMin) * this.bh[i]).toFixed(2) + 'px';
      }
    }

    frame(dt) {
      dt *= this.o.rate;
      let act = this.dirty;
      for (const v of this.vs) { if (v.m) act = true; v.step(dt); }
      if (act) {
        this.dirty = false;
        this.pill.style.width = this.w.x.toFixed(2) + 'px';
        this.pill.style.opacity = this.op.x.toFixed(3);
        this.mover.style.transform = 'translate(-50%,' + this.ty.x.toFixed(2) + 'px) scale(' + this.sc.x.toFixed(4) + ')';
        this.meter.style.transform = 'translateX(' + this.mx.x.toFixed(2) + 'px)';
        this.timer.style.transform = 'translateX(' + this.tx.x.toFixed(2) + 'px)';
      }
      if (this.state !== 'listening') return;
      this.acc += dt; this.el += dt;
      let n = 0; while (this.acc >= 20 && n++ < 6) { this.acc -= 20; this.sample(); }
      if (this.acc >= 20) this.acc = 0;
      const sec = Math.floor(this.el / 1000);
      if (sec !== this.sec) {
        this.sec = sec;
        const txt = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), len = this.timer.textContent.length;
        this.timer.textContent = txt;
        const on = this.o.timer === 'toujours' || (this.o.timer === 'après 5 s' && sec >= 5);
        if (on !== this.timerOn || txt.length !== len) { this.timerOn = on; this.relayout(); }
      }
    }
  }

  window.DictationBadge = { Badge, K, voice, voiceBands };
})();
