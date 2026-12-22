// M2-L01 4-4「間接消火の実験」の動く図(D-067)
// 東京消防庁の2つの実験を、別々の場面で見せる模式図。部屋の断面は 3.6 m × 高さ約2.1 m、開口は高さ1.8 m(1 m = 54)。
//   冷えるが空気も入る: フォグガン、約2分 [S-195 pp.13-16 表3・表4]。
//   床の近くが熱くなる: 天井へ間接放水、床上0.1 m の3点 [S-681 pp.8-10 図1・表3]。
//   止めると再び燃える: 間接放水の再燃 [S-681 p.13]、直接放水の裏の壁側 [S-681 p.11]。
// 決めて描いたもの: 炎の大きさ、粒と蒸気、熱い部分の色と動き、3つめの場面の時間。
import { svg, uid, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['712℃', '262℃', '176℃', '129℃', '3.8%', '13.8%', '16.9%', '17%', '20秒', '30秒', '床上0.1 m', '毎分100 L', '毎分400 L', '約12秒'];

const FAST = 20, LEAD = 0.5; // 1つめの場面は20倍の速さ
const AIR = [[0, '開始', 712, 3.8], [20, '20秒', 262, 13.8], [30, '30秒', 176, 16.9], [122, '終了', 129, 17]]; // [秒, 列名, 2 m の温度, 酸素]
const FLOOR = [['噴霧100 L', [1, 1, 1]], ['噴霧400 L', [0, 1, 0]], ['棒状', [0, 0, 0]]];                    // ①④⑦の温度上昇の有無
const CASES = [
  { key: 'air', label: '空気も入る', dur: LEAD + 122 / FAST + 0.4,
    result: '約2分の噴霧で、床から2 m の温度は712℃から129℃へ下がった。同じ間に、酸素濃度は3.8%から17%へ上がった。報告は、燃焼を続けるのに十分な酸素が入ったとしている。衝立の奥の火は抑えられたが、消えなかった。' },
  { key: 'floor', label: '床の近くが熱くなる', dur: 7,
    result: '毎分100 Lの噴霧では、開口側の3点とも床上0.1 m の温度が上がった。毎分400 Lでは、開口部の1点だけだった。棒状では、どちらの水量でも上がらなかった。報告は、天井だけでなく、熱い部分が床の方へ押し下げられることに注意が要るとしている。' },
  { key: 'again', label: '再び燃える', dur: 9,
    result: '間接消火で炎を抑えても、止めるとクリブ全体がまた燃えた。燃えている所へ直接かけると、水が十分かかった所は再び燃えなかった。かかりにくい裏の壁側は、数分後に再び燃えた。最後は、燃えている所へ直接かけ切る。' },
];
const STATUS = {
  air: [[0.01, '衝立の奥の火へ、開口から噴霧する', '燃えている物には、直接当たらない'], [LEAD + 1.5, '高い所の温度が、急に下がる', '床から2 m で測った値'], [CASES[0].dur - 0.4, '同時に空気が入り、酸素が増える', '酸素は、20秒で3.8%から13.8%へ'], [99, '冷えても、燃え続けるだけの酸素がある', '衝立の奥の火は、消えなかった']],
  floor: [[0.01, '開口から、天井へ噴霧する', '毎分100 L を約12秒'], [2, '熱い天井の近くで、水が蒸発する', '毎分100 L を約12秒'], [5.2, '熱い部分が、床の方へ押し下げられる', '開口側の床上0.1 m で、温度が上がる'], [99, '上がったのは、噴霧のとき', '棒状では、上がらなかった']],
  again: [[2.3, '天井へ噴霧して、炎を抑える', '燃えている物には、直接当てない'], [4.7, '止めると、また全体が燃える', '熱・燃える物・酸素が、残っている'], [6.7, '燃えている所へ、直接かける', '水が十分かかった所は、再び燃えない'], [99, '裏の壁側は、数分後に再び燃えた', 'かかりにくい所まで、スポットでかけ切る']],
};
const STEPS = [[0, '1 天井へ噴霧'], [2.3, '2 止める'], [4.7, '3 直接かける'], [6.7, '4 裏の壁側']];

const X0 = 56, X1 = 250, YC = 44, YF = 160, HEAD = 63, SCR = 190, NOZ = [50, 108], CEIL = 119; // CEIL: 天井のねらう点(開口から約1.2 m)
const CRIB = { x0: 206, x1: 244, y0: 106, y1: 144 };

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'air', t = 0, playing = false, acc = 0, ph = 0, r = rng(31);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '間接消火で起きること', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 262',
    title: '間接消火で起きる3つのことの模式図',
    desc: '開口のある部屋の断面。冷えるが空気も入る: 約2分の噴霧で、床から2メートルの温度は712度から129度へ下がり、酸素濃度は3.8パーセントから17パーセントへ上がる。床の近くが熱くなる: 天井へ噴霧すると熱い部分が押し下げられ、開口側の床上0.1メートルの温度が上がる。毎分100リットルの噴霧で3点とも、毎分400リットルで1点、棒状ではなし。止めると再び燃える: 炎を抑えて止めるとまた全体が燃え、直接かけた後も裏の壁側が再び燃える。',
  });
  const ids = defs(root), airMk = arrowMarker(root, 'fill: var(--an-air)'), heatMk = arrowMarker(root, 'fill: var(--an-heat)'), hotId = uid('an-hot'), lowId = uid('an-low');
  const g = svg('linearGradient', { id: hotId, x1: 0, y1: 0, x2: 0, y2: 1 }, root.querySelector('defs'));
  for (const [o, a] of [[0, 1], [0.55, 0.6], [1, 0.1]]) svg('stop', { offset: o, style: `stop-color: var(--an-heat); stop-opacity: ${a}` }, g);
  const g2 = svg('linearGradient', { id: lowId, x1: 0, y1: 0, x2: 1, y2: 0 }, root.querySelector('defs')); // 開口側の熱い部分(右へ薄くなる)
  for (const [o, a] of [[0, 1], [0.4, 0.85], [1, 0]]) svg('stop', { offset: o, style: `stop-color: var(--an-heat); stop-opacity: ${a}` }, g2);
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2)), show = (el, on) => el.setAttribute('display', on ? 'inline' : 'none');
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };

  // ---- 部屋の断面 ----
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const hot = svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, fill: `url(#${hotId})` }, root);
  const low = svg('rect', { x: X0, y: YC, width: 104, height: YF - YC, fill: `url(#${lowId})` }, root);
  const { x0, x1, y0, y1 } = CRIB;
  svg('path', { d: `M${x0 + 4},${y1} V${YF} M${x1 - 4},${y1} V${YF}`, style: 'stroke: var(--an-wall)', 'stroke-width': 3 }, root);
  svg('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 2, style: 'fill: var(--an-fuel)' }, root);
  svg('path', { d: [1, 2, 3, 4].map(i => `M${x0},${y0 + i * 7.6} H${x1}`).join(' '), style: 'stroke: var(--an-room)', 'stroke-width': 1.4 }, root);
  const wet = svg('path', { d: `M${x0 - 1},${y1} V${y0} H${x0 + 24}`, fill: 'none', style: 'stroke: var(--an-water)', 'stroke-width': 5, 'stroke-linecap': 'round' }, root);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, root), rear = svg('path', { fill: `url(#${ids.flame})` }, root);
  const screen = svg('path', { d: `M${SCR},${YF} V${YF - 81}`, style: 'stroke: var(--an-label)', 'stroke-width': 4 }, root);
  const airF = pathFlow(root, 'fill: var(--an-air)', [[4, 140], [56, 134], [118, 128], [172, 118]], { r: 2.3, spread: 7 }), airA = svg('path', { d: airF.d, fill: 'none', style: 'stroke: var(--an-air)', 'stroke-width': 3, 'marker-end': `url(#${airMk})` }, root);
  const downF = pathFlow(root, 'fill: var(--an-heat)', [[CEIL + 4, YC + 12], [CEIL - 26, YC + 22], [X0 + 26, YC + 60], [X0 + 24, YF - 8]], { r: 2.5, spread: 9 }), downA = svg('path', { d: downF.d, fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 3, 'marker-end': `url(#${heatMk})` }, root);
  const steam = particlePool(svg('g', {}, root), 'fill: var(--an-steam); stroke: var(--an-steam-edge); stroke-width: .7', 4), drops = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 1.7);
  svg('path', { d: `M${X0},${HEAD} V${YC} H${X1} V${YF} H4`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3.5 }, root);
  const noz = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, root);
  const probe = svg('circle', { cx: X0 + 8, cy: YF - 6, r: 4.5, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 }, root);
  T({ x: 28, y: 92, 'text-anchor': 'middle' }, '開口'); T({ x: 225, y: 178, 'text-anchor': 'middle' }, 'クリブ'); const scrT = T({ x: 182, y: 178, 'text-anchor': 'middle' }, '衝立');
  const head = T({ x: 153, y: 30, 'text-anchor': 'middle', 'font-weight': 700 }), lowT = T({ x: X0, y: 178 }), rearT = T({ x: 196, y: 196, 'text-anchor': 'middle' });

  // ---- 右側: 1つめ(測った値の棒) ----
  const P1 = svg('g', {}, root), B1 = 100, B2 = 188;
  T({ x: 268, y: 22 }, '2 m の温度(℃)', P1); T({ x: 268, y: 126 }, '酸素(%)', P1);
  const bars = AIR.map(([, name, c, o], i) => {
    const x = 284 + i * 33, h1 = c / 712 * 46, h2 = o / 21 * 48, b = svg('g', {}, P1);
    svg('rect', { x: x - 11, y: B1 - h1, width: 22, height: h1, style: 'fill: var(--an-heat)' }, b); svg('rect', { x: x - 11, y: B2 - h2, width: 22, height: h2, style: 'fill: var(--an-air)' }, b);
    T({ x, y: B1 - h1 - 4, 'text-anchor': 'middle' }, String(c), b); T({ x, y: B2 - h2 - 4, 'text-anchor': 'middle' }, String(o), b);
    T({ x, y: 204, 'text-anchor': 'middle' }, name, P1); return b;
  });
  svg('path', { d: `M268,${B1} H398 M268,${B2} H398`, style: 'stroke: var(--an-wall)', 'stroke-width': 1.5 }, P1);

  // ---- 右側: 2つめ(上から見た測点と、上昇の有無) ----
  const P2 = svg('g', {}, root), W = 73, H = 79, PX = 296, PY = 32, px = k => PX + W * k, py = k => PY + H * k;
  T({ x: PX + W / 2, y: 22, 'text-anchor': 'middle' }, '上から見た測点', P2);
  svg('rect', { x: PX, y: PY, width: W, height: H, style: 'fill: var(--an-room)' }, P2);
  svg('path', { d: `M${px(0.33)},${PY + H} H${PX} V${PY} H${PX + W} V${PY + H} H${px(0.57)}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3 }, P2);
  svg('rect', { x: px(0.77), y: py(0.05), width: W * 0.19, height: H * 0.22, style: 'fill: var(--an-fuel)' }, P2);
  svg('path', { d: `M${px(0.3) - 4},${py(0.67) - 4} l8,8 m0,-8 l-8,8`, style: 'stroke: var(--an-water)', 'stroke-width': 2.5 }, P2);
  const dots = [0.14, 0.45, 0.82].map(k => svg('circle', { cx: px(k), cy: py(0.88), r: 4.5, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 }, P2));
  T({ x: 268, y: 137 }, '床上0.1 m の上昇', P2);
  const rows = FLOOR.map(([name, on], i) => { const b = svg('g', {}, P2); T({ x: 268, y: 158 + i * 20 }, name, b); on.forEach((v, j) => svg('circle', { cx: 350 + j * 18, cy: 153 + i * 20, r: 5, style: `fill: ${v ? 'var(--an-heat)' : 'none'}; stroke: var(--an-label)`, 'stroke-width': 1.5 }, b)); return b; });

  // ---- 右側: 3つめ(順番) ----
  const P3 = svg('g', {}, root), steps = STEPS.map(([, s], i) => T({ x: 272, y: 66 + i * 28 }, s, P3));

  const line1 = T({ x: 200, y: 234, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 253, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  const spraying = () => key === 'air' ? t > LEAD && t < cur().dur - 0.4 : key === 'floor' ? t > 0.3 && t < 5.2 : (t > 0.3 && t < 2.3) || (t > 4.7 && t < 6.7);
  const direct = () => key === 'again' && t >= 4.7;
  const sec = () => Math.max(0, Math.min(122, (t - LEAD) * FAST));

  function draw() {
    const air = key === 'air', fl = key === 'floor', wob = playing ? 0.04 * Math.sin(ph) : 0;
    show(P1, air); show(P2, fl); show(P3, !air && !fl); show(screen, air); show(scrT, air); show(probe, fl); show(airA, air); show(downA, fl);
    [line1.textContent, line2.textContent] = STATUS[key].find(([u]) => t < u).slice(1);
    noz.setAttribute('d', fl || (key === 'again' && !direct()) ? `M4,152 C24,152 30,132 ${NOZ[0] - 12},${NOZ[1] + 12} L${NOZ[0]},${NOZ[1]}` : `M4,152 C22,150 24,114 ${NOZ[0] - 16},${NOZ[1] + 2} L${NOZ[0]},${NOZ[1]}`);
    let f = 1, back = 0;
    if (air) {
      const s = sec(), i = Math.max(1, AIR.findIndex(a => s <= a[0])), [a, b] = [AIR[i - 1], AIR[i]], c = a[2] + (b[2] - a[2]) * (s - a[0]) / (b[0] - a[0]);
      op(hot, 0.62 * c / 712); f = 1 - 0.68 * smooth(0, 40, s); op(airA, 0.85 * smooth(LEAD, LEAD + 0.5, t));
      bars.forEach((e, j) => op(e, j === 0 || (t > LEAD && s >= AIR[j][0]) ? 1 : 0));
      head.textContent = t <= LEAD ? '断面で見る(20倍の速さ)' : s >= 122 ? '約2分で止める' : `放水から ${Math.round(s / 10) * 10}秒`;
    } else if (fl) {
      const d = smooth(2, 4.4, t);
      f = 1 - 0.4 * smooth(0.6, 2, t); op(hot, 0.55); op(low, 0.55 * d); op(downA, 0.9 * smooth(1.8, 2.8, t)); head.textContent = '断面で見る';
      const on = t > 3.8, fill = `fill: ${on ? 'var(--an-heat)' : 'var(--an-room)'}; stroke: var(--an-label)`;
      for (const e of [probe, ...dots]) e.setAttribute('style', fill);
      rows.forEach((e, j) => op(e, t > [3.8, 5.2, 6][j] ? 1 : 0));
    } else {
      const k1 = smooth(0.5, 2, t), k2 = smooth(2.6, 4.2, t), k3 = smooth(4.9, 6.4, t);
      f = (1 - 0.65 * k1 + 0.65 * k2) * (1 - k3); back = 0.5 * smooth(7, 8.6, t); op(hot, 0.55 - 0.2 * k1 + 0.2 * k2 - 0.35 * k3); op(wet, 0.8 * k3); head.textContent = '断面で見る';
      steps.forEach((e, i) => { const now = t >= STEPS[i][0] && t < (STEPS[i + 1] || [99])[0]; op(e, now ? 1 : 0.5); e.setAttribute('font-weight', now ? 700 : 400); });
    }
    if (!fl) op(low, 0);
    if (key !== 'again') op(wet, 0);
    lowT.textContent = fl ? '床上0.1 m' : ''; rearT.textContent = back > 0.1 ? '壁側が再び燃える' : '';
    flame.setAttribute('d', f > 0.03 ? flameD(x0 - 4, x1 + 4, y1, y1 - 82 * f * (1 + wob)) : '');
    rear.setAttribute('d', back > 0.03 ? flameD(x1 - 15, x1 + 6, y1, y1 - 110 * back * (1 + wob)) : '');
  }

  function shoot() {
    const up = !direct() && key !== 'air', a = (up ? 43 + (r() - 0.5) * 24 : key === 'air' ? 9 + (r() - 0.5) * 28 : -4 + (r() - 0.5) * 9) * Math.PI / 180, v = 230 * (0.93 + 0.14 * r());
    drops.add({ x: NOZ[0], y: NOZ[1], vx: v * Math.cos(a), vy: -v * Math.sin(a), life: 2, ...(direct() ? { r: 2.4 } : {}) });
  }
  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 9; acc += dt * 60;
    const n = Math.floor(acc); acc -= n;
    if (spraying()) for (let i = 0; i < n; i++) shoot();
    drops.step(dt, p => {
      const hitScreen = key === 'air' && p.x >= SCR - 3 && p.y > YF - 81, hitCrib = direct() && p.x >= x0 - 3, wall = p.x >= X1 - 4 || p.y <= YC + 4 || p.y >= YF - 3;
      if (p.life && (hitScreen || hitCrib || wall)) { p.life = 0; if (r() < 0.45) steam.add({ x: Math.min(p.x, X1 - 9), y: Math.max(YC + 9, p.y), vx: (r() - 0.5) * 50, vy: p.y <= YC + 6 ? 12 : -16, life: 1.1, r: 3 + r() * 3 }); }
    });
    steam.step(dt, p => { // 蒸気は部屋の中にとどめる
      if (p.x > X1 - 10) p.vx = -Math.abs(p.vx); else if (p.x < X0 + 8) p.vx = Math.abs(p.vx);
      if (p.y < YC + 9) p.vy = Math.abs(p.vy);
    });
    if (key === 'air') { airF.emit(dt, spraying() ? 14 : 0, r); airF.step(dt, 85); }
    if (key === 'floor') { downF.emit(dt, t > 1.8 && t < 5.4 ? 15 : 0, r); downF.step(dt, 60); }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { for (const p of [drops, steam, airF, downF]) p.clear(); };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; acc = 0; ph = 0; r = rng(31); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
