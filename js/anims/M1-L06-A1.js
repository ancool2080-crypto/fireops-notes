// M1-L06 4-1「流路」の動く図(D-066)
// 給気口 → 火 → 排気口の通り道 [S-035 pp.29-30]、下流で温度の層が崩れること [S-041 p.68]、閉じた扉の効果 [S-532 p.58; S-183 p.35] を、2階建ての断面で動かす模式図。
// 数値は出さない(SHOWS は空)。建物の形と開口の位置は決めて描いた。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'flow', label: '2つの開口を開ける', dur: 9.6,
    result: '開口が2つ以上あると、空気は一方から入り、煙は別の開口から出る。この「給気口 → 火 → 排気口」の通り道が流路である。上流の危険は比較的小さいが、火に空気を送っている。下流は、煙層の温度の層が崩れ、床から天井まで高温になりうる。' },
  { key: 'cut', label: '途中で玄関の扉を閉める', dur: 8.6,
    result: '閉じた扉は流路を断つ。国内の実大実験でも、天井着火の後でも開口を閉めれば火災の拡大を抑えられた。陽圧換気の実験では、閉じた扉の向こうの部屋は、温度とガスの濃度が生存の基準の範囲にとどまった。' },
];

// 2階建ての断面(SVG の座標)
const X0 = 50, X1 = 354, YR = 24, YS = 118, YG = 214;   // 左右の壁、2階の天井、床(1階の天井)、1階の床
const DOOR = 142, WALL1 = 246, WALL2 = 186;              // 扉の上端、1階の間仕切り、2階の寝室の壁
const WIN = [44, 84], HOLE = [266, 342];                 // 2階の窓、階段の開口
const FUEL = { x0: 130, x1: 176, h: 18 }, BASE = YG - FUEL.h;

const STATUS = {
  flow: [
    [1.6, '玄関を開ける', ''],
    [2.8, '2階の窓も開ける', ''],
    [4.8, '空気は低い開口から入り', '熱い煙は高い開口から出る'],
    [7.0, '給気口 → 火 → 排気口 が流路になる', '上流は冷たい空気。ただし火に空気を送る'],
    [Infinity, '下流は煙層の温度の層が崩れる', '床から天井まで高温になりうる'],
  ],
  cut: [
    [1.6, '玄関を開ける', ''],
    [2.8, '2階の窓も開ける', ''],
    [4.8, '給気口 → 火 → 排気口 が流路になる', ''],
    [5.8, '玄関の扉を閉める', ''],
    [Infinity, '閉じた扉が流路を断つ', '空気が入らず、火の拡大が抑えられる'],
  ],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'flow', t = 0, playing = false, ph = 0, r = rng(61);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '開口の操作', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 290',
    title: '流路の上流と下流の模式図',
    desc: '2階建ての住宅の断面。1階の左に玄関(給気口)、中央に火、右の階段の上の2階に窓(排気口)がある。両方を開けると、空気が玄関から火へ、熱い煙が火から階段を上がって窓へ流れる。火より手前が上流、火から窓までが下流で、下流は床から天井まで煙で満ちる。扉を閉じた2階の寝室には煙が入らない。玄関の扉を閉めると流れが止まり、火は小さくなる。',
  });
  const ids = defs(root), smokeFill = `url(#${ids.smoke})`, flameFill = `url(#${ids.flame})`;
  const airMk = arrowMarker(root, 'fill: var(--an-air)'), hotMk = arrowMarker(root, 'fill: var(--an-heat)');
  svg('rect', { x: X0, y: YR, width: X1 - X0, height: YG - YR, style: 'fill: var(--an-room)' }, root);
  const smoke1 = svg('path', { fill: smokeFill }, root);
  const smokeS = svg('rect', { x: WALL1, y: YS, width: X1 - WALL1, height: 0, fill: smokeFill }, root);
  const smoke2 = svg('rect', { x: WALL2, y: YR, width: X1 - WALL2, height: 0, fill: smokeFill }, root);
  // 階段
  let sd = `M262,${YG}`;
  for (let i = 0; i < 7; i++) sd += ` v${-(YG - YS) / 7} h${(HOLE[1] - 262) / 7}`;
  svg('path', { d: sd, fill: 'none', style: 'stroke: var(--an-item)', 'stroke-width': 3 }, root);
  svg('rect', { x: FUEL.x0, y: BASE, width: FUEL.x1 - FUEL.x0, height: FUEL.h, rx: 4, style: 'fill: var(--an-fuel)' }, root);
  const flame = svg('path', { fill: flameFill }, root);
  const tongue = svg('path', { fill: flameFill, opacity: 0 }, root);
  // 流れ: 空気(上流)と、熱い煙(下流)
  const airG = svg('g', {}, root), hotG = svg('g', {}, root);
  const air = pathFlow(airG, 'fill: var(--an-air)', [[8, 198], [50, 198], [92, 198], [126, 198]], { spread: 10 });
  const hot = pathFlow(hotG, 'fill: var(--an-heat)', [[166, 144], [196, 133], [240, 153], [276, 150], [304, 122], [312, 92], [332, 68], [362, 62], [394, 44]], { spread: 9 });
  const airArrow = svg('path', { d: air.d, fill: 'none', style: 'stroke: var(--an-air)', 'stroke-width': 3, 'marker-end': `url(#${airMk})` }, airG);
  const hotArrow = svg('path', { d: hot.d, fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 3, 'marker-end': `url(#${hotMk})` }, hotG);
  // 壁・床・閉じた扉
  svg('path', { d: `M${X0},${DOOR} V${YR} H${X1} V${WIN[0]} M${X1},${WIN[1]} V${YG} H20 M${X0},${YS} H${HOLE[0]} M${HOLE[1]},${YS} H${X1} M${WALL1},${YS} V${DOOR} M${WALL2},${YR} V46`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  svg('rect', { x: WALL2 - 3, y: 46, width: 6, height: YS - 46, style: 'fill: var(--an-crew)' }, root);
  const door = svg('rect', { x: X0 - 3, y: DOOR, width: 6, height: YG - DOOR, style: 'fill: var(--an-crew)' }, root);
  const win = svg('rect', { x: X1 - 3, y: WIN[0], width: 6, height: WIN[1] - WIN[0], style: 'fill: var(--an-crew)' }, root);

  const label = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };
  const inText = label({ x: 3, y: 134, 'font-weight': 700 }, '給気口'), outText = label({ x: 399, y: 102, 'text-anchor': 'end', 'font-weight': 700 }, '排気口');
  label({ x: 118, y: 68, 'text-anchor': 'middle' }, '扉を閉じた');
  label({ x: 118, y: 86, 'text-anchor': 'middle' }, '寝室');
  // 上流・下流の範囲
  const range = svg('g', {}, root);
  svg('path', { d: `M${X0},224 v6 H126 v-6`, fill: 'none', style: 'stroke: var(--an-air)', 'stroke-width': 2 }, range);
  svg('path', { d: `M180,224 v6 H${X1} v-6`, fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 2 }, range);
  const rt = (x, s) => svg('text', { x, y: 246, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, range).textContent = s;
  rt(88, '上流 冷たい空気'); rt(267, '下流 熱い煙・火炎');
  const line1 = label({ x: 200, y: 267, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = label({ x: 200, y: 285, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function state() {
    const close = key === 'cut' ? smooth(4.8, 5.4, t) : 0;
    const path = smooth(2.2, 3.0, t);                               // 流路ができる
    return {
      door: smooth(0, 0.7, t) * (1 - close), win: smooth(1.6, 2.3, t), path: path * (1 - smooth(5.0, 5.9, t) * (key === 'cut' ? 1 : 0)),
      full: smooth(2.6, 5.6, t), fire: 0.3 + 0.7 * smooth(2.4, 5.4, t) * (1 - (key === 'cut' ? 0.95 * smooth(5.2, 7.6, t) : 0)),
    };
  }

  function draw() {
    const s = state(), wob = playing ? Math.sin(ph * 2.3) : 0;
    door.setAttribute('opacity', (1 - s.door).toFixed(2)); win.setAttribute('opacity', (1 - s.win).toFixed(2));
    inText.setAttribute('opacity', s.door > 0.5 ? 1 : 0); outText.setAttribute('opacity', s.win > 0.5 ? 1 : 0);
    range.setAttribute('opacity', s.path.toFixed(2));
    // 火より右(下流)だけ、煙が床まで下りる
    const yL = YS + 26, yD = yL + (YG - yL) * s.full;
    smoke1.setAttribute('d', `M${X0},${YS} H${WALL1} V${yD.toFixed(1)} C${WALL1 - 24},${yD.toFixed(1)} 186,${(yL + (yD - yL) * 0.5).toFixed(1)} 172,${yL} H${X0} Z`);
    smokeS.setAttribute('height', (24 + (YG - YS - 24) * s.full).toFixed(1));
    smoke2.setAttribute('height', (18 + (YS - YR - 18) * s.full).toFixed(1));
    flame.setAttribute('d', flameD(FUEL.x0 - 4, FUEL.x1 + 4, BASE, BASE - 8 - 64 * s.fire - 2 * wob));
    const tg = smooth(0.7, 1, s.fire), xr = 180 + 74 * tg;
    tongue.setAttribute('d', `M150,${YS + 4} H${xr} C${xr - 8},${YS + 14 + wob} ${xr - 34},${YS + 16} 196,${YS + 18} S160,${YS + 34} 146,${YS + 38} Z`);
    tongue.setAttribute('opacity', smooth(0, 0.3, tg).toFixed(2));
    airArrow.setAttribute('opacity', (0.75 * s.path).toFixed(2)); hotArrow.setAttribute('opacity', (0.75 * s.path).toFixed(2));
    const st = STATUS[key].find(([until]) => t < until);
    line1.textContent = t <= 0 ? '玄関も2階の窓も閉まっている' : st[1];
    line2.textContent = t <= 0 ? '' : st[2];
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const s = state();
    air.emit(dt, 14 * s.path, r); hot.emit(dt, 16 * s.path, r);
    air.step(dt, 60); hot.step(dt, 95);
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; air.clear(); hot.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; r = rng(61); air.clear(); hot.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }

  reset();
  return { stop: () => tk.stop() };
}
