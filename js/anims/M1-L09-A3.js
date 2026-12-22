// M1-L09 4-3「竪穴(階段)の煙」の動く図(D-067)
// 東京消防庁の実大実験 [S-186 pp.1-6] の4つの条件を、耐火4階建ての断面で切り替える模式図。
// 配置は S-186 の図1(左が階段室、右が各階の居室、最上部に塔屋の開口)、流れの道は図5に合わせた。
// 決めて描いたもの: 火の位置(1階の階段にそろえた)、煙の濃さ、炎の大きさ、時間。1階と4階の居室は結果が書かれていないので変えない。
import { svg, uid, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['ビールケース1個', '約3分', '約7分', '4回中3回'];

const CASES = [
  { key: 'close', label: '防火戸が閉じている', dur: 7.4, d2: 0, d3: 0,
    result: '階段室でビールケース1個、ごみ袋1個が燃えただけでも、煙が充満し、階段からの避難は難しくなった。防火戸は煙を完全には止められないが、居室に入るのを遅らせた。多量の煙は、居室に入らなかった。' },
  { key: 'open', label: '3階の防火戸が開く', dur: 8.4, d2: 0, d3: 1,
    result: '防火戸を開けると、数分以内に居室に黒い煙が充満した。木材を燃やした別の実験では、防火戸を開けた3階のガスは4回中3回で致死量を超え、閉じた2階は致死量に届かなかった。防火戸の開け閉めの差が、命に関わる。' },
  { key: 'win', label: '窓を開ける', dur: 8.4, d2: 1, d3: 1,
    result: '3階の入口付近が燃え始めた段階で下の階の窓を開けると、階段室から3階の居室へ一気に燃え広がり、室温が急に上がった。報告は、下の階の窓を安易に開けることの危険が確かめられたとしている。' },
  { key: 'ph', label: '塔屋の扉を開ける', dur: 8.0, d2: 1, d3: 1,
    result: '塔屋を開けると、階段室に上向きの流れができ、階段室の燃え方は激しくなった。炎は階段室を駆け上がったが、窓を閉じた居室に急な延焼は見られなかった。居室への影響は、窓を先に開けるより小さかった。影響がなくなるわけではない。' },
];

const XL = 82, XM = 164, XR = 334, PH = 12;              // 階段室の左の壁、居室との境、右の壁、塔屋の上端
const Y = [34, 80, 126, 172, 218];                       // 4階の天井から1階の床まで
const F3 = Y[1], F2 = Y[2], DH = 28;                     // 3階と2階の天井の高さ、防火戸の高さ
const WIN = f => [f + 12, f + 32];                       // 居室の窓の上下
const T_DOOR = 3.2, T_W3 = 1.2, T_W2 = 3.4, T_PH = 1.4;  // 防火戸・3階の窓・2階の窓・塔屋を開ける時刻

const STATUS = {
  close: [[0.01, '階段室で、ビールケース1個が燃える', 'どの階の防火戸も閉じている'], [4.6, '煙が、階段室を上がっていく', '4階まで ごみ袋 約3分・ビールケース 約7分'], [99, '煙が充満し、階段からの避難は難しくなる', '居室へは、隙間から少し漏れる程度']],
  open: [[0.01, '階段室で、ビールケース1個が燃える', 'どの階の防火戸も閉じている'], [T_DOOR, '煙が、階段室に充満していく', '2階も3階も、防火戸は閉じている'], [6, '3階の防火戸を開けると、煙が急に入る', '数分以内に、黒い煙が充満した'], [99, '3階のガスは、致死量を超えた(4回中3回)', '木材の実験。防火戸が閉じた2階は、超えなかった']],
  win: [[0.01, '階段室が燃え、2階と3階の防火戸が開いている', '塔屋の扉も、居室の窓も閉じている'], [T_W2, '3階の窓を開ける', '3階の入口付近が、燃え始めている'], [5.4, '下の2階の窓も開ける', '2階から階段室を通る、流れができる'], [99, '3階の居室へ、一気に燃え広がる', '下の階の窓を、安易に開けるのは危険']],
  ph: [[0.01, '階段室が燃え、2階と3階の防火戸が開いている', '塔屋の扉も、居室の窓も閉じている'], [4.4, '塔屋の扉を開ける', '階段室に、上向きの流れができる'], [99, '階段室の炎は激しくなり、駆け上がる', '居室への影響は、窓を先に開けるより小さい']],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'close', t = 0, playing = false, ph = 0, r = rng(61);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '条件', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 266',
    title: '階段室の火災で、防火戸・窓・塔屋の扉が、居室への煙と火の広がりを変える模式図',
    desc: '耐火4階建ての断面。左が階段室、右が各階の居室。1階の階段で物が燃える。防火戸が閉じていれば、煙は階段室に充満し、居室へは隙間から少し漏れる程度。3階の防火戸を開けると、3階の居室に煙が充満する。2階と3階の防火戸が開いたまま3階と2階の窓を開けると、2階の窓から階段室を通って3階へ流れができ、3階の居室へ一気に燃え広がる。塔屋の扉を開けると、1階の入口から塔屋へ上向きの流れができ、炎は階段室を駆け上がるが、窓を閉じた居室に急な延焼は見られない。',
  });
  const ids = defs(root), d = root.querySelector('defs'), smokeFill = `url(#${ids.smoke})`, flameFill = `url(#${ids.flame})`;
  const airMk = arrowMarker(root, 'fill: var(--an-air)'), hotMk = arrowMarker(root, 'fill: var(--an-heat)');
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2)), show = (el, on) => el.setAttribute('display', on ? 'inline' : 'none');
  const HALO = 'fill: var(--an-label); paint-order: stroke; stroke: var(--an-room); stroke-width: 4; stroke-linejoin: round';
  const T = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };

  // ---- 部屋と階段室 ----
  const shaft = `M${XL},${PH} H${XM} V${Y[4]} H${XL} Z`;
  svg('path', { d: `${shaft} M${XM},${Y[0]} H${XR} V${Y[4]} H${XM} Z`, style: 'fill: var(--an-room)' }, root);
  // 階段室の煙: 上の端をぼかし、下から上がってくる
  const clip = uid('an-clip'), soft = uid('an-soft');
  svg('path', { d: shaft }, svg('clipPath', { id: clip }, d));
  const g = svg('linearGradient', { id: soft, x1: 0, x2: 0, y1: 0, y2: 1 }, d);
  for (const [o, a] of [[0, 0], [0.22, 0.85], [0.8, 0.8], [1, 0.15]]) svg('stop', { offset: o, style: 'stop-color: var(--an-smoke-top)', 'stop-opacity': a }, g);
  const inShaft = svg('g', { 'clip-path': `url(#${clip})` }, root);
  const column = svg('rect', { x: XL, width: XM - XL, fill: `url(#${soft})` }, inShaft);
  const smoke3 = svg('rect', { x: XM, y: F3, width: XR - XM, fill: smokeFill }, root), smoke2 = svg('rect', { x: XM, y: F2, width: XR - XM, fill: smokeFill }, root);
  const leaks = [F2, F3].map(y => svg('ellipse', { cx: XM + 15, cy: y + 8, rx: 16, ry: 6, style: 'fill: var(--an-smoke-bottom)' }, root));
  // 階段(踊り場は左、各階の入口は右)
  let stairs = '';
  for (let i = 0; i < 4; i++) { const a = Y[i], b = Y[i + 1], m = (a + b) / 2; stairs += `M${XM - 20},${b} L${XL + 22},${m} H${XL} ` + (i ? `M${XL + 22},${m} L${XM - 20},${a} H${XM} ` : ''); }
  svg('path', { d: stairs, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.6, opacity: 0.75 }, root);
  // 火
  svg('rect', { x: 92, y: Y[4] - 10, width: 24, height: 10, rx: 2, style: 'fill: var(--an-item)' }, root);
  const run = svg('path', { fill: flameFill }, inShaft), flame = svg('path', { fill: flameFill }, root);
  const seed3 = svg('path', { fill: flameFill }, root), room3 = [186, 236, 290].map(() => svg('path', { fill: flameFill }, root));
  const glow3 = svg('rect', { x: XM, y: F3, width: XR - XM, height: Y[2] - F3, fill: flameFill }, root);
  // 流れ
  const smokeUp = pathFlow(svg('g', {}, root), 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .7', [[112, 196], [124, 150], [122, 90], [124, 24]], { r: 2.6, spread: 26 });
  const G = svg('g', {}, root), my = f => f + 21;
  const flows = {
    win: { air: [[396, my(F2)], [XR, my(F2)], [XM, my(F2) + 4], [134, my(F2) + 2]], hot: [[128, my(F2) - 4], [122, 126], [130, F3 + 28], [XM, F3 + 23], [200, F3 + 19], [XR, F3 + 19], [392, F3 + 19]] },
    ph: { air: [[14, 204], [XL, 204], [102, 204]], hot: [[126, 186], [124, 130], [124, 60], [116, 28], [XL, 23], [20, 23]] },
  };
  for (const f of Object.values(flows)) for (const [k, col, mk] of [['air', 'var(--an-air)', airMk], ['hot', 'var(--an-heat)', hotMk]]) {
    const p = pathFlow(G, `fill: ${col}`, f[k], { r: 2.2, spread: 5 });
    f[k] = { p, line: svg('path', { d: p.d, fill: 'none', style: `stroke: ${col}`, 'stroke-width': 3, 'marker-end': `url(#${mk})` }, G) };
  }
  // 壁・床。防火戸・窓・塔屋の扉・1階の入口は開口にする
  const door = i => Y[i + 1] - DH;
  svg('path', { d: `M${XL},${PH} H${XM} V${Y[0]} H${XR} V${WIN(F3)[0]} M${XR},${WIN(F3)[1]} V${WIN(F2)[0]} M${XR},${WIN(F2)[1]} V${Y[4]} H${XL} M${XL},${Y[4] - 24} V${Y[0]} `
    + [0, 1, 2, 3].map(i => `M${XM},${Y[i]} V${door(i)} ${i < 3 ? `M${XM},${Y[i + 1]} H${XR}` : ''}`).join(' '), fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3.5, 'stroke-linecap': 'square' }, root);
  const panel = (x, y0, y1, col = 'var(--an-crew)', w = 6) => svg('rect', { x: x - w / 2, y: y0, width: w, height: y1 - y0, style: `fill: ${col}` }, root);
  panel(XM, door(0), Y[1] - 2); panel(XM, door(3), Y[4] - 2);
  const d3 = panel(XM, door(1), Y[2] - 2), d2 = panel(XM, door(2), Y[3] - 2), phDoor = panel(XL, PH + 1, Y[0]);
  const w3 = panel(XR, ...WIN(F3), 'var(--an-water)', 4), w2 = panel(XR, ...WIN(F2), 'var(--an-water)', 4);
  svg('path', { d: `M10,${Y[4]} H392`, style: 'stroke: var(--an-wall)', 'stroke-width': 3 }, root);

  // ---- 文字 ----
  ['4階', '3階', '2階', '1階'].forEach((s, i) => T({ x: 344, y: Y[i] + 9 }, s));
  T({ x: XL - 8, y: 52, 'text-anchor': 'end' }, '塔屋の扉'); T({ x: XL - 8, y: 122, 'text-anchor': 'end' }, '階段室'); T({ x: XL - 8, y: 190, 'text-anchor': 'end' }, '1階の入口');
  const s3 = T({ x: XM + 36, y: Y[2] - 5, style: HALO }), s2 = T({ x: XM + 36, y: Y[3] - 5, style: HALO });
  T({ x: XM + 36, y: Y[4] - 16 }, '居室');
  const line1 = T({ x: 200, y: 240, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 258, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const c = cur(), wob = playing ? Math.sin(ph * 1.7) : 0, big = key === 'win' || key === 'ph', small = !big;
    [line1.textContent, line2.textContent] = STATUS[key].find(([u]) => t < u).slice(1);
    // 開口
    const o3 = key === 'open' ? smooth(T_DOOR, T_DOOR + 0.5, t) : c.d3, o2 = c.d2;
    op(d3, 1 - o3); op(d2, 1 - o2);
    s3.textContent = o3 > 0.5 ? '防火戸 開' : '防火戸 閉'; s2.textContent = o2 ? '防火戸 開' : '防火戸 閉';
    const k3 = key === 'win' ? smooth(T_W3, T_W3 + 0.4, t) : 0, k2 = key === 'win' ? smooth(T_W2, T_W2 + 0.4, t) : 0, kp = key === 'ph' ? smooth(T_PH, T_PH + 0.4, t) : 0;
    op(w3, 1 - k3); op(w2, 1 - k2); op(phDoor, 1 - kp);
    // 階段室の煙
    const rise = small ? smooth(0, key === 'close' ? 4.4 : 2.8, t) : 1, top = Y[4] - 20 - (Y[4] + 40) * rise;
    column.setAttribute('y', top.toFixed(1)); column.setAttribute('height', (Y[4] - top).toFixed(1));
    op(column, small ? smooth(0, 0.4, t) : 1 - 0.35 * smooth(T_PH, 4.5, t) * (key === 'ph' ? 1 : 0));
    // 居室の煙
    const h3 = key === 'open' ? 46 * smooth(T_DOOR + 0.2, 6, t) : big ? 26 : 0, h2 = big ? 26 : 0;
    smoke3.setAttribute('height', h3.toFixed(1)); smoke2.setAttribute('height', h2);
    leaks.forEach((e, i) => op(e, small && !(i && o3 > 0.1) ? 0.45 * smooth(2.4, 5, t) : 0));
    // 炎
    const up = key === 'ph' ? smooth(2, 5.6, t) : 0, go = key === 'win' ? smooth(T_W2 + 0.4, 6.4, t) : 0;
    flame.setAttribute('d', flameD(90, 118, Y[4] - 9, Y[4] - (big ? 46 : 30) - 2 * wob));
    run.setAttribute('d', flameD(92, 146, Y[4] - 14, Y[4] - 50 - 128 * up - 5 * wob)); op(run, smooth(0, 0.15, up) * 0.9);
    const first = key === 'win' ? 1 - go : 0;
    seed3.setAttribute('d', flameD(XM + 6, XM + 26, Y[2] - 2, Y[2] - 22 - 2 * wob)); op(seed3, first * smooth(0.6, 1.6, t));
    room3.forEach((f, i) => { const x = [190, 240, 294][i]; f.setAttribute('d', flameD(x - 16, x + 16, Y[2] - 2, Y[2] - 4 - 36 * go - 2 * wob * (i % 2 ? 1 : -1))); op(f, smooth(0, 0.2, go)); });
    op(glow3, 0.42 * go);
    // 流れの矢印
    for (const [k, f] of Object.entries(flows)) { const v = k === 'win' ? k2 : kp; show(f.air.line, k === key); show(f.hot.line, k === key); op(f.air.line, 0.85 * v); op(f.hot.line, 0.85 * v); }
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const small = key === 'close' || key === 'open', f = flows[key];
    smokeUp.emit(dt, small ? 9 : key === 'win' && t > T_W2 ? 0 : key === 'ph' && t > T_PH ? 0 : 7, r); smokeUp.step(dt, small ? 62 : 80);
    if (f) { const on = t > (key === 'win' ? T_W2 : T_PH) + 0.2 ? 1 : 0; f.air.p.emit(dt, 12 * on, r); f.air.p.step(dt, 95); f.hot.p.emit(dt, 16 * on, r); f.hot.p.step(dt, 110); }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { smokeUp.clear(); for (const f of Object.values(flows)) { f.air.p.clear(); f.hot.p.clear(); } };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; r = rng(61); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
