// M1-L06 4-2「風と風影響火災」の動く図その2(D-066): 流路の有無と風の有無
// 米国の7階建ての実験 [S-017 pp.viii-x] の結果を、階を省いた断面で動かす模式図。
// 火災階より上の廊下と階段の 400℃超・毎秒約10 m は、毎秒9〜11 m の風で流路がある場合の値 [S-017 p.ix]。温度の分布は描かない(同じ色で塗る)。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['7階建て', '毎秒9〜11 m', '400℃', '毎秒約10 m'];

const CASES = [
  { key: 'wind', label: '風があり、流路がある', dur: 9.4, wind: '風 毎秒9〜11 m →',
    result: '毎秒9〜11 mの風で流路があると、火災階より上の廊下と階段に、400℃を超える温度と毎秒約10 mの流れが生じた。全装備の消防士でも耐えられない。炎が窓の中へ押し込まれるのは、屋内の消火に不利な兆候で、火災階への接近は慎重にする。' },
  { key: 'closed', label: '風があり、流路がない', dur: 8.6, wind: '風 →',
    result: '流路がなければ、建物の中で風影響火災の状態は起きない。火災住戸が風で外より高い圧力になると、炎は窓から脈打つように出る。脈打つ炎も、屋内の消火に不利な兆候である。住戸の扉と階段の扉を開ければ、廊下と階段が流路の下流になる。' },
  { key: 'calm', label: '風がなく、流路がある', dur: 9.0, wind: '風なし',
    result: '風がなくても、外 → 火災住戸 → 廊下 → 階段 → 屋上の出入口という流路ができると、廊下と階段の温度と流速が上がり、消防士に危険で、居住者には生存できない状態になった。風がなければ、火は出火した部屋から広がらず、住戸の外へも出なかった。' },
];

// 断面(SVG の座標)。左の壁が風上。3階分だけ描き、中央が火災階
const X0 = 64, XD = 196, XS = 288, X1 = 356;               // 風上の壁、住戸と廊下の境、廊下と階段の境、右の壁
const Y = [52, 108, 164, 220], BULK = 24;                   // 各階の床と天井、階段室の屋上の出っ張り(出入口は風下の側)
const LINT = 120, WIN = [120, 150], LUP = 64;               // 扉の上端、窓、上の階の階段の扉の上端
const FUEL = { x0: 108, x1: 146, h: 12 }, BASE = Y[2] - FUEL.h;

const STATUS = {
  wind: [
    [1.4, '住戸の扉・階段の扉・屋上の出入口が開く', ''],
    [4.6, '窓 → 廊下 → 階段 → 屋上 の流路ができる', '炎は窓の中へ押し込まれる'],
    [Infinity, '火災階より上の廊下と階段に', '400℃超・毎秒約10 m の流れ'],
  ],
  closed: [
    [1.4, '住戸の扉は閉まったまま', ''],
    [5.0, '流路がなく、熱い流れは廊下に出ない', '炎は窓から脈打つように出る'],
    [Infinity, '流路がなければ、建物の中で', '風影響火災の状態は起きない'],
  ],
  calm: [
    [1.4, '住戸の扉・階段の扉・屋上の出入口が開く', '風はない'],
    [4.8, '風がなくても、流路はできる', '廊下と階段の温度と流速が上がる'],
    [Infinity, '消防士に危険で、居住者には', '生存できない状態になった'],
  ],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'wind', t = 0, playing = false, ph = 0, acc = 0, r = rng(83);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '風と流路', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 288',
    title: '風影響火災の、風と流路の条件の模式図',
    desc: '高い建物の断面。左が風上の窓、中央の階の住戸で火災。風があり、住戸の扉・階段の扉・屋上の出入口が開くと、窓から廊下、階段、屋上へ熱い流れが通り、火災階より上の廊下と階段が400℃を超える。住戸の扉が閉まっていれば、流れは廊下に出ず、炎は窓から脈打って出る。風がなくても、流路ができると廊下と階段の温度と流速が上がる。',
  });
  const ids = defs(root), smokeFill = `url(#${ids.smoke})`, flameFill = `url(#${ids.flame})`;
  const hotMk = arrowMarker(root, 'fill: var(--an-heat)'), airMk = arrowMarker(root, 'fill: var(--an-air)');
  svg('path', { d: `M${X0},${Y[0]} H${XS} V${BULK} H${X1} V${Y[3]} H${X0} Z`, style: 'fill: var(--an-room)' }, root);
  const smokeD = svg('rect', { x: X0, y: Y[1], width: XD - X0, height: 26, fill: smokeFill }, root);
  // 下流(火災階の廊下・階段・上の階の廊下): 煙と、熱の色(一様に塗る)
  const down = svg('g', { opacity: 0 }, root);
  const shapes = [[XD, Y[1], XS - XD, Y[2] - Y[1]], [XS, BULK, X1 - XS, Y[2] - BULK], [XD, Y[0], XS - XD, Y[1] - Y[0]]];
  for (const [x, y, width, height] of shapes) svg('rect', { x, y, width, height, style: 'fill: var(--an-smoke-top)', opacity: 0.8 }, down);
  const tint = svg('g', { opacity: 0 }, root);
  for (const [x, y, width, height] of shapes) svg('rect', { x, y, width, height, style: 'fill: var(--an-heat)' }, tint);
  svg('rect', { x: FUEL.x0, y: BASE, width: FUEL.x1 - FUEL.x0, height: FUEL.h, rx: 3, style: 'fill: var(--an-fuel)' }, root);
  const flame = svg('path', { fill: flameFill }, root);
  const inFlame = svg('path', { fill: flameFill, opacity: 0 }, root), outFlame = svg('path', { fill: flameFill, opacity: 0 }, root);
  const windP = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2);
  // 流れ: 窓から火までは外の空気、火から先は熱い煙
  const airG = svg('g', {}, root), hotG = svg('g', {}, root);
  const air = pathFlow(airG, 'fill: var(--an-air)', [[10, 135], [52, 135], [100, 136]], { spread: 8 });
  const airArrow = svg('path', { d: air.d, fill: 'none', style: 'stroke: var(--an-air)', 'marker-end': `url(#${airMk})`, opacity: 0 }, airG);
  const hot = pathFlow(hotG, 'fill: var(--an-heat)', [[132, 128], [196, 138], [244, 140], [300, 134], [321, 106], [321, 62], [330, 42], [356, 38], [392, 38]], { spread: 8 });
  const hotArrow = svg('path', { d: hot.d, fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 3, 'marker-end': `url(#${hotMk})`, opacity: 0 }, hotG);
  // 壁と床。窓(破れている)・住戸の扉・階段の扉・屋上の出入口は開口にする
  svg('path', { d: `M${X0},${WIN[0]} V${Y[0]} H${XS} M${XS},${LUP} V${BULK} H${X1} M${X1},${Y[0]} V${Y[3]} H${X0} V${WIN[1]} M${X0},${Y[1]} H${XS} M${X0},${Y[2]} H${XS} M${XS},${Y[1]} V${LINT} M${XS},${Y[2]} V${Y[3]} M${XD},${Y[0]} V${Y[1]} M${XD},${Y[1]} V${LINT} M${XD},${Y[2]} V${Y[3]}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3.5 }, root);
  const panel = (x, y0, y1) => svg('rect', { x: x - 3, y: y0, width: 6, height: y1 - y0, style: 'fill: var(--an-crew)' }, root);
  const doorD = panel(XD, LINT, Y[2]), doorS = panel(XS, LINT, Y[2]), doorU = panel(XS, LUP, Y[1]), doorR = panel(X1, BULK, Y[0]);

  const label = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };
  const windText = label({ x: 4, y: 40, 'font-weight': 700 });
  label({ x: 398, y: 15, 'text-anchor': 'end' }, '屋上の出入口');
  label({ x: 4, y: 176 }, '破れた'); label({ x: 4, y: 192 }, '窓');
  label({ x: 130, y: 85, 'text-anchor': 'middle' }, '上の階'); label({ x: 130, y: 197, 'text-anchor': 'middle' }, '下の階');
  label({ x: 130, y: 238, 'text-anchor': 'middle' }, '住戸'); label({ x: 242, y: 238, 'text-anchor': 'middle' }, '廊下'); label({ x: 322, y: 238, 'text-anchor': 'middle' }, '階段');
  const tempText = svg('text', { x: 242, y: 86, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#ffffff', opacity: 0, style: 'paint-order: stroke; stroke: rgba(0,0,0,.5); stroke-width: 3' }, root);
  tempText.textContent = '400℃超';
  const line1 = label({ x: 200, y: 262, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = label({ x: 200, y: 281, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const wob = playing ? Math.sin(ph * 2.3) : 0, open = key === 'closed' ? 0 : smooth(0.2, 1.2, t);
    const path = key === 'closed' ? 0 : smooth(1.2, 2.2, t), full = key === 'closed' ? 0 : smooth(1.6, 4.4, t), strong = key === 'wind';
    windText.textContent = cur().wind;
    for (const p of [doorD, doorS, doorU, doorR]) p.setAttribute('opacity', (1 - open).toFixed(2));
    down.setAttribute('opacity', (full * (strong ? 1 : 0.75)).toFixed(2));
    tint.setAttribute('opacity', (full * (strong ? 0.42 : 0.16)).toFixed(2));
    tempText.setAttribute('opacity', strong ? smooth(4.4, 5, t).toFixed(2) : 0);
    hotArrow.setAttribute('opacity', (0.85 * path).toFixed(2)); hotArrow.setAttribute('stroke-width', strong ? 4.5 : 2.5);
    airArrow.setAttribute('opacity', (0.85 * path).toFixed(2)); airArrow.setAttribute('stroke-width', strong ? 4.5 : 2.5);
    flame.setAttribute('d', flameD(FUEL.x0 - 4, FUEL.x1 + 4, BASE, BASE - 30 - 2 * wob));
    // 風と流路がある: 炎は窓から中へ、扉を抜けて廊下へ押される
    const push = strong ? smooth(1.4, 3.6, t) : 0, xr = 150 + 100 * push;
    inFlame.setAttribute('d', `M106,${BASE} C108,${BASE - 16} 124,${Y[1] + 13} 150,${Y[1] + 12 + wob} C${150 + (xr - 150) * 0.5},${Y[1] + 14} ${xr - 20},${Y[1] + 18 - wob} ${xr},${Y[1] + 26} C${xr - 26},${Y[1] + 34} ${150 + (xr - 150) * 0.4},${Y[1] + 34 + wob} 156,${BASE} Z`);
    inFlame.setAttribute('opacity', smooth(0, 0.2, push).toFixed(2));
    // 風があって流路がない: 窓から脈打って出る(最後の状態では出ているところを描く)
    const pulse = key !== 'closed' ? 0 : playing ? smooth(0.8, 1.6, t) * Math.max(0, Math.sin((t - 1) * 3.6)) : t > 0 ? 0.8 : 0;
    const L = 40 * pulse;
    outFlame.setAttribute('d', `M${X0 + 20},${WIN[1] - 2} C${X0},${WIN[1]} ${(X0 - L * 0.7).toFixed(1)},${WIN[1] - 6} ${(X0 - L).toFixed(1)},${(WIN[0] - 12 * pulse).toFixed(1)} C${(X0 - L * 0.5).toFixed(1)},${WIN[0] + 6} ${X0 - 4},${WIN[0] + 2} ${X0 + 20},${WIN[0] + 4} Z`);
    outFlame.setAttribute('opacity', smooth(0, 0.25, pulse).toFixed(2));
    smokeD.setAttribute('height', key === 'closed' ? 34 : 26 + 14 * full);
    const st = STATUS[key].find(([until]) => t < until);
    line1.textContent = t <= 0 ? '7階建ての実験(階を省いて描いた)' : st[1];
    line2.textContent = t <= 0 ? '火災住戸の窓が破れ、扉は閉まっている' : st[2];
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    if (key !== 'calm') {
      acc += dt * 22;
      while (acc >= 1) { acc--; windP.add({ x: 2, y: 52 + r() * 166, vx: 105, vy: 0, life: 0.62 }); }
      windP.step(dt);
    }
    const path = key === 'closed' ? 0 : smooth(1.2, 2.2, t);
    const strong = key === 'wind';
    hot.emit(dt, (strong ? 30 : 12) * path, r); hot.step(dt, strong ? 210 : 85);
    air.emit(dt, (strong ? 26 : 11) * path, r); air.step(dt, strong ? 210 : 85);
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; windP.clear(); hot.clear(); air.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; r = rng(83); windP.clear(); hot.clear(); air.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
