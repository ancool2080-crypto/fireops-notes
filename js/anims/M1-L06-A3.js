// M1-L06 4-3「陽圧換気」の動く図(D-066)
// 排気口を火災室に開けた場合、別の部屋に開けた場合、両方に開けた場合 [S-532 pp.29, 34-35, 40] を、住宅の平面図で切り替える模式図。
// 制圧前に使う陽圧攻撃の要点。数値は出さない(SHOWS は空)。間取りと煙の濃さは決めて描いた。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'fire', label: '火災室に開ける', dur: 9.0,
    result: '排気口を火災室に作ると、送風機の空気が火災室を通り、煙と熱が排気口から外へ出る。火点と排気口の間は、隊員にも要救助者にもいられない場所になる。送風で排気口から出る火炎は強まるので、周囲への延焼にも注意する。陽圧攻撃は火点への放水の代わりにならない。' },
  { key: 'other', label: '別の部屋に開ける', dur: 9.0,
    result: '火災室以外に排気口を開けると、その部屋へ向かう意図しない流路ができ、煙や火をその部屋へ引き込む。実験では、その部屋の温度が上がった。' },
  { key: 'both', label: '両方に開ける', dur: 9.0,
    result: '火災室に排気口があっても、火災室以外の余分な開口は陽圧攻撃を効かなくする。陽圧攻撃では、送風機の圧力が火災の圧力を上回る必要がある。' },
];

// 平面図(SVG の座標)
const X0 = 64, X1 = 344, Y0 = 36, YM = 124, Y1 = 206, XM = 196;
const ENT = [146, 188], VF = [58, 100], VO = [146, 190];    // 玄関、火災室の排気口(右の壁)、別の部屋の排気口(上の壁)
const DO = [146, 186], DF = [216, 252];                     // 別の部屋の扉、火災室の扉

const STATUS = {
  fire: [[1.4, '火災室に排気口を作る', ''], [2.6, '玄関から送風を始める', ''],
    [5.6, '空気が火災室を通り、煙と熱が外へ出る', ''], [Infinity, '火点と排気口の間は、いられない場所になる', '排気口から出る火炎は強まる']],
  other: [[1.4, '別の部屋に排気口を作る', ''], [2.6, '玄関から送風を始める', ''],
    [5.6, 'その部屋へ向かう、意図しない流路ができる', ''], [Infinity, '煙や火をその部屋へ引き込む', 'その部屋の温度が上がる']],
  both: [[1.4, '火災室と別の部屋の両方を開ける', ''], [2.6, '玄関から送風を始める', ''],
    [5.6, '余分な開口のほうへも、流れができる', ''], [Infinity, '余分な開口は、陽圧攻撃を効かなくする', '']],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'fire', t = 0, playing = false, ph = 0, r = rng(97);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '排気口の位置', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 274',
    title: '陽圧換気の排気口の位置の模式図(平面図)',
    desc: '住宅の平面図。左の玄関の外に送風機、右上が火災室、左上が別の部屋、下が廊下と居間。排気口を火災室に作ると、空気が火災室を通って煙と熱が外へ出る。別の部屋に作ると、火災室の煙と火がその部屋へ引き込まれる。両方に作ると、空気が余分な開口へ抜けて効果が落ちる。',
  });
  const ids = defs(root), flameFill = `url(#${ids.flame})`;
  const airMk = arrowMarker(root, 'fill: var(--an-air)'), hotMk = arrowMarker(root, 'fill: var(--an-heat)');
  svg('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, style: 'fill: var(--an-room)' }, root);
  const sm = (x, y, w, h) => svg('rect', { x, y, width: w, height: h, style: 'fill: var(--an-smoke-top)' }, root);
  const smO = sm(X0, Y0, XM - X0, YM - Y0), smF = sm(XM, Y0, X1 - XM, YM - Y0), smH = sm(X0, YM, X1 - X0, Y1 - YM);
  const heatO = svg('rect', { x: X0, y: Y0, width: XM - X0, height: YM - Y0, style: 'fill: var(--an-heat)', opacity: 0 }, root);
  const flame = svg('path', { fill: flameFill }, root), out = svg('path', { fill: flameFill, opacity: 0 }, root), pull = svg('path', { fill: flameFill, opacity: 0 }, root);
  // 流れの通り道
  const airG = svg('g', {}, root), hotG = svg('g', {}, root);
  const A = 'fill: var(--an-air)', H = 'fill: var(--an-heat)';
  const F = {
    airF: pathFlow(airG, A, [[44, 167], [90, 168], [170, 166], [222, 150], [235, 122], [252, 104]], { spread: 9 }),
    hotF: pathFlow(hotG, H, [[296, 84], [320, 79], [350, 79], [394, 79]], { spread: 9 }),
    airO: pathFlow(airG, A, [[44, 164], [96, 163], [142, 150], [160, 122], [159, 80], [158, 34], [158, 8]], { spread: 6 }),
    hotO: pathFlow(hotG, H, [[262, 92], [240, 112], [229, 140], [204, 152], [184, 142], [177, 118], [177, 80], [177, 34], [177, 8]], { spread: 6 }),
  };
  const arrows = {};
  for (const [k, f] of Object.entries(F)) {
    const isAir = k.startsWith('air');
    arrows[k] = svg('path', { d: f.d, fill: 'none', style: `stroke: var(${isAir ? '--an-air' : '--an-heat'})`, 'stroke-width': 3, 'marker-end': `url(#${isAir ? airMk : hotMk})`, opacity: 0 }, isAir ? airG : hotG);
  }
  // 壁と、排気口の閉じた窓
  svg('path', { d: `M${X0},${ENT[0]} V${Y0} H${VO[0]} M${VO[1]},${Y0} H${X1} V${VF[0]} M${X1},${VF[1]} V${Y1} H${X0} V${ENT[1]} M${XM},${Y0} V${YM} M${X0},${YM} H${DO[0]} M${DO[1]},${YM} H${DF[0]} M${DF[1]},${YM} H${X1}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const paneO = svg('rect', { x: VO[0], y: Y0 - 3, width: VO[1] - VO[0], height: 6, style: 'fill: var(--an-crew)' }, root);
  const paneF = svg('rect', { x: X1 - 3, y: VF[0], width: 6, height: VF[1] - VF[0], style: 'fill: var(--an-crew)' }, root);
  // 送風機
  const fan = svg('g', { transform: 'translate(26 167)' }, root);
  svg('circle', { r: 17, fill: 'none', style: 'stroke: var(--an-crew)', 'stroke-width': 3 }, fan);
  const blades = svg('path', { d: 'M0,0 C4,-6 4,-13 0,-14 C-5,-11 -3,-5 0,0 M0,0 C7,0 13,4 12,8 C7,10 3,5 0,0 M0,0 C-3,6 -9,10 -12,7 C-11,2 -5,0 0,0', style: 'fill: var(--an-crew)' }, fan);

  const label = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };
  // 部屋の名前は、煙の濃さが変わっても読めるように札にする
  const tag = (x, y, text) => {
    const w = text.length * 14 + 8;
    svg('rect', { x: x - w / 2, y: y - 14, width: w, height: 19, rx: 4, style: 'fill: var(--an-room)', opacity: 0.9 }, root);
    label({ x, y, 'text-anchor': 'middle' }, text);
  };
  tag(228, 60, '火災室'); tag(102, 84, '別の部屋'); tag(298, 194, '廊下・居間');
  label({ x: 26, y: 203, 'text-anchor': 'middle' }, '送風機'); label({ x: 4, y: 138, 'font-weight': 700 }, '給気口');
  const outO = label({ x: 196, y: 26, 'font-weight': 700 }, '排気口'), outF = label({ x: 352, y: 50, 'font-weight': 700 }, '排気口');
  const line1 = label({ x: 200, y: 240, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = label({ x: 200, y: 260, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 場合ごとの流れの強さ(0〜1)
  const flows = () => {
    const k = smooth(1.8, 3.2, t);
    return key === 'fire' ? { airF: k, hotF: k, airO: 0, hotO: 0 } : key === 'other' ? { airF: 0, hotF: 0, airO: k, hotO: k } : { airF: 0.3 * k, hotF: 0.35 * k, airO: k, hotO: 0.6 * k };
  };

  function draw() {
    const f = flows(), wob = playing ? Math.sin(ph * 2.3) : 0, e = smooth(2.6, 7, t), open = smooth(0.2, 1, t);
    const oF = key !== 'other' ? open : 0, oO = key !== 'fire' ? open : 0;
    paneF.setAttribute('opacity', (1 - oF).toFixed(2)); paneO.setAttribute('opacity', (1 - oO).toFixed(2));
    outF.setAttribute('opacity', oF > 0.5 ? 1 : 0); outO.setAttribute('opacity', oO > 0.5 ? 1 : 0);
    // 煙の濃さ(向きだけ)
    const to = { fire: [0.12, 0.5, 0.05], other: [0.72, 0.78, 0.6], both: [0.5, 0.74, 0.42] }[key];
    smO.setAttribute('opacity', (0.15 + (to[0] - 0.15) * e).toFixed(2));
    smF.setAttribute('opacity', (0.78 + (to[1] - 0.78) * e).toFixed(2));
    smH.setAttribute('opacity', (0.45 + (to[2] - 0.45) * e).toFixed(2));
    heatO.setAttribute('opacity', (key === 'fire' ? 0 : (key === 'other' ? 0.35 : 0.18) * e).toFixed(2));
    flame.setAttribute('d', flameD(262, 304, 116, 66 - 2 * wob));
    // 火災室の排気口から出る火炎(火災室だけに開けたときに強まる)
    const L = 14 + 30 * e;
    out.setAttribute('d', `M${X1 - 40},${VF[1] - 6} C${X1 - 10},${VF[1]} ${X1 + L * 0.6},${VF[1] - 4 + wob} ${X1 + L + wob},${VF[0] + 18} C${X1 + L * 0.5},${VF[0] + 10} ${X1 - 6},${VF[0] + 2} ${X1 - 40},${VF[0] + 16} Z`);
    out.setAttribute('opacity', (key === 'fire' ? 0.9 * f.hotF : 0).toFixed(2));
    // 別の部屋へ引き込まれる火炎
    const g = key === 'other' ? smooth(4, 7, t) : 0;
    pull.setAttribute('d', `M272,112 C262,92 240,96 ${228 - 6 * g},${112 + 22 * g} C${236 - 4 * g},${120 + 26 * g} 256,${118 + 8 * g} 272,112 Z`);
    pull.setAttribute('opacity', (0.9 * g).toFixed(2));
    for (const k of Object.keys(F)) { arrows[k].setAttribute('opacity', (0.85 * smooth(0, 0.3, f[k])).toFixed(2)); arrows[k].setAttribute('stroke-width', (1.8 + 2.2 * f[k]).toFixed(1)); }
    blades.setAttribute('transform', `rotate(${(t > 1.4 ? (t - 1.4) * 500 : 0).toFixed(0)})`);
    const st = STATUS[key].find(([until]) => t < until);
    line1.textContent = t <= 0 ? '火災室の煙が廊下・居間に出ている' : st[1];
    line2.textContent = t <= 0 ? '制圧前に送風機を使う(陽圧攻撃)' : st[2];
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const f = flows();
    for (const k of Object.keys(F)) { F[k].emit(dt, 16 * f[k], r); F[k].step(dt, 90); }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { for (const x of Object.values(F)) x.clear(); };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; r = rng(97); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
