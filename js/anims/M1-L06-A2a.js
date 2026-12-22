// M1-L06 4-2「風と風影響火災」の動く図その1(D-066): 風速と、風が建物に作る圧力
// 風の圧力は風速の2乗に比例し、毎秒1 m で 0.4 Pa、10 m で 40 Pa [S-035 p.34]。風上は正圧、風下は負圧(風上のおよそ半分)、平らな屋根は負圧 [S-035 pp.34-35]。
// 火災室の煙層が作る圧力差(15 Pa 程度まで、M1-L02)を目安の線で重ねる。途中の値は数値で出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, playControls, defs, particlePool, arrowMarker } from './lib.js';

export const SHOWS = ['毎秒1 m', '毎秒10 m', '0.4 Pa', '40 Pa', '15 Pa'];

const DUR = 8.2, T0 = 1.2, T1 = 7.0;
const RESULT = '風の圧力は風速の2乗に比例する。風速が毎秒1 mから10 mになると、風上側の圧力は例えば0.4 Paから40 Paに上がる。風が建物に作る圧力差は、火災室の煙層が作る圧力差(15 Pa程度まで)と同じか、それ以上になりうる。';

const BD = { x0: 74, x1: 142, y0: 92, y1: 196 };           // 建物
const GR = { x0: 238, x1: 384, y0: 48, y1: 196, vmax: 10.6, pmax: 43 }; // グラフ
const gx = v => GR.x0 + (GR.x1 - GR.x0) * (v / GR.vmax), gy = p => GR.y1 - (GR.y1 - GR.y0) * (p / GR.pmax);
const pOf = v => 0.4 * v * v;                              // 本文の2点(1 m → 0.4 Pa、10 m → 40 Pa)を通る2乗の曲線

export function mount(stage) {
  const reduce = reduceMotion();
  let t = 0, playing = false, r = rng(71), acc = 0;
  const root = stageSvg(stage, {
    viewBox: '0 0 400 272',
    title: '風速と、風が建物に作る圧力の模式図',
    desc: '左は風を受ける建物。風上の壁は押され(正圧)、風下の壁と平らな屋根は引かれる(負圧)。右は風速と風上側の圧力のグラフで、毎秒1 mの0.4 Paから毎秒10 mの40 Paまで、2乗の曲線で急に上がる。火災室の煙層が作る圧力差の15 Pa程度を破線で示し、風の圧力がそれを超える。',
  });
  defs(root);
  const mk = arrowMarker(root, 'fill: var(--an-edge)', 3);
  const label = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };
  // 建物と風
  const wind = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2);
  label({ x: 4, y: 20, 'font-weight': 700 }, '風 →');
  svg('rect', { x: BD.x0, y: BD.y0, width: BD.x1 - BD.x0, height: BD.y1 - BD.y0, style: 'fill: var(--an-room); stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  svg('line', { x1: 4, x2: 204, y1: BD.y1, y2: BD.y1, style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const mkArrow = () => svg('line', { style: 'stroke: var(--an-edge)', 'stroke-width': 4, 'marker-end': `url(#${mk})` }, root);
  const front = [114, 142, 170].map(y => ({ y, el: mkArrow() })), back = [114, 142, 170].map(y => ({ y, el: mkArrow() })), roof = [92, 124].map(x => ({ x, el: mkArrow() }));
  label({ x: 108, y: 128, 'text-anchor': 'middle' }, '建物');
  label({ x: 34, y: 214, 'text-anchor': 'middle' }, '風上');
  label({ x: 34, y: 231, 'text-anchor': 'middle' }, '正圧(+)');
  label({ x: 176, y: 214, 'text-anchor': 'middle' }, '風下');
  label({ x: 176, y: 231, 'text-anchor': 'middle' }, '負圧(−)');
  label({ x: 108, y: 46, 'text-anchor': 'middle' }, '屋根 負圧(−)');
  // グラフ
  svg('path', { d: `M${GR.x0},${GR.y0 - 8} V${GR.y1} H${GR.x1 + 8}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, root);
  label({ x: GR.x0 - 6, y: 20 }, '風上側の圧力');
  svg('line', { x1: GR.x0, x2: GR.x1 + 8, y1: gy(15), y2: gy(15), style: 'stroke: var(--an-heat)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, root);
  label({ x: GR.x0 + 5, y: gy(15) - 24 }, '火災室の煙層'); label({ x: GR.x0 + 5, y: gy(15) - 7 }, '〜15 Pa');
  label({ x: gx(1), y: 214, 'text-anchor': 'middle' }, '毎秒1 m'); label({ x: gx(10) + 8, y: 214, 'text-anchor': 'end' }, '毎秒10 m');
  svg('line', { x1: gx(1), x2: gx(1), y1: GR.y1 - 4, y2: GR.y1 + 4, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, root);
  svg('line', { x1: gx(10), x2: gx(10), y1: GR.y1 - 4, y2: GR.y1 + 4, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, root);
  const curve = svg('path', { fill: 'none', style: 'stroke: var(--an-edge)', 'stroke-width': 3 }, root);
  const dot = svg('circle', { r: 5, style: 'fill: var(--an-edge)' }, root);
  const pLow = label({ x: gx(1) + 9, y: gy(0.4) - 6, 'font-weight': 700 }, '0.4 Pa'), pHigh = label({ x: gx(10) - 10, y: gy(40) + 2, 'text-anchor': 'end', 'font-weight': 700 }, '40 Pa');
  const line1 = label({ x: 200, y: 261, 'text-anchor': 'middle', 'font-weight': 700 });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);
  const speed = () => 1 + 9 * Math.max(0, Math.min(1, (t - T0) / (T1 - T0)));

  function draw() {
    const v = speed(), p = pOf(v), f = p / 40;
    const show = (el, on) => el.setAttribute('opacity', on ? 1 : 0);
    // 矢印の長さは圧力に比例(風下は風上の半分)。短すぎるものは描かない
    for (const a of front) { const L = 58 * f; show(a.el, L > 5); a.el.setAttribute('x1', (BD.x0 - 6 - L).toFixed(1)); a.el.setAttribute('x2', BD.x0 - 6); a.el.setAttribute('y1', a.y); a.el.setAttribute('y2', a.y); }
    for (const a of back) { const L = 29 * f; show(a.el, L > 5); a.el.setAttribute('x1', BD.x1 + 6); a.el.setAttribute('x2', (BD.x1 + 6 + L).toFixed(1)); a.el.setAttribute('y1', a.y); a.el.setAttribute('y2', a.y); }
    for (const a of roof) { const L = 29 * f; show(a.el, L > 5); a.el.setAttribute('x1', a.x); a.el.setAttribute('x2', a.x); a.el.setAttribute('y1', BD.y0 - 5); a.el.setAttribute('y2', (BD.y0 - 5 - L).toFixed(1)); }
    let d = '';
    for (let x = 1; x < v; x += 0.25) d += `${d ? 'L' : 'M'}${gx(x).toFixed(1)},${gy(pOf(x)).toFixed(1)} `;
    curve.setAttribute('d', d + `${d ? 'L' : 'M'}${gx(v).toFixed(1)},${gy(p).toFixed(1)}`);
    dot.setAttribute('cx', gx(v).toFixed(1)); dot.setAttribute('cy', gy(p).toFixed(1));
    show(pLow, v < 1.6); show(pHigh, v >= 10);
    line1.textContent = v <= 1 ? '毎秒1 m では 0.4 Pa' : v < 10 ? '圧力は風速の2乗で上がる' : '毎秒10 m では 40 Pa';
  }
  function frame(dt) {
    if (!playing) return false;
    t = Math.min(DUR, t + dt);
    const v = speed();
    acc += dt * 16;
    while (acc >= 1) { acc--; const y = 60 + r() * 130; wind.add({ x: 2 + r() * 10, y, vx: 14 * v, vy: 0, life: 9 }); }
    wind.step(dt, p => {
      p.vx = 14 * v;
      // 建物の手前で上へ逃げ、屋根の上を越える
      if (p.x > BD.x0 - 26 && p.x < BD.x0 && p.y > BD.y0 - 36) { p.vy = -10 * v; p.vx = 5 * v; } else p.vy = 0;
      if (p.x > BD.x0 - 8 && p.x < BD.x1 && p.y > BD.y0 - 4) p.life = 0;
      if (p.x > 200) p.life = Math.min(p.life, p.age + 0.2);
    });
    draw();
    if (t >= DUR) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = DUR; wind.clear(); draw(); ctl.done(RESULT); }
  function reset() { tk.stop(); playing = false; t = 0; acc = 0; r = rng(71); wind.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
