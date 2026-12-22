// M1-L04 4-2「バックドラフト」の動く図(D-066)
// 成立の流れ [S-034 pp.125-127] と重力流 [S-034 pp.128-129]、着火の3つの時機 [S-034 pp.130-134] を、部屋の断面で動かす模式図。
// 開けた直後の兆候のうち「煙が引き戻される」「中性帯が床に近い」[S-034 p.139] も見せる。
// 部屋の奥行き・時間・着火源の位置は決めて描いた。火球の大きさは3つの場合で同じにした(大きさの違いは本文にない)。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, particlePool, smooth, uid } from './lib.js';

export const SHOWS = ['毎秒1〜2 m'];

// 着火の時刻 ti と、着火する点
const CASES = [
  { key: 'in', label: '入っていく途中', ti: 4.0, at: [140, 160],
    fire: ['空気が入っていく途中で着火', ''],
    result: '空気が入っていく途中で着火した場合。予混合の炎が速く広がり、膨張で残りの煙を開口から押し出し、押し出された煙が外で燃えて火球になる。流れ込む空気はおよそ毎秒1〜2 mで、煙が熱いほど速い。開けてからの遅れはどれも危険になりうる。' },
  { key: 'back', label: '跳ね返って出ていくとき', ti: 6.9, at: [38, 130],
    fire: ['跳ね返って出ていくときに着火', '予混合域が最大で、圧力も最大'],
    result: '奥の壁で跳ね返って出ていくときに着火した場合。空気の流れが奥の壁に届いて跳ね返ると予混合域はずっと大きくなり、このときの着火は予混合域が最大で、圧力も最大になる。' },
  { key: 'late', label: '出ていった後しばらくして', ti: 10.3, at: [150, 94],
    fire: ['出ていった後しばらくして着火', '扉の上枠より上に残ったガスが燃える'],
    result: '出ていった後しばらくしてから着火した場合。扉の上枠より上に残ったガスが燃える。天井の高い区画では、その量が多い。' },
];

// 部屋の断面(SVG の座標)。右の壁に扉(上枠 DT から床まで)、外は x > X1
const X0 = 16, X1 = 300, YC = 26, YF = 196, DT = 92;
const HA = 22;               // 流れ込む空気の層の厚さ
const YN = YF - 26;          // 開けた直後の中性帯(床に近い)
const SOFA = { x0: 30, x1: 92, h: 20 }, TABLE = { x0: 140, x1: 184, h: 26 };
// 火球の輪郭(ふくらみのある閉じた曲線)
function blobD(cx, cy, R, phase) {
  const n = 28, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, rr = R * (1 + 0.07 * Math.sin(5 * a + phase) + 0.035 * Math.sin(9 * a - phase * 1.3));
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a) * 0.9]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m = mid(pts[n - 1], pts[0]), dd = `M${m[0].toFixed(1)},${m[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) { m = mid(pts[i], pts[(i + 1) % n]); dd += ` Q${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`; }
  return dd + ' Z';
}
// 流れの段階(秒): 開ける → 引き戻される → 入る → 跳ね返る → 出ていく
const T_OPEN = 0.6, T_IN = 1.5, T_WALL = 5.1, T_BACK = 6.9, T_OUT = 8.9;

const FLOW = [
  [T_OPEN, '扉を開ける', ''],
  [T_IN, '開けた直後、煙が開口から引き戻される', '(空気が吸い込まれる)'],
  [2.4, '上から煙が出て、床に沿って空気が入る', '中性帯が床に近い'],
  [T_WALL, '空気の流れの上面や家具の周りで煙と混ざる', '燃える濃さに混ざった所が予混合域'],
  [T_BACK, '奥の壁で跳ね返り、予混合域がずっと大きくなる', ''],
  [Infinity, '混ざった煙が開口から出ていく', '扉の上枠より上にガスが残る'],
];

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'in', t = 0, playing = false, ph = 0, emitS = 0, emitA = 0, emitR = 0, r = rng(29);
  const cur = () => CASES.find(c => c.key === key);
  const dur = () => cur().ti + 3.0;

  caseButtons(stage, '着火の時機', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 270',
    title: 'バックドラフトの成立の流れと、着火の3つの時機の模式図',
    desc: '右の壁に扉がある部屋の断面。未燃ガスを多く含む煙が床近くまで溜まっている。扉を開けると、煙が引き戻されたあと、上から煙が出て、床に沿って空気が入る(重力流)。空気の流れの上面で煙と混ざった予混合域ができ、奥の壁で跳ね返ると大きくなる。着火すると予混合の炎が速く広がり、膨張で残りの煙を開口から押し出し、外で火球になる。着火の時機を、入っていく途中、跳ね返って出ていくとき、出ていった後しばらくして、の3つから選べる。',
  });
  const ids = defs(root);
  const d = root.querySelector('defs');
  const mixId = uid('an-mix'), clipId = uid('an-clip');
  const pat = svg('pattern', { id: mixId, patternUnits: 'userSpaceOnUse', width: 7, height: 7, patternTransform: 'rotate(35)' }, d);
  svg('rect', { width: 3.2, height: 7, style: 'fill: var(--an-air)' }, pat);
  const clipC = svg('circle', { r: 0 }, svg('clipPath', { id: clipId }, d));

  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - 4 - YC, fill: `url(#${ids.smoke})` }, root);
  const mix = svg('path', { fill: `url(#${mixId})`, style: 'stroke: var(--an-air)', 'stroke-width': 1.2 }, root);
  const airG = svg('g', {}, root);
  const airBg = svg('path', { style: 'fill: var(--an-room)' }, airG);
  const airTint = svg('path', { style: 'fill: var(--an-air)', opacity: 0.4 }, airG);
  svg('rect', { x: SOFA.x0, y: YF - SOFA.h, width: SOFA.x1 - SOFA.x0, height: SOFA.h, rx: 5, style: 'fill: var(--an-fuel)' }, root);
  svg('rect', { x: TABLE.x0, y: YF - TABLE.h, width: TABLE.x1 - TABLE.x0, height: TABLE.h, rx: 2, style: 'fill: var(--an-item)' }, root);
  const glow = svg('ellipse', { cx: (SOFA.x0 + SOFA.x1) / 2, cy: YF - SOFA.h, rx: 18, ry: 3.5, fill: '#f08c00' }, root);
  // 予混合の炎(着火点からの円で切り抜く)と、区画を通る爆燃
  const pre = svg('path', { fill: `url(#${ids.flame})`, 'clip-path': `url(#${clipId})`, opacity: 0 }, root);
  const fill = svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const smokeP = particlePool(svg('g', {}, root), 'fill: var(--an-smoke-top)', 3.2);
  const airP = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2.3);
  // 外の火球
  const ball = svg('g', { opacity: 0 }, root);
  svg('path', { d: `M${X1},${DT + 46} C${X1 + 20},${DT + 40} ${X1 + 34},${DT + 10} ${X1 + 40},${DT - 14} L${X1 + 22},${DT - 18} C${X1 + 14},${DT - 2} ${X1 + 8},${DT} ${X1},${DT + 2} Z`, fill: `url(#${ids.flame})` }, ball);
  const ballOuter = svg('path', { fill: `url(#${ids.flame})` }, ball);
  const ballCore = svg('path', { fill: '#ffd43b', opacity: 0.55 }, ball);
  // 壁と扉
  svg('path', { d: `M${X1},${DT} V${YC} H${X0} V${YF} H396`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const door = svg('rect', { x: X1 - 3, y: DT, width: 6, height: YF - DT, style: 'fill: var(--an-wall)' }, root);
  const np = svg('line', { x1: X1 - 36, x2: X1 + 36, y1: YN, y2: YN, style: 'stroke: var(--an-edge)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4', opacity: 0 }, root);
  // 煙が引き戻される矢印
  const pullG = svg('g', { opacity: 0 }, root);
  const pm = svg('marker', { id: `${ids.arrow}-p`, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto-start-reverse' }, d);
  svg('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill: var(--an-label)' }, pm);
  svg('line', { x1: X1 + 44, x2: X1 + 8, y1: DT + 30, y2: DT + 30, style: 'stroke: var(--an-label)', 'stroke-width': 3, 'marker-end': `url(#${ids.arrow}-p)` }, pullG);
  const pt = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, pullG);
  svg('text', { x: X1 + 8, y: DT - 22 }, pt).textContent = '煙が';
  svg('text', { x: X1 + 8, y: DT - 6 }, pt).textContent = '引き戻される';
  // 着火源
  const spark = svg('g', { opacity: 0 }, root);
  svg('path', { d: 'M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z', fill: '#ffd43b', stroke: '#d9480f', 'stroke-width': 1.2 }, spark);
  const sparkText = svg('text', { 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#ffffff', opacity: 0, style: 'paint-order: stroke; stroke: rgba(0,0,0,.45); stroke-width: 3' }, root);
  sparkText.textContent = '着火源';

  // ラベル
  const gasText = svg('text', { x: 158, y: 52, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#ffffff' }, root);
  const mixText = svg('text', { 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#ffffff', opacity: 0, style: 'paint-order: stroke; stroke: rgba(0,0,0,.45); stroke-width: 3' }, root);
  mixText.textContent = '予混合域';
  const labels = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  const speed = svg('text', { x: 150, y: 214, 'text-anchor': 'middle', opacity: 0 }, labels);
  speed.textContent = '← 床に沿って空気が入る(毎秒1〜2 m)';
  const doorText = svg('text', { x: X1 + 8, y: 214 }, labels);
  const line1 = svg('text', { x: 200, y: 240, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);
  const line2 = svg('text', { x: 200, y: 259, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, root);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 流れの形(tf は流れの時刻。着火したら止める)
  const headX = tf => X1 - (X1 - X0 - 4) * Math.max(0, Math.min(1, (tf - T_IN) / (T_WALL - T_IN)));
  const bump = x => Math.exp(-(((x - (TABLE.x0 + TABLE.x1) / 2) / 26) ** 2));
  function shape(tf) {
    const xh = headX(tf), kr = smooth(T_WALL, T_BACK, tf), ko = smooth(T_BACK, T_OUT, tf);
    const xr = X0 + (X1 - X0) * kr;                       // 跳ね返った流れの先
    const airTop = YF - HA - (YF - HA - (DT + 10)) * ko;   // 出ていくと、空気の層が扉の上枠の高さまで上がる
    const top = x => {
      const along = (X1 - x) / (X1 - X0);
      const inflow = 6 + 16 * along + (xh < x ? 12 * bump(x) : 0);
      const big = inflow + 60 * (1 - 0.35 * (x - X0) / (X1 - X0));
      const back = inflow + (big - inflow) * smooth(xr + 30, xr - 10, x) * Math.min(1, kr * 4);
      const yTop = airTop - back;
      return yTop + ((DT - 6) - yTop) * ko;                // 出ていった後は上枠のまわりの帯だけが残る
    };
    return { xh, kr, ko, airTop, top };
  }
  // 予混合域。描くときは上の縁から床まで(下の部分は空気の層で隠れる)、炎は空気の層の上面まで
  function mixPath(sh, flame = false) {
    if (sh.xh >= X1 - 2) return '';
    const x0 = Math.max(X0, sh.xh), yb = flame ? sh.airTop : YF;
    let p = `M${X1},${sh.top(X1).toFixed(1)}`;
    for (let x = X1 - 8; x > x0; x -= 8) p += ` L${x},${sh.top(x).toFixed(1)}`;
    if (sh.kr > 0) return p + ` L${X0},${sh.top(X0).toFixed(1)} L${X0},${yb} L${X1},${yb} Z`; // 奥の壁に届いた後は、先の丸みをなくす
    const yt = sh.top(x0) - 6;
    p += ` L${(x0 + 6).toFixed(1)},${yt.toFixed(1)} C${(x0 - 6).toFixed(1)},${yt.toFixed(1)} ${(x0 - 8).toFixed(1)},${yb - 4} ${x0.toFixed(1)},${yb} L${X1},${yb} Z`;
    return p;
  }
  function airPath(sh) {
    if (sh.xh >= X1 - 2) return '';
    const x0 = Math.max(X0, sh.xh), y = sh.airTop;
    if (sh.kr > 0) return `M${X1},${y.toFixed(1)} L${X0},${y.toFixed(1)} L${X0},${YF} L${X1},${YF} Z`;
    return `M${X1},${y.toFixed(1)} L${(x0 + 12).toFixed(1)},${y.toFixed(1)} C${(x0 + 2).toFixed(1)},${(y - 4).toFixed(1)} ${(x0 - 4).toFixed(1)},${(y + 8).toFixed(1)} ${x0.toFixed(1)},${YF} L${X1},${YF} Z`;
  }

  function draw() {
    const c = cur(), tf = Math.min(t, c.ti), sh = shape(tf);
    const open = smooth(0, T_OPEN, t);
    door.setAttribute('opacity', (1 - open).toFixed(2));
    doorText.textContent = open > 0.5 ? '扉(開)' : '扉(閉)';
    const mp = mixPath(sh);
    mix.setAttribute('d', mp);
    const ap = airPath(sh);
    airBg.setAttribute('d', ap); airTint.setAttribute('d', ap);
    // 燃えた後は、予混合域と空気の層を消す
    const gone = smooth(c.ti + 0.4, c.ti + 1.2, t);
    mix.setAttribute('opacity', (1 - gone).toFixed(2)); airG.setAttribute('opacity', (1 - gone).toFixed(2));
    glow.setAttribute('opacity', (0.8 * (0.8 + 0.2 * Math.sin(ph))).toFixed(2));
    gasText.textContent = sh.ko > 0.5 ? '扉の上枠より上に残ったガス' : '未燃ガスを多く含む煙';
    gasText.setAttribute('opacity', (1 - smooth(c.ti, c.ti + 0.3, t)).toFixed(2));
    // 予混合域の文字は、帯の上の煙の中に置く
    const showMix = t > 2.4 && t < c.ti && sh.ko < 0.5;
    const mx = Math.max(sh.xh + 40, 230);
    mixText.setAttribute('x', mx.toFixed(1)); mixText.setAttribute('y', (sh.top(Math.min(X1, mx)) - 8).toFixed(1));
    mixText.setAttribute('opacity', showMix ? 1 : 0);
    np.setAttribute('opacity', t > T_IN && t < T_BACK && t < c.ti ? 1 : 0);
    pullG.setAttribute('opacity', t > T_OPEN && t < T_IN ? 1 : 0);
    speed.setAttribute('opacity', t > T_IN && t < Math.min(T_BACK, c.ti) ? 1 : 0);
    // 着火源と着火
    const [ix, iy] = c.at;
    spark.setAttribute('transform', `translate(${ix} ${iy}) scale(${(1 + 0.15 * Math.sin(ph * 3)).toFixed(2)})`);
    const sp = smooth(c.ti - 0.5, c.ti - 0.3, t) * (1 - smooth(c.ti + 0.1, c.ti + 0.4, t));
    spark.setAttribute('opacity', sp.toFixed(2));
    // 文字は予混合域の帯の上(煙の中)に置く
    sparkText.setAttribute('x', ix + (ix < 60 ? 18 : 0)); sparkText.setAttribute('y', Math.min(iy - 16, (key === 'late' ? DT - 6 : sh.top(ix)) - 6).toFixed(1));
    sparkText.setAttribute('opacity', sp.toFixed(2));
    const burn = smooth(c.ti, c.ti + 0.8, t);
    clipC.setAttribute('cx', ix); clipC.setAttribute('cy', iy); clipC.setAttribute('r', (420 * burn).toFixed(1));
    pre.setAttribute('d', key === 'late' ? `M${X0},${YC} H${X1} V${(DT + 10).toFixed(1)} H${X0} Z` : mixPath(sh, true));
    pre.setAttribute('opacity', (t >= c.ti ? 1 - smooth(c.ti + 0.8, c.ti + 1.4, t) : 0).toFixed(2));
    fill.setAttribute('opacity', (0.72 * smooth(c.ti + 0.5, c.ti + 1.1, t)).toFixed(2));
    const fb = smooth(c.ti + 1.2, c.ti + 2.2, t);
    ball.setAttribute('opacity', smooth(0, 0.2, fb).toFixed(2));
    ballOuter.setAttribute('d', blobD(350, 66, 38, ph * 0.7));
    ballCore.setAttribute('d', blobD(348, 74, 19, ph * 0.7 + 1.5));
    ball.setAttribute('transform', `translate(${X1} ${DT + 20}) scale(${(0.15 + 0.85 * fb + (playing ? 0.03 * Math.sin(ph * 2) : 0)).toFixed(3)}) translate(${-X1} ${-(DT + 20)})`);
    // 文
    let st;
    if (t <= 0) st = ['換気支配で、未燃ガスを多く含む煙が溜まった部屋', '扉は閉まっている'];
    else if (t < c.ti - 0.5) st = FLOW.find(([until]) => t < until).slice(1);
    else if (t < c.ti + 0.1) st = c.fire;
    else if (t < c.ti + 0.9) st = ['予混合の炎が速く広がる', c.fire[1]];
    else if (t < c.ti + 1.6) st = ['膨張で残りの煙を開口から押し出す', ''];
    else st = ['押し出された煙が外で燃え、火球になる', '未燃ガスが多いほど火球は大きい'];
    line1.textContent = st[0]; line2.textContent = st[1];
  }

  function emit(dt) {
    const c = cur(), ign = t >= c.ti;
    if (t < T_OPEN) return;
    // 引き戻される煙
    if (t < T_IN) {
      emitS += dt * 18; while (emitS >= 1) { emitS--; smokeP.add({ x: X1 + 6 + r() * 20, y: DT + 8 + r() * 44, vx: -55, vy: 0, life: 0.8 }); }
      return;
    }
    // 上から出る煙(混ざった煙が出ていくと、出る範囲は扉の上枠へ縮む。着火の後は、膨張で押し出されて速く多く出る)
    const push = smooth(c.ti + 0.6, c.ti + 0.9, t) * (1 - smooth(c.ti + 1.6, c.ti + 2.0, t));
    const ko = smooth(T_BACK, T_OUT, Math.min(t, c.ti)), yLow = YN - (YN - DT - 8) * ko;
    if ((!ign && t < T_OUT) || push > 0) {
      emitS += dt * (ign ? 60 * push : 14);
      while (emitS >= 1) { emitS--; smokeP.add({ x: X1 - 6, y: DT + 3 + r() * (yLow - DT - 6), vx: ign ? 170 : 60, vy: -4, life: ign ? 0.7 : 1.5 }); }
    }
    if (ign) return;
    // 床に沿って入る空気と、跳ね返って戻る空気(出ていく段階では描かない)
    if (t < T_BACK) { emitA += dt * 12; while (emitA >= 1) { emitA--; airP.add({ x: X1 + 24, y: YF - 4 - r() * (HA - 6), vx: -78, vy: 0, life: 5 }); } }
    if (t > T_WALL && t < T_BACK) { emitR += dt * 8; while (emitR >= 1) { emitR--; airP.add({ x: X0 + 8, y: YF - HA - 10 - r() * 30, vx: 70, vy: 0, life: 4, ret: true }); } }
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(dur(), t + dt); ph += dt * 6;
    emit(dt);
    const c = cur(), sh = shape(Math.min(t, c.ti)), xr = X0 + (X1 - X0) * sh.kr;
    smokeP.step(dt, p => { if (p.x > X1 + 4 && p.vx > 0) p.vy = -34; });
    airP.step(dt, p => {
      if (t >= c.ti || sh.ko > 0) { p.life = Math.min(p.life, p.age + 0.4); return; }
      if (p.ret) { if (p.x > xr) p.life = Math.min(p.life, p.age + 0.2); if (p.x > X1 - 4) p.vy = -30; return; }
      if (p.x < sh.xh + 6) p.life = Math.min(p.life, p.age + 0.2);
    });
    draw();
    if (t >= dur()) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = dur(); smokeP.clear(); airP.clear(); draw();
    ctl.done(cur().result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; ph = 0; emitS = emitA = emitR = 0; r = rng(29);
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
