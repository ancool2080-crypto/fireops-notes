// M2-L02 4-2「どれだけ空気を動かすか」の動く図(D-066)
// 冷流の実験(火のない建物)[S-648 pp.34-38]。はじめの4つは「狭い噴霧(開口から 3ft)」を1とした比、
// 「円で動かして離す」は立方フィート/分の値で、陽圧換気扇と比べる。開口からの距離(3・9・10 ft)は、同じ縮尺で描く。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, particlePool, smooth, arrowMarker } from './lib.js';

export const SHOWS = ['5分の1', '2倍', '3ft', '9ft', '10ft', '約5,000', '約8,000', '約15,000'];

const CASES = [
  { key: 'jet', label: '棒状', ft: 3, half: 0, air: 0.2, bar: 0, line: '棒状は、狭い噴霧の約5分の1',
    result: '外から入れる棒状が動かした空気は、狭い噴霧の約5分の1だった。棒状を動かさなければ、空気はほとんど動かない。' },
  { key: 'narrow', label: '狭い噴霧', ft: 3, half: 9, air: 1, bar: 1, line: '狭い噴霧を1として比べる',
    result: 'この図では、開口から3ft(約0.9 m)の狭い噴霧を1として比べる。' },
  { key: 'wide', label: '広い噴霧', ft: 3, half: 27, air: 2, bar: 2, line: '広角の噴霧は、ほぼ2倍',
    result: '広角の噴霧は、狭い噴霧のほぼ2倍の空気を動かした(どちらも開口から3ft)。' },
  { key: 'far', label: '狭い噴霧を離す', ft: 9, half: 9, air: 2, bar: 3, line: '開口から離すと、ほぼ2倍',
    result: '狭い噴霧を開口から9ft(約2.7 m)離すと、3ftのときのほぼ2倍の空気を動かした。' },
  { key: 'circle', label: '円で動かして離す', ft: 10, half: 16, air: 3, bar: 1, line: '陽圧換気扇なみに、空気を押す',
    result: '噴霧を円で動かし、開口から10ft(約3 m)離すと、毎分約15,000立方フィート(約420 m³)を超えた。陽圧換気扇なみの換気になる。押し出した先に要救助者や隊員がいないかを考えて使う。' },
];
const DUR = 5.2, WALL = 186, PXFT = 12, CY = 68, X1 = 372, TOP = 14, BOT = 122, OP = [38, 98];
const REL = [['棒状', 0.2, '約5分の1'], ['狭い噴霧', 1, '1とする'], ['広い噴霧', 2, 'ほぼ2倍'], ['狭い・離す', 2, 'ほぼ2倍']];
const ABS = [['筒先を振る', 5000, '約5,000'], ['円で・離す', 15000, '約15,000 超'], ['換気扇 1対1', 8000, '約8,000'], ['換気扇 2対1', 15000, '約15,000']];
const BX = 100, ROW = i => 142 + i * 21;

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'jet', t = 0, playing = false, ph = 0, acc = 0, acw = 0, r = rng(41);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '放水の形と位置', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 272',
    title: '放水が動かす空気の量の模式図',
    desc: '上から見た図。左の開口の外から筒先で放水し、空気が一緒に部屋へ引き込まれて右の開口から出る。下の棒で、動く空気の量を比べる。狭い噴霧を1とすると、棒状は約5分の1、広い噴霧と、開口から離した狭い噴霧はほぼ2倍。円で動かして離すと、陽圧換気扇なみの約15,000立方フィート毎分を超える。',
  });
  defs(root);
  const mk = arrowMarker(root, 'fill: var(--an-air)');
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  svg('rect', { x: WALL, y: TOP, width: X1 - WALL, height: BOT - TOP, style: 'fill: var(--an-room)' }, root);
  const cone = svg('path', { style: 'fill: var(--an-water)', opacity: 0 }, root), stream = svg('line', { style: 'stroke: var(--an-water)', 'stroke-width': 3.5, opacity: 0 }, root);
  const water = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 1.8), air = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2.8);
  svg('path', { d: `M${WALL},${OP[0]} V${TOP} H${X1} V${OP[0]} M${X1},${OP[1]} V${BOT} H${WALL} V${OP[1]}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const arrow = svg('line', { x1: X1 - 22, x2: X1 + 20, y1: CY, y2: CY, style: 'stroke: var(--an-air)', 'marker-end': `url(#${mk})`, opacity: 0 }, root);
  const noz = svg('g', {}, root);
  svg('path', { d: 'M-34,5 Q-20,3 -8,0', fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 6, 'stroke-linecap': 'round' }, noz);
  svg('path', { d: 'M-14,-5 L0,-6 V6 L-14,5 Z', style: 'fill: var(--an-crew)' }, noz);
  // 開口からの距離
  const dim = svg('path', { fill: 'none', style: 'stroke: var(--an-label)', 'stroke-width': 1.5 }, root), dimT = T({ x: WALL - 6, y: 128, 'text-anchor': 'end' });
  T({ x: WALL + 10, y: TOP + 18 }, '部屋'); T({ x: 4, y: 18 }, '(上から見た図)');
  // 棒
  const rows = [0, 1, 2, 3].map(i => ({
    name: T({ x: BX - 6, y: ROW(i) + 13, 'text-anchor': 'end' }),
    bar: svg('rect', { x: BX, y: ROW(i), height: 16, style: 'fill: var(--an-air)' }, root),
    val: T({ y: ROW(i) + 13 }),
  }));
  svg('line', { x1: BX, x2: BX, y1: ROW(0) - 4, y2: ROW(3) + 20, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, root);
  const unit = T({ x: 396, y: ROW(0) + 13, 'text-anchor': 'end' });
  const line1 = T({ x: 200, y: 248, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 266, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);
  const nx = () => WALL - cur().ft * PXFT;
  const tilt = () => (key === 'circle' && playing ? 9 * Math.sin(ph * 1.5) : 0);

  function draw() {
    const c = cur(), on = smooth(0.2, 0.6, t), x = nx(), a = tilt(), rad = d => d * Math.PI / 180, circle = key === 'circle';
    noz.setAttribute('transform', `translate(${x} ${CY + (circle && playing ? 3 * Math.cos(ph * 1.5) : 0)}) rotate(${a.toFixed(1)})`);
    const len = WALL + 74 - x, at = d => [x + len, CY + len * Math.tan(rad(d))];
    if (c.half) {
      const lim = y => Math.max(TOP + 4, Math.min(BOT - 4, y)), p = at(a - c.half), q = at(a + c.half);
      // 壁の外では開口の幅に収まる分だけ部屋へ入る
      const w0 = Math.max(OP[0] + 3, CY + (WALL - x) * Math.tan(rad(a - c.half))), w1 = Math.min(OP[1] - 3, CY + (WALL - x) * Math.tan(rad(a + c.half)));
      cone.setAttribute('d', `M${x},${CY - 3} L${WALL},${w0.toFixed(1)} L${p[0]},${lim(p[1]).toFixed(1)} L${q[0]},${lim(q[1]).toFixed(1)} L${WALL},${w1.toFixed(1)} L${x},${CY + 3} Z`);
    }
    cone.setAttribute('opacity', c.half ? (0.3 * on).toFixed(2) : 0); stream.setAttribute('opacity', c.half ? 0 : on.toFixed(2));
    for (const [k, v] of Object.entries({ x1: x, x2: X1 - 8, y1: CY, y2: CY })) stream.setAttribute(k, v);
    arrow.setAttribute('opacity', smooth(1, 1.8, t).toFixed(2)); arrow.setAttribute('stroke-width', (1.2 + 1.5 * c.air).toFixed(1));
    dim.setAttribute('d', `M${x},106 v8 H${WALL - 4} v-8`); dimT.textContent = `開口から ${c.ft}ft`;
    const set = circle ? ABS : REL, max = circle ? 15000 : 2, px = circle ? 200 : 210, g = smooth(0.8, 2.8, t);
    rows.forEach((row, i) => {
      const [name, v, text] = set[i], hit = i === c.bar, L = px * v / max * (hit ? g : 1);
      row.name.textContent = name; row.name.setAttribute('font-weight', hit ? 700 : 400);
      row.bar.setAttribute('width', L.toFixed(1)); row.bar.setAttribute('opacity', hit ? 1 : 0.35);
      row.val.textContent = !hit || g >= 1 ? text : ''; row.val.setAttribute('x', BX + (px * v / max) + 6); row.val.setAttribute('font-weight', hit ? 700 : 400);
    });
    unit.textContent = circle ? '立方フィート/分' : '';
    line1.textContent = t <= 0 ? '放水と一緒に動く空気の量を比べる' : g < 1 ? '空気が、放水に引き込まれて入る' : c.line;
    line2.textContent = t > 0 && g >= 1 && circle ? '押し出した先に、人がいないかを考える' : '';
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(DUR, t + dt); ph += dt * 6;
    const c = cur(), x = nx(), on = t > 0.3 && t < DUR - 0.3;
    acc += dt * 13 * c.air * (on ? 1 : 0); acw += dt * (c.half ? 60 : 0) * (on ? 1 : 0);
    while (acc >= 1) { acc--; const side = r() < 0.5 ? -1 : 1; air.add({ x: Math.max(4, x - 26 + r() * 40), y: CY + side * (16 + r() * 34), vx: 60, vy: 0, life: 5, h: (r() - 0.5) * 2 }); }
    while (acw >= 1) { acw--; const a = (tilt() + (r() - 0.5) * 2 * c.half) * Math.PI / 180; water.add({ x, y: CY, vx: 300 * Math.cos(a), vy: 300 * Math.sin(a), life: 0.75 }); }
    air.step(dt, p => {
      p.vx = Math.min(150, p.vx + 90 * dt);
      const goal = p.x < WALL ? CY + p.h * 24 : p.x < X1 - 60 ? CY + p.h * 44 : CY + p.h * 24;
      p.vy = (goal - p.y) * 3;
      if (p.x > 392) p.life = Math.min(p.life, p.age + 0.1);
    });
    water.step(dt, p => { if (p.x > WALL - 3 && p.x < WALL + 4 && (p.y < OP[0] || p.y > OP[1])) p.life = 0; if (p.y < TOP + 3 || p.y > BOT - 3) p.life = 0; });
    draw();
    if (t >= DUR) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = DUR; air.clear(); water.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; acw = 0; r = rng(41); air.clear(); water.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
