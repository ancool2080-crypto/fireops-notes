// M1-L02 4-3「煙層・中性帯・圧力」の動く図(D-066)
// 開いた扉での二層の流れ [S-034 pp.71, 74-75] と、扉の高さごとの圧力差の向きを描く模式図。
// 奥の窓が割れて煙がそこからも出ると、扉の中性帯と煙層が上がる場合を切り替えて見せる(煙層が上がるのを別の開口の手がかりとする英国の指針 [S-041 p.65])。
// 圧力差の矢印の長さ: 煙層を一様な温度とみなし、中性帯から上は高さに比例(Δp = (ρa − ρg) g h、S-034 pp.72-73)、
// 煙層の下端より下は室内も外気と同じ温度とみなして同じ大きさにした(模式化)。部屋の寸法と温度は決めていない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, fuelAndFlame, particlePool, smooth } from './lib.js';

export const SHOWS = ['200℃', '1 m', '4.5 Pa'];

const CASES = [
  { key: 'door', label: '扉が開いている', dur: 6,
    result: '中性帯より上は外より圧力が高く(正圧)、煙が出る。下は低く(負圧)、空気が入る。中性帯から上では、高いほど圧力差が大きい。教本の例では、煙層が200℃のとき、中性帯から1 m上で約4.5 Pa。' },
  { key: 'window', label: '奥の窓も割れる', dur: 7,
    result: '奥の窓からも煙が出ると、扉の中性帯と煙層は上がり、扉から空気が入る範囲が広がる。英国の指針は、煙層が上がるのを、建物の別の場所で開口ができた可能性の手がかりに挙げている。' },
];

const X0 = 96, X1 = 388, YC = 14, YF = 232, DOOR = 40; // 左の壁の扉(上端 DOOR から床まで)
const WIN = { y0: 30, y1: 70 };                         // 奥(右)の壁の窓
const AX = 50;                                          // 圧力差の矢印の基準の線(扉の外側に描く)
const K = 0.58, GAPI = 22;                              // 矢印の長さ(px)/中性帯からの高さ(px)、中性帯から煙層の下端まで
const YN0 = 124, YN1 = 92;                              // 中性帯: はじめ / 窓が割れた後
const HEIGHTS = []; for (let y = DOOR + 8; y <= YF - 6; y += 15) HEIGHTS.push(y);

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'door', t = 0, playing = false, emitS = 0, emitA = 0, emitW = 0, r = rng(5);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '開口', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 256',
    title: '煙層・中性帯・圧力差の模式図',
    desc: '左に扉が開いた部屋の断面。扉の外側に、高さごとの圧力差の向きを矢印で描く。中性帯より上は正圧で煙が外へ出て、矢印は上ほど長い。下は負圧で空気が中へ入る。奥の窓が割れると、扉の中性帯と煙層が上がる。',
  });
  const ids = defs(root);
  const am = svg('marker', { id: `${ids.arrow}-p`, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto-start-reverse' }, root.querySelector('defs'));
  svg('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill: var(--an-label)' }, am);

  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: X0, y: YC, width: X1 - X0, height: 0, fill: `url(#${ids.smoke})` }, root);
  const fire = fuelAndFlame(root, { x0: 300, x1: 352, floorY: YF, height: 20, flameTop: 150, gradId: ids.flame });
  const smokeP = particlePool(svg('g', {}, root), 'fill: var(--an-smoke-bottom)', 3);
  const airP = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2.4);
  // 壁(扉と窓のところは切れている)
  svg('path', { d: `M${X0},${DOOR} V${YC} H${X1} V${WIN.y0} M${X1},${WIN.y1} V${YF} H${X0 - 90}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const glass = svg('line', { x1: X1, x2: X1, y1: WIN.y0, y2: WIN.y1, style: 'stroke: var(--an-steam-edge)', 'stroke-width': 3 }, root);
  const winText = svg('text', { x: X1 - 6, y: WIN.y1 + 16, 'text-anchor': 'end', 'font-size': 14, fill: '#ffffff' }, root);
  // 中性帯
  const np = svg('line', { x1: 6, x2: X0 + 64, style: 'stroke: var(--an-edge)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }, root);
  const npText = svg('text', { x: X0 + 68, 'font-size': 14, 'font-weight': 700, fill: '#ffffff' }, root);
  npText.textContent = '中性帯';
  // 扉の圧力差
  const pg = svg('g', {}, root);
  svg('line', { x1: AX, x2: AX, y1: DOOR, y2: YF, style: 'stroke: var(--an-wall)', 'stroke-width': 1.4 }, pg);
  const arrows = HEIGHTS.map(() => svg('line', { style: 'stroke: var(--an-label)', 'stroke-width': 2.2, 'marker-end': `url(#${ids.arrow}-p)` }, pg));
  const lab = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  svg('text', { x: 4, y: DOOR - 10 }, lab).textContent = '扉の圧力差';
  const posText = svg('text', { x: 4 }, lab); posText.textContent = '正圧';
  const negText = svg('text', { x: 4 }, lab); negText.textContent = '負圧';
  svg('text', { x: X0, y: 251, 'text-anchor': 'middle', 'font-size': 14 }, lab).textContent = '扉(開)';
  svg('text', { x: 326, y: 251, 'text-anchor': 'middle', 'font-size': 14 }, lab).textContent = '燃えている物';

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  const yn = () => (key === 'window' ? YN0 + (YN1 - YN0) * smooth(1.2, 4.2, t) : YN0);
  const broken = () => key === 'window' && t >= 1;
  // 扉の高さ y での圧力差(px の長さに換算。正は外向き)
  const dp = (y, n) => K * (n - Math.min(y, n + GAPI));

  function draw() {
    const n = yn(), yi = n + GAPI;
    smoke.setAttribute('height', (yi - YC).toFixed(1));
    np.setAttribute('y1', n.toFixed(1)); np.setAttribute('y2', n.toFixed(1));
    npText.setAttribute('y', (n + 5).toFixed(1));
    posText.setAttribute('y', (n - 7).toFixed(1)); negText.setAttribute('y', (n + 18).toFixed(1));
    HEIGHTS.forEach((y, i) => {
      const L = dp(y, n), a = arrows[i];
      a.setAttribute('y1', y); a.setAttribute('y2', y);
      a.setAttribute('x1', AX);
      a.setAttribute('x2', (AX - L).toFixed(1)); // 正(外向き)は左へ、負(内向き)は右へ
      a.setAttribute('opacity', Math.abs(L) < 2 ? 0 : 1);
    });
    glass.setAttribute('opacity', broken() ? 0 : 1);
    winText.textContent = broken() ? '奥の窓(割れた)' : '奥の窓(閉)';
  }

  function emit(dt) {
    const n = yn();
    emitS += dt * 16; while (emitS >= 1) { emitS--; smokeP.add({ x: X0 + 12, y: DOOR + 3 + r() * (n - DOOR - 6), vx: 0, vy: 0, life: 1.6 }); }
    emitA += dt * 14; while (emitA >= 1) { emitA--; airP.add({ x: X0 - 14, y: n + 6 + r() * (YF - n - 12), vx: 0, vy: 0, life: 2 }); }
    if (broken()) { emitW += dt * 10; while (emitW >= 1) { emitW--; smokeP.add({ x: X1 - 14, y: WIN.y0 + 4 + r() * (WIN.y1 - WIN.y0 - 8), vx: 70, vy: -4, life: 0.6 }); } }
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt);
    emit(dt);
    const n = yn();
    // 粒の速さは、その高さの圧力差の向きと大きさに合わせる(見た目の値)
    smokeP.step(dt, p => { if (p.vx > 0) return; const L = Math.max(4, dp(Math.max(p.y, DOOR), n)); p.vx = p.x > X0 - 6 ? -(26 + 2.2 * L) : -8; p.vy = p.x < X0 - 6 ? -42 : 0; }); // 外へ出た煙は扉の外で上がる
    airP.step(dt, p => { p.vx = p.x < X0 + 10 ? 30 + 2.2 * Math.abs(dp(p.y, n)) : 60; p.vy = p.x > X0 + 10 ? Math.max(0, (YF - 10 - p.y)) * 0.9 : 0; });
    fire.flicker(dt);
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = cur().dur; smokeP.clear(); airP.clear(); draw();
    ctl.done(cur().result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; emitS = emitA = emitW = 0; r = rng(5);
    smokeP.clear(); airP.clear();
    ctl.clear(); draw();
  }

  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }

  reset();
  return { stop: () => tk.stop() };
}
