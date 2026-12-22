// M2-L02 4-1「水はどこへ届くか」の動く図(D-066)
// 天井に当てた水は、天井に沿って反対側の壁へ運ばれる [S-647 pp.48, 61](断面)。
// 外からは(立つ位置を5か所に変えても)見通せる範囲だけ、入ればどこへでもかけられる [S-647 p.58](平面)。平面の濡れた面は、筒先から見通せる面を計算して描く。
// 数値は出さない(SHOWS は空)。
import { svg, ticker, reduceMotion, stageSvg, caseButtons, playControls, smooth, defs, particlePool, rng } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'ceil', label: '天井に当てる', dur: 6.6,
    result: '水は天井で跳ね返って部屋の中央に落ちるのではなく、天井に沿って反対側の壁へ運ばれた。天井にできるだけ急な角度で当てると、最も多くの面が濡れた。' },
  { key: 'out', label: '開口の外から', dur: 9,
    result: '放水の効果は見通せる範囲に限られた。部屋の外から、すべての面に水をかけることはできない。' },
  { key: 'in', label: '部屋に入って', dur: 8.4,
    result: '部屋に入れば、筒先や体を動かして、どこへでも水をかけられる。' },
];

const X0 = 120, X1 = 384, Y0 = 20, Y1 = 202, OP = [90, 134]; // 部屋と開口
const PX = 262, PY = 100;                                    // 平面: 間仕切り(上の壁から PY まで)
const OUT = [62, 112], OUTS = [[100, 66], [80, 84], [100, 158], [80, 140], OUT], P1 = [182, 114], P2 = [318, 122];     // 平面: 隊員の位置
const SEG = [                                                // 平面: 水が当たる面
  [X0, Y0, X1, Y0], [X1, Y0, X1, Y1], [X0, Y1, X1, Y1], [X0, Y0, X0, OP[0]], [X0, OP[1], X0, Y1], [PX, Y0, PX, PY],
];
const rangeOf = ([x, y]) => [Math.atan2(OP[0] + 1 - y, X0 - x), Math.atan2(OP[1] - 1 - y, X0 - x)]; // 外の位置から、開口を通せる向き

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'ceil', t = 0, playing = false, ph = 0, acc = 0, last = null, r = rng(17);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '水の入れ方', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 264',
    title: '放水がどこへ届くかの模式図',
    desc: '1つめは部屋の断面。外から天井へ急な角度で当てた水は、天井に沿って反対側の壁へ流れ、壁を伝って落ちる。2つめと3つめは間仕切りのある部屋の平面図。開口の外からは、立つ位置を変えても見通せる面だけが濡れ、間仕切りの陰や開口の横の壁には届かない。部屋に入って筒先と体を動かすと、すべての面に水が届く。',
  });
  defs(root);
  const W = 'stroke: var(--an-wall)', B = 'stroke: var(--an-water)';
  const T = (parent, attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  svg('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, style: 'fill: var(--an-room)' }, root);

  // ---- 断面 ----
  const gC = svg('g', {}, root);
  svg('path', { d: `M${X0},${OP[0]} V${Y0} H${X1} V${Y1} H16 M${X0},${OP[1]} V${Y1}`, fill: 'none', style: W, 'stroke-width': 4 }, gC);
  const NZ = [88, 172], HIT = 180;
  const film = svg('path', { d: `M${HIT},${Y0 + 5} H${X1 - 5} V${Y1 - 4} H296`, fill: 'none', style: B, 'stroke-width': 6, opacity: 0.75, 'stroke-linejoin': 'round' }, gC);
  const FL = (X1 - 5 - HIT) + (Y1 - 9 - Y0) + (X1 - 5 - 296);
  const jetC = svg('path', { fill: 'none', style: B, 'stroke-width': 4 }, gC);
  svg('circle', { cx: 52, cy: 132, r: 10, style: 'fill: var(--an-crew)' }, gC);
  svg('path', { d: 'M41,144 L63,144 L66,172 L60,200 H50 L51,176 L46,200 H36 L40,172 Z', style: 'fill: var(--an-crew)' }, gC);
  svg('path', { d: `M30,186 Q56,176 ${NZ[0] - 2},${NZ[1] + 3}`, fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 6, 'stroke-linecap': 'round' }, gC);
  const ghost = svg('g', { opacity: 0 }, gC);
  svg('path', { d: `M${HIT + 4},${Y0 + 12} Q226,86 246,${Y1 - 6}`, fill: 'none', style: W, 'stroke-width': 2, 'stroke-dasharray': '5 5' }, ghost);
  svg('path', { d: 'M212,90 l16,16 m0,-16 l-16,16', style: 'stroke: var(--an-edge)', 'stroke-width': 3 }, ghost);
  T(ghost, { x: 246, y: 96 }, '跳ね返って中央へ'); T(ghost, { x: 246, y: 114 }, '落ちるのではない');
  const splash = particlePool(svg('g', {}, gC), 'fill: var(--an-water)', 2);

  // ---- 平面 ----
  const gP = svg('g', {}, root);
  svg('path', { d: `M${X0},${OP[0]} V${Y0} H${X1} V${Y1} H${X0} V${OP[1]} M${PX},${Y0} V${PY}`, fill: 'none', style: W, 'stroke-width': 4 }, gP);
  T(gP, { x: 4, y: 18 }, '(上から見た図)');
  const jetP = svg('line', { style: B, 'stroke-width': 3, opacity: 0 }, gP);
  const pieces = [];
  SEG.forEach(([ax, ay, bx, by], si) => {
    const len = Math.hypot(bx - ax, by - ay), n = Math.round(len / 7);
    for (const side of si === 5 ? [-1, 1] : [0]) for (let i = 0; i < n; i++) {
      const x1 = ax + (bx - ax) * i / n, y1 = ay + (by - ay) * i / n, x2 = ax + (bx - ax) * (i + 1) / n, y2 = ay + (by - ay) * (i + 1) / n;
      const ox = si === 1 ? -4 : si === 3 || si === 4 ? 4 : side * 4, oy = si === 0 ? 4 : si === 2 ? -4 : 0;
      pieces.push({ si, side, i, n, wet: false, el: svg('line', { x1: x1 + ox, x2: x2 + ox, y1: y1 + oy, y2: y2 + oy, 'stroke-width': 5, opacity: 0 }, gP) });
    }
  });
  const man = svg('g', {}, gP);
  const hose = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 4, 'stroke-linecap': 'round' }, gP);
  gP.insertBefore(hose, man);
  svg('circle', { r: 9, style: 'fill: var(--an-crew)' }, man);
  const nozP = svg('line', { x1: 0, y1: 0, style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, man);
  T(gP, { x: 2, y: 84 }, '隊員'); 
  const opT = T(gP, { x: X0 - 4, y: 160, 'text-anchor': 'end' }, '開口');
  T(gP, { x: PX + 14, y: 60 }, '間仕切り');

  const line1 = T(root, { x: 200, y: 233, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T(root, { x: 200, y: 252, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 筒先から角度 a の向きで、最初に当たる面
  function cast([px, py], a) {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = null;
    SEG.forEach(([ax, ay, bx, by], si) => {
      const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) return;
      const s = ((ax - px) * ey - (ay - py) * ex) / den, u = ((ax - px) * dy - (ay - py) * dx) / den;
      if (s > 1 && u >= 0 && u <= 1 && (!best || s < best.s)) best = { s, u, si, side: si === 5 ? (dx > 0 ? -1 : 1) : 0, x: px + dx * s, y: py + dy * s };
    });
    return best;
  }
  function wetAt(pos, a) {
    const h = cast(pos, a);
    if (!h) return null;
    for (const p of pieces) if (p.si === h.si && p.side === h.side && Math.abs(p.i + 0.5 - h.u * p.n) <= 0.9) p.wet = true;
    return h;
  }
  const sweepAll = (pos, a0, a1) => { for (let a = a0; a <= a1; a += 0.006) wetAt(pos, a); };

  // 時刻ごとの隊員の位置と筒先の向き(on は放水しているか)
  function pose() {
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    if (key === 'out') { // 外の5か所から順に、開口を通せる向きをすべて振る
      const i = Math.max(0, Math.min(4, Math.floor((t - 0.4) / 1.5))), a = 0.4 + 1.5 * i, b = a + 1.15;
      const pos = t > b && i < 4 ? mix(OUTS[i], OUTS[i + 1], smooth(b, a + 1.5, t)) : OUTS[i], [r0, r1] = rangeOf(OUTS[i]);
      return { pos, a: r0 + (r1 - r0) * smooth(a, b, t), on: t >= a && t < b };
    }
    if (t < 1.2) return { pos: mix(OUT, P1, smooth(0, 1.2, t)), a: 0, on: false };
    if (t < 4.1) return { pos: P1, a: Math.PI * 2 * smooth(1.2, 4.1, t) + Math.PI, on: true };
    if (t < 5) return { pos: mix(P1, P2, smooth(4.1, 5, t)), a: 0, on: false };
    return { pos: P2, a: Math.PI * 2 * Math.min(1, smooth(5, 7.6, t)) + Math.PI, on: t < 7.6 };
  }

  const STATUS = {
    ceil: [[1.2, '天井に、急な角度で当てる', ''], [4.2, '天井に沿って、反対側の壁へ流れる', ''], [Infinity, '当たった面に沿って流れる', '壁を伝って落ちる']],
    out: [[1.6, '見通せる範囲だけが濡れる', ''], [7.6, '立つ位置を変えて、かけ直す', ''], [Infinity, '外からは、全部の面にかけられない', '橙の面には、位置を変えても届いていない']],
    in: [[1.2, '部屋に入る', ''], [4.1, '筒先を動かして、周りの面にかける', ''], [7.6, '体も動かして、陰の面にかける', ''], [Infinity, '入れば、どこへでも水をかけられる', '']],
  };

  function draw(jet = null) {
    const plan = key !== 'ceil';
    gC.setAttribute('display', plan ? 'none' : 'inline'); gP.setAttribute('display', plan ? 'inline' : 'none');
    if (!plan) {
      const k = smooth(0.2, 0.9, t), f = smooth(0.9, 4.6, t), on = t > 0.2 && (playing ? t < 6 : true);
      const dx = HIT - NZ[0], dy = Y0 + 4 - NZ[1];
      jetC.setAttribute('d', on ? `M${NZ[0]},${NZ[1]} L${(NZ[0] + dx * k).toFixed(1)},${(NZ[1] + dy * k).toFixed(1)}` : '');
      film.setAttribute('stroke-dasharray', `${(FL * f).toFixed(1)} ${FL + 10}`);
      film.setAttribute('display', f > 0 ? 'inline' : 'none');
      ghost.setAttribute('opacity', smooth(1.6, 2.4, t).toFixed(2));
    } else {
      const p = pose(), a = p.a;
      opT.setAttribute('opacity', p.pos[0] > 66 && p.pos[1] > 124 ? 0 : 1); // 隊員と重なる間は隠す
      man.setAttribute('transform', `translate(${p.pos[0].toFixed(1)} ${p.pos[1].toFixed(1)})`);
      nozP.setAttribute('x2', (17 * Math.cos(a)).toFixed(1)); nozP.setAttribute('y2', (17 * Math.sin(a)).toFixed(1));
      hose.setAttribute('d', `M4,${OUT[1] + 12} Q40,${OUT[1] + 14} ${p.pos[0].toFixed(1)},${p.pos[1].toFixed(1)}`);
      jetP.setAttribute('opacity', jet ? 0.8 : 0);
      if (jet) for (const [k, v] of Object.entries({ x1: p.pos[0] + 17 * Math.cos(a), y1: p.pos[1] + 17 * Math.sin(a), x2: jet.x, y2: jet.y })) jetP.setAttribute(k, v.toFixed(1));
      const miss = key === 'out' ? smooth(7.6, 8.4, t) : 0;
      for (const q of pieces) { q.el.setAttribute('style', `stroke: var(${q.wet ? '--an-water' : '--an-heat'})`); q.el.setAttribute('opacity', q.wet ? 0.9 : (0.9 * miss).toFixed(2)); }
    }
    const st = STATUS[key].find(([until]) => t < until);
    line1.textContent = t <= 0 ? '水は、当たった面に沿って流れる' : st[1];
    if (t <= 0 && plan) line1.textContent = '濡れた面を青で示す';
    line2.textContent = t <= 0 ? '' : st[2];
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6; acc += dt;
    let jet = null;
    if (key === 'ceil') {
      while (acc > 0.05) { acc -= 0.05; if (t > 0.9 && t < 6) splash.add({ x: HIT, y: Y0 + 6 + r() * 5, vx: 150 + r() * 60, vy: 0, life: 1.05 }); }
      splash.step(dt, p => { if (p.x > X1 - 12) { p.x = X1 - 8; p.vx = 0; p.vy = 150; p.life = Math.max(p.life, p.age + 0.3); } if (p.y > Y1 - 8) p.life = 0; });
    } else {
      const p = pose();
      if (p.on) {
        const same = last && last.pos[0] === p.pos[0] && last.pos[1] === p.pos[1], a0 = same ? last.a : p.a, n = Math.max(1, Math.ceil(Math.abs(p.a - a0) / 0.012));
        for (let i = 1; i <= n; i++) jet = wetAt(p.pos, a0 + (p.a - a0) * i / n);
      }
      last = p.on ? p : null;
    }
    draw(jet);
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() {
    playing = false; t = cur().dur; splash.clear();
    if (key === 'out') for (const p of OUTS) sweepAll(p, ...rangeOf(p));
    if (key === 'in') { sweepAll(P1, 0, Math.PI * 2); sweepAll(P2, 0, Math.PI * 2); }
    draw(); ctl.done(cur().result);
  }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; last = null; r = rng(17); splash.clear(); for (const p of pieces) p.wet = false; ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
