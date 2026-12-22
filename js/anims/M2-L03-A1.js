// M2-L03 4-1「流量が足りないと消えない」の動く図(D-066)
// 流量を変えると、消えるまでの時間と使う水の量が変わる [S-008 p.5]。水の量の曲線は「釣り針」の形で、最小になる流量がある [S-652 p.25]。
// 本文に軸の値がないので、2つのグラフに目盛りは付けない。曲線は形だけを示す模式の式で描く。
// 4つめの場合は NIST の実験 [S-654 p.1]。3つの流量と結果だけを示し、時間は出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth, arrowMarker } from './lib.js';

export const SHOWS = ['2.44m', '16.3 L', '36.5 L', '79 L'];

const CASES = [
  { key: 'low', label: '足りない', q: 0.8,
    result: '臨界流量を下回ると、どれだけ流しても消えない。時間も、使う水も増え続ける。' },
  { key: 'opt', label: '少し上回る', q: 1.4,
    result: '臨界流量を少し上回ると、早く消える。使う水の量が最小になる、最適な流量がある。' },
  { key: 'high', label: '大きく上回る', q: 2.6,
    result: '大きく上回っても、消えるまでの時間はあまり縮まず、使う水が大きく増える。隊員がより安全になるというデータは乏しい。' },
  { key: 'nist', label: 'NIST の実験', q: 0,
    result: '一辺2.44mの燃焼室の木材の火では、毎分16.3 Lでは抑えられず、毎分36.5 Lでようやく抑え、毎分79 Lで確実に消えた。' },
];

// 模式の式(流量 q は臨界流量を1とする)。時間は臨界流量に近いほど限りなく長く、上げるとある長さに近づく
const time = q => 1 + 0.16 / (q - 1), water = q => q * time(q);
const SEC = 1.8, WAIT = 0.6, TMAX = 2.2, WMAX = 3.4, QMAX = 3;   // SEC: 式の時間1を何秒で見せるか
const GY0 = 150, GY1 = 230;
const G = [{ x: 26, title: '消えるまでの時間', f: time, max: TMAX }, { x: 226, title: '使う水の量', f: water, max: WMAX }], GW = 150;
const FL = 112, NZ = [66, 74], FX = [276, 330];                  // 部屋の床、筒先、燃えている物
const BOX = [[16, '毎分16.3 L', '抑えられない', 16.3, 0.92], [144, '毎分36.5 L', 'ようやく抑える', 36.5, 0.28], [272, '毎分79 L', '確実に消えた', 79, 0]];

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'low', t = 0, playing = false, ph = 0, acc = [0, 0, 0], r = rng(71);
  const cur = () => CASES.find(c => c.key === key);
  const need = c => (c.q > 1 ? time(c.q) : WMAX / c.q);          // 消えるまで(足りない場合は、水のグラフの上の端まで)
  const dur = c => (c.key === 'nist' ? 6 : WAIT + need(c) * SEC + 1);

  caseButtons(stage, '流量', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 296',
    title: '流量と、消えるまでの時間・使う水の量の模式図',
    desc: '上は筒先から燃えている物へ水をかける部屋の断面。下は、横軸が流量のグラフが2つで、左が消えるまでの時間、右が使う水の量。臨界流量より少ないと棒が伸び続けて曲線に届かず、火は消えない。少し上回ると早く消え、水の量は最も少ない。大きく上回っても時間はあまり縮まず、水の量が増える。4つめは NIST の実験で、3つの燃焼室に違う流量の噴霧をかけた結果を並べる。',
  });
  const ids = defs(root), up = arrowMarker(root, 'fill: var(--an-water)', 1.9);
  const T = (parent, attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const W = 'stroke: var(--an-wall)', B = 'fill: var(--an-water)';

  // ---- 部屋とグラフ ----
  const gM = svg('g', {}, root);
  svg('rect', { x: 14, y: 10, width: 372, height: FL - 10, style: 'fill: var(--an-room)' }, gM);
  svg('path', { d: `M14,10 H386 V${FL} H14`, fill: 'none', style: W, 'stroke-width': 4 }, gM);
  const dropsM = particlePool(svg('g', {}, gM), B, 2.2), steamM = particlePool(svg('g', {}, gM), 'fill: var(--an-steam); stroke: var(--an-steam-edge)', 5);
  svg('rect', { x: FX[0], y: FL - 16, width: FX[1] - FX[0], height: 16, rx: 4, style: 'fill: var(--an-fuel)' }, gM);
  const flameM = svg('path', { d: flameD(FX[0], FX[1], FL - 16, 26), fill: `url(#${ids.flame})` }, gM);
  svg('path', { d: `M14,96 Q36,92 ${NZ[0] - 18},${NZ[1] + 3}`, fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 7, 'stroke-linecap': 'round' }, gM);
  svg('path', { d: `M${NZ[0] - 20},${NZ[1] - 4} L${NZ[0]},${NZ[1] - 7} V${NZ[1] + 7} L${NZ[0] - 20},${NZ[1] + 9} Z`, style: 'fill: var(--an-crew)' }, gM);
  T(gM, { x: 24, y: 32 }, '筒先');
  const flowT = T(gM, { x: 170, y: 32, 'text-anchor': 'middle', 'font-weight': 700 });
  const graphs = G.map(g => {
    const X = q => g.x + GW * q / QMAX, Y = v => GY1 - (GY1 - GY0) * v / g.max;
    T(gM, { x: g.x + GW / 2, y: GY0 - 14, 'text-anchor': 'middle', 'font-weight': 700 }, g.title);
    let d = '';
    for (let q = 1.02; q <= QMAX + 1e-6; q += 0.01) if (g.f(q) <= g.max) d += `${d ? 'L' : 'M'}${X(q).toFixed(1)},${Y(g.f(q)).toFixed(1)}`;
    const bar = svg('line', { y1: GY1, style: 'stroke: var(--an-water)', 'stroke-width': 9 }, gM);
    svg('line', { x1: X(1), x2: X(1), y1: GY0, y2: GY1, style: 'stroke: var(--an-edge)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, gM);
    svg('path', { d, fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 2.6 }, gM);
    svg('path', { d: `M${g.x},${GY0 - 4} V${GY1} H${g.x + GW}`, fill: 'none', style: W, 'stroke-width': 2 }, gM);
    T(gM, { x: X(1), y: GY1 + 18, 'text-anchor': 'middle' }, '臨界流量'); T(gM, { x: g.x + GW, y: GY1 + 18, 'text-anchor': 'end' }, '流量 →');
    const dot = svg('circle', { r: 5, style: 'fill: var(--an-heat); stroke: var(--an-room)', 'stroke-width': 1.5 }, gM);
    return { X, Y, bar, dot, ...g };
  });

  // ---- NIST の実験 ----
  const gN = svg('g', { transform: 'translate(0 18)' }, root);
  T(gN, { x: 200, y: 24, 'text-anchor': 'middle' }, '一辺2.44mの燃焼室。フラッシュオーバー後の木材の火');
  const cubes = BOX.map(([x, name, res, flow, left]) => {
    const y0 = 62, y1 = 174, w = 112;
    T(gN, { x: x + w / 2, y: 50, 'text-anchor': 'middle', 'font-weight': 700 }, name);
    svg('rect', { x, y: y0, width: w, height: y1 - y0, style: 'fill: var(--an-room)' }, gN);
    const drops = particlePool(svg('g', {}, gN), B, 1.9);
    svg('rect', { x: x + 58, y: y1 - 18, width: 40, height: 18, rx: 3, style: 'fill: var(--an-fuel)' }, gN);
    const flame = svg('path', { d: flameD(x + 54, x + 102, y1 - 18, y0 + 12), fill: `url(#${ids.flame})` }, gN);
    svg('path', { d: `M${x},${y0 + 34} V${y0} H${x + w} V${y1} H${x} V${y0 + 76}`, fill: 'none', style: W, 'stroke-width': 4 }, gN);
    svg('path', { d: `M${x - 12},${y0 + 60} L${x + 6},${y0 + 52} V${y0 + 62} L${x - 10},${y0 + 68} Z`, style: 'fill: var(--an-crew)' }, gN);
    const out = T(gN, { x: x + w / 2, y: y1 + 22, 'text-anchor': 'middle', 'font-weight': 700 }, res);
    return { x, y0, y1, w, flow, left, drops, flame, out };
  });

  const line1 = T(root, { x: 200, y: 272, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T(root, { x: 200, y: 290, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);
  const scaleFlame = (el, cx, base, k) => {
    el.setAttribute('display', k > 0.03 ? 'inline' : 'none');
    el.setAttribute('transform', `translate(${cx} ${base}) scale(${(0.45 + 0.55 * k + 0.02 * Math.sin(ph)).toFixed(3)} ${(k * (1 + 0.06 * Math.sin(ph * 1.7))).toFixed(3)}) translate(${-cx} ${-base})`);
  };

  const STATUS = { low: '臨界流量に足りない', opt: '臨界流量を少し上回る', high: '臨界流量を大きく上回る' };
  const END = { low: ['どれだけ流しても、消えない', '時間も水も、増え続ける'], opt: ['早く消えて、使う水も少ない', ''], high: ['時間はあまり縮まず、使う水が増える', ''] };

  function draw() {
    const c = cur(), nist = c.key === 'nist';
    gM.setAttribute('display', nist ? 'none' : 'inline'); gN.setAttribute('display', nist ? 'inline' : 'none');
    if (nist) {
      for (const b of cubes) {
        const k = 1 - (1 - b.left) * smooth(0.8, 4.6, t);
        scaleFlame(b.flame, b.x + 78, b.y1 - 18, k);
        b.out.setAttribute('opacity', smooth(4.6, 5.2, t).toFixed(2));
      }
      line1.textContent = t <= 0 ? '3つの流量で、噴霧を手でかける' : t < 4.6 ? '同じ燃焼室で、流量を変えてかける' : '足りない流量では、抑えられない';
      line2.textContent = '';
      return;
    }
    const el = Math.max(0, t - WAIT) / SEC, end = need(c), u = Math.min(el, end), out = c.q > 1 && el >= end;
    const k = c.q > 1 ? 1 - smooth(0, end, u) : 1 - 0.12 * smooth(0, 1, u);
    scaleFlame(flameM, (FX[0] + FX[1]) / 2, FL - 16, k);
    flowT.textContent = STATUS[key];
    for (const g of graphs) {
      const v = g.max === TMAX ? u : u * c.q, over = v >= g.max * 0.999, x = g.X(c.q);
      g.bar.setAttribute('x1', x); g.bar.setAttribute('x2', x); g.bar.setAttribute('y2', g.Y(Math.min(v, g.max)).toFixed(1));
      g.bar.setAttribute('display', v > 0 ? 'inline' : 'none');
      if (over && c.q < 1) g.bar.setAttribute('marker-end', `url(#${up})`); else g.bar.removeAttribute('marker-end');
      g.dot.setAttribute('cx', x); g.dot.setAttribute('cy', c.q > 1 ? g.Y(g.f(c.q)).toFixed(1) : 0); g.dot.setAttribute('display', out ? 'inline' : 'none');
    }
    const [a, b] = t >= dur(c) || out ? END[key] : t <= 0 ? ['流量を変えて、同じ火に水をかける', '橙の線に届くと、火が消える'] : c.q < 1 && u > TMAX ? END.low : ['水をかけ続ける', '青い棒が橙の線に届くと、火が消える'];
    line1.textContent = a; line2.textContent = b;
  }

  function frame(dt) {
    if (!playing) return false;
    const c = cur(), end = dur(c);
    t = Math.min(end, t + dt); ph += dt * 6;
    if (c.key === 'nist') {
      cubes.forEach((b, i) => {
        acc[i] += dt * b.flow * (t > 0.4 && t < 4.8 ? 1 : 0);
        while (acc[i] >= 1) { acc[i]--; const a = (r() - 0.5) * 0.7; b.drops.add({ x: b.x + 7, y: b.y0 + 56, vx: 110 * Math.cos(a), vy: 110 * Math.sin(a) + 14, life: 0.95 }); }
        b.drops.step(dt, p => { p.vy += 40 * dt; if (p.x > b.x + b.w - 5 || p.y < b.y0 + 4 || p.y > b.y1 - 4) p.life = 0; });
      });
    } else {
      const on = t > 0.2 && t < end - 1;
      acc[0] += dt * 55 * c.q * (on ? 1 : 0); acc[1] += dt * 4 * Math.min(1.4, c.q) * (on && t > 0.7 ? 1 : 0);
      while (acc[0] >= 1) { acc[0]--; dropsM.add({ x: NZ[0] + 3, y: NZ[1] + (r() - 0.5) * 5 * c.q, vx: 330, vy: -26 + (r() - 0.5) * 16 * c.q, life: 0.9 }); }
      while (acc[1] >= 1) { acc[1]--; steamM.add({ x: FX[0] + 4 + r() * 34, y: FL - 20 - r() * 10, vx: (r() - 0.5) * 14, vy: -34 - r() * 14, life: 1.1 }); }
      dropsM.step(dt, p => { p.vy += 110 * dt; if (p.x > FX[0] + 10 && p.y > FL - 30) p.life = Math.min(p.life, p.age + 0.05); if (p.x > FX[1] - 4 || p.y > FL - 4) p.life = 0; });
      steamM.step(dt, p => { if (p.y < 20) p.life = 0; });
    }
    draw();
    if (t >= end) { finish(); return false; }
    return true;
  }
  const clearAll = () => { dropsM.clear(); steamM.clear(); for (const b of cubes) b.drops.clear(); };
  function finish() { playing = false; t = dur(cur()); clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = [0, 0, 0]; r = rng(71); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
