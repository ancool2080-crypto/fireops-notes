// M2-L06 4-2「放水の前の換気」の動く図(D-066)
// 玄関を開けた後、放水の前に追加の換気をした3回の実験(実験7・8・9)。どれも火災室の温度が上がった [S-009 p.308]。
// 下の3本の線は、換気してからの時間。位置は値に合わせた。温度の値は本文にないので、出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['約22秒', '約30秒', '10秒', '44秒'];

const COOL = '離れた所は、多くの場合、冷えた';
const CASES = [
  { key: 'r7', label: '火災室の上の屋根', sec: 32,
    result: '火災室の真上の屋根を開けると、ほぼ直ちに火災室の温度が上がり、約22秒後、放水が始まるのと同じころに最高になった(実験7)。' },
  { key: 'r8', label: '廊下の上の屋根', sec: 39,
    result: '火災室から離れた廊下の上の屋根を開けると、約30秒後に火災室がフラッシュオーバーを経た。熱い煙が火災室の入口の上部から廊下へ引かれ、階段の踊り場の高い位置の温度が上がった(実験8)。' },
  { key: 'r9', label: '玄関から送風', sec: 50,
    result: '送風機を玄関に向けると、10秒後から火災室の温度が上がり始め、44秒後、火災室の入口で放水する直前に最高になった(実験9、陽圧攻撃)。' },
];

const X0 = 58, XS = [130, 216], XF = 262, X1 = 358, YR = 34, YS = 118, YG = 200; // 玄関の壁、階段の左右、火災室の壁、奥の壁、2階の天井・床、1階の床
const DOOR = YG - 62, WIN = [52, 88], BED = [312, 348], BT = YS - 14;             // 玄関の上端、火災室の窓、燃えている物
const HOLE = { r7: [318, 346], r8: [226, 252] };                                  // 屋根の開口
const PRE = 1.5, RATE = 5.6, CX = 92, PX = 5.75;                                  // 換気する時刻、1秒を何秒分に進めるか、時間の線の左端と1秒あたりの長さ
const PEAK = { r7: 22, r8: 30, r9: 44 }, RISE = { r7: 0, r8: 0, r9: 10 };

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'r7', t = 0, playing = false, ph = 0, acw = 0, r = rng(113);
  const cur = () => CASES.find(c => c.key === key), dur = () => PRE + cur().sec / RATE, T0 = () => Math.max(0, (t - PRE) * RATE);

  caseButtons(stage, '換気のしかた', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 331',
    title: '放水の前に追加の換気をした3回の実験の模式図',
    desc: '2階建ての家の断面。左に玄関、中央に階段、右の2階に火災室がある。玄関は開いている。火災室の真上の屋根を開ける、廊下の上の屋根を開ける、玄関から送風する、の3つを切り替える。どれも火災室の火が大きくなる。廊下の上の屋根を開けた場合は、熱い煙が火災室から廊下へ引かれる。下の3本の線は、換気してから火災室の温度が最高になるまで、またはフラッシュオーバーまでの時間を並べたもの。',
  });
  const ids = defs(root), airMk = arrowMarker(root, 'fill: var(--an-air)', 3.6);
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2));
  const HALO = 'fill: #ffffff; paint-order: stroke; stroke: rgba(0,0,0,.6); stroke-width: 3';

  // 家の断面
  svg('rect', { x: X0, y: YR, width: X1 - X0, height: YG - YR, style: 'fill: var(--an-room)' }, root);
  const smF = svg('rect', { x: XF, y: YR, width: X1 - XF, height: 40, fill: `url(#${ids.smoke})` }, root), smH = svg('rect', { x: XS[0], y: YR, width: XF - XS[0], height: 24, fill: `url(#${ids.smoke})` }, root);
  const hot = svg('rect', { x: XF, y: YR, width: X1 - XF, height: 40, style: 'fill: var(--an-heat)' }, root), hotH = svg('rect', { x: XS[0], y: YR, width: XF - XS[0], height: 30, style: 'fill: var(--an-heat)', opacity: 0 }, root);
  const full = svg('path', { d: `M${XF + 2},${YR + 2} H${X1 - 2} V${YS - 3} Q344,${YS - 34} 334,${YS - 10} Q322,${YS - 44} 308,${YS - 12} Q296,${YS - 40} 284,${YS - 8} Q274,${YS - 32} ${XF + 2},${YS - 4} Z`, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  let sd = `M${XS[0]},${YG}`;
  for (let i = 0; i < 7; i++) sd += ` v${(YS - YG) / 7} h${(XS[1] - XS[0]) / 7}`;
  svg('path', { d: sd, fill: 'none', style: 'stroke: var(--an-item)', 'stroke-width': 3 }, root);
  svg('rect', { x: BED[0], y: BT, width: BED[1] - BED[0], height: YS - BT, rx: 3, style: 'fill: var(--an-fuel)' }, root);
  const wf = svg('path', { d: `M${X1 - 3},${WIN[1] - 4} C376,${WIN[1] - 10} 390,68 380,34 C374,48 366,54 ${X1 - 3},${WIN[0] + 2} Z`, fill: `url(#${ids.flame})` }, root);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const flowG = svg('g', {}, root), SMK = 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .7';
  const F = {
    win: pathFlow(flowG, SMK, [[330, 62], [350, 62], [372, 52], [396, 26]], { r: 3.2, spread: 7 }),
    r7: pathFlow(flowG, SMK, [[330, 78], [332, 58], [332, 34], [332, 4]], { r: 3.4, spread: 8 }),
    r8: pathFlow(flowG, SMK, [[316, 58], [282, 62], [258, 68], [242, 54], [239, 34], [239, 4]], { r: 3.4, spread: 7 }),
  };
  const air = pathFlow(flowG, 'fill: var(--an-air)', [[4, 188], [58, 186], [118, 182], [170, 146], [214, 106], [262, 104], [306, 104]], { r: 2.6, spread: 8 });
  const aAir = svg('path', { d: air.d, fill: 'none', style: 'stroke: var(--an-air)', 'marker-end': `url(#${airMk})` }, flowG);
  const steam = particlePool(svg('g', {}, root), 'fill: var(--an-steam); stroke: var(--an-steam-edge)', 4), water = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 1.9);
  svg('path', { d: `M${X0},${DOOR} V${YR} H${HOLE.r8[0]} M${HOLE.r8[1]},${YR} H${HOLE.r7[0]} M${HOLE.r7[1]},${YR} H${X1} V${WIN[0]} M${X1},${WIN[1]} V${YG} M4,${YG} H396 M${X0},${YS} H${XS[0]} V${YR} M${XS[1]},${YS} H${X1} M${XS[1] + 2},${YS} V${YG} M${XF},${YR} V${YR + 26}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const lid = Object.fromEntries(Object.entries(HOLE).map(([k, [a, b]]) => [k, svg('line', { x1: a, x2: b, y1: YR, y2: YR, style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root)]));
  svg('path', { d: `M${X0},${DOOR} L${X0 + 24},${DOOR + 5} V${YG - 6} L${X0},${YG - 2} Z`, style: 'fill: var(--an-fuel)', opacity: 0.75 }, root); // 開いた玄関の扉
  T({ x: 94, y: 81, 'text-anchor': 'middle' }, '別の部屋'); T({ x: 268, y: YR + 17, 'font-weight': 700, style: HALO }, '火災室'); T({ x: 288, y: 164, 'text-anchor': 'middle' }, '1階の部屋');
  T({ x: X0 + 14, y: YG + 17, 'text-anchor': 'middle' }, '玄関'); T({ x: 173, y: YG + 17, 'text-anchor': 'middle' }, '階段');
  const openT = { r7: T({ x: 310, y: 22, 'text-anchor': 'end', 'font-weight': 700 }, '屋根を開ける'), r8: T({ x: 218, y: 22, 'text-anchor': 'end', 'font-weight': 700 }, '屋根を開ける') };
  // 送風機
  const fan = svg('g', {}, root);
  svg('path', { d: `M12,${YG - 2} L22,${YG - 18} L32,${YG - 2}`, fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 3 }, fan);
  svg('circle', { cx: 22, cy: YG - 28, r: 13, style: 'fill: var(--an-room); stroke: var(--an-hose)', 'stroke-width': 3 }, fan);
  const blade = svg('path', { d: 'M0,0 Q5,-9 0,-10.5 Q-4,-7 0,0 M0,0 Q9,5 10.5,0 Q7,-4 0,0 M0,0 Q-5,9 0,10.5 Q4,7 0,0 M0,0 Q-9,-5 -10.5,0 Q-7,4 0,0', style: 'fill: var(--an-hose)' }, fan);
  T({ x: 24, y: YG - 48, 'text-anchor': 'middle' }, '送風機', fan);
  // 隊員とホース
  const crew = svg('g', {}, root);
  const hose = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, crew), body = svg('g', { style: 'fill: var(--an-crew)' }, crew);
  svg('circle', { cx: 0, cy: -85, r: 9 }, body);
  svg('path', { d: 'M-10,-74 L9,-74 L11,-38 L-10,-38 Z M-10,-40 L11,-40 L16,0 L6,0 L1,-26 L-5,0 L-15,0 Z' }, body);
  const arm = svg('line', { style: 'stroke: var(--an-crew)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, crew), noz = svg('path', { d: 'M-13,-2.4 L0,-3.8 V3.8 L-13,2.4 Z', style: 'fill: var(--an-hose)' }, crew);

  // 下の段: 換気してからの時間(3本を並べ、選んだものを動かす)
  svg('line', { x1: CX, x2: CX, y1: 226, y2: 286, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 }, root);
  const rows = CASES.map(({ key: k }, i) => {
    const y = 237 + i * 20, g = svg('g', {}, root), xr = CX + RISE[k] * PX, xp = CX + PEAK[k] * PX;
    const name = T({ x: CX - 6, y: y + 5, 'text-anchor': 'end' }, ['火災室の上', '廊下の上', '玄関の送風'][i], g);
    svg('line', { x1: CX, x2: k === 'r9' ? xr - 38 : xp, y1: y, y2: y, style: 'stroke: var(--an-label)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, g);
    const bar = k === 'r8' ? null : svg('rect', { x: xr, y: y - 6, height: 12, style: 'fill: var(--an-heat)', opacity: 0.75 }, g);
    const rise = k === 'r9' ? T({ x: xr - 5, y: y + 5, 'text-anchor': 'end' }, '10秒', g) : null;
    const end = svg('g', {}, g);
    svg('path', { d: `M${xp},${y - 7} l6,7 l-6,7 l-6,-7 Z`, style: 'fill: var(--an-edge)' }, end);
    T({ x: xp + 10, y: y + 5, 'font-weight': 700 }, { r7: '約22秒 最高', r8: '約30秒', r9: '44秒' }[k], end);
    const dot = svg('circle', { cy: y, r: 4.5, style: 'fill: var(--an-label)' }, g);
    return { k, g, name, bar, rise, end, dot, xr };
  });
  const line1 = T({ x: 200, y: 307, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 325, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  /** 換気してからの秒数 T0 で決まる状態。heat は火災室の火の強さ、fo はフラッシュオーバー、x は隊員の位置 */
  function state() {
    const T1 = T0(), s = (a, b) => smooth(a, b, T1), on = t > PRE;
    const heat = 0.55 + 0.45 * (key === 'r7' ? s(0, 22) : key === 'r8' ? s(2, 30) : s(10, 44)), W = key === 'r8' ? 1e6 : PEAK[key]; // 実験8は、放水を描かない
    return { on, heat: heat * (1 - 0.75 * s(W + 0.5, W + 8)), more: on ? s(0, 4) : 0, fo: key === 'r8' ? s(27, 31) : 0, draw8: key === 'r8' ? s(3, 26) : 0, water: T1 >= W && t < dur() - 0.3, x: key === 'r8' ? 100 : 100 + 132 * Math.max(0, Math.min(1, (T1 - (W - 17)) / 16)) };
  }
  function lines() {
    const T1 = T0(), done = t >= dur() - 0.3;
    if (t <= PRE) return ['玄関は開いている。放水はまだ', '玄関から空気が入り、火は燃えている'];
    if (key === 'r7') return T1 < 22 ? ['ほぼ直ちに、火災室の温度が上がる', '入る空気と、出る煙が増える'] : ['放水が始まるのと同じころ、最高になった', done || T1 > 25 ? COOL : ''];
    if (key === 'r8') return T1 < 30 ? ['熱い煙が、廊下へ引かれる', '火災室の温度も上がる'] : ['火災室が、フラッシュオーバーを経た', '踊り場の高い所の温度も、上がった'];
    return T1 < 10 ? ['送風機を、玄関に向ける', ''] : T1 < 44 ? ['火災室の温度が、上がっていく', '入る空気と、出る煙が増える'] : ['火災室の入口で放水する直前に、最高', done || T1 > 46 ? COOL : ''];
  }

  function draw() {
    const s = state(), wob = playing ? Math.sin(ph * 1.7) : 0;
    [line1.textContent, line2.textContent] = lines();
    for (const k of ['r7', 'r8']) { const o = k === key && s.on; lid[k].setAttribute('display', o ? 'none' : 'inline'); openT[k].setAttribute('display', o ? 'inline' : 'none'); }
    fan.setAttribute('display', key === 'r9' ? 'inline' : 'none'); blade.setAttribute('transform', `translate(22 ${YG - 28}) rotate(${s.on ? ((ph * 70) % 360).toFixed(0) : 0})`);
    op(aAir, 0.8); aAir.setAttribute('stroke-width', (2 + 1.8 * s.more).toFixed(1));
    flame.setAttribute('d', flameD(BED[0] - 5 * s.heat, BED[1] + 2 * s.heat, BT, BT - 12 - 50 * s.heat * (1 + 0.05 * wob)));
    const hF = 34 + 14 * s.heat; smF.setAttribute('height', hF.toFixed(1)); hot.setAttribute('height', hF.toFixed(1)); op(hot, 0.7 * Math.max(0, s.heat - 0.4) / 0.6);
    smH.setAttribute('height', (22 + 14 * s.draw8).toFixed(1)); hotH.setAttribute('height', (22 + 14 * s.draw8).toFixed(1)); op(hotH, 0.45 * s.draw8);
    op(full, 0.85 * s.fo); full.setAttribute('transform', `translate(0 ${(1.2 * wob).toFixed(1)})`);
    op(wf, smooth(0.6, 0.95, s.heat)); wf.setAttribute('transform', `translate(${X1} 0) scale(${(0.9 + 0.06 * wob).toFixed(3)} 1) translate(${-X1} 0)`);
    // 隊員
    const yAt = x => (x <= XS[0] ? YG : x >= XS[1] ? YS : YG + (YS - YG) * (x - XS[0]) / (XS[1] - XS[0]));
    const x = s.x, y = yAt(x) - (x > 101 && x < 230 ? Math.abs(Math.sin(x / 7)) * 1.5 : 0), a = aim(), tip = [x + 23, y - 36], bx = tip[0] - 13 * Math.cos(a), by = tip[1] - 13 * Math.sin(a);
    body.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(.6)`);
    noz.setAttribute('transform', `translate(${tip[0].toFixed(1)} ${tip[1].toFixed(1)}) rotate(${(a * 180 / Math.PI).toFixed(1)})`);
    for (const [k, v] of Object.entries({ x1: x + 2, y1: y - 40, x2: bx, y2: by })) arm.setAttribute(k, v.toFixed(1));
    let d = `M4,${YG - 4}`; const xb = x - 12;
    if (xb > XS[0]) d += ` L${XS[0] - 4},${YG - 4}`; if (xb > XS[1]) d += ` L${XS[1]},${YS - 5}`;
    hose.setAttribute('d', `${d} L${xb.toFixed(1)},${(yAt(xb) - 4).toFixed(1)} Q${(x + 2).toFixed(1)},${(y - 6).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`);
    // 時間の線
    const T1 = T0();
    for (const o of rows) {
      const me = o.k === key, end = !me || T1 >= PEAK[o.k];
      op(o.g, me ? 1 : 0.6); o.name.setAttribute('font-weight', me ? 700 : 400);
      const b = me ? Math.max(RISE[o.k], Math.min(PEAK[o.k], T1)) : PEAK[o.k];
      o.bar?.setAttribute('width', ((b - RISE[o.k]) * PX).toFixed(1));
      if (o.rise) op(o.rise, !me || T1 >= RISE[o.k] ? 1 : 0);
      op(o.end, end ? 1 : 0); op(o.dot, me && T1 < PEAK[o.k] ? 1 : 0); o.dot.setAttribute('cx', (CX + T1 * PX).toFixed(1));
    }
  }
  const aim = () => { const T1 = T0(), W = key === 'r8' ? 1e6 : PEAK[key]; return T1 < W ? -0.25 : -0.22 + 0.5 * Math.sin((T1 - W) * 0.6 - 1.2); };

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(dur(), t + dt); ph += dt * 6;
    const s = state();
    F.win.emit(dt, 6 + 8 * s.heat, r); if (F[key]) F[key].emit(dt, 20 * s.more, r);
    for (const f of Object.values(F)) f.step(dt, 40 + 30 * s.heat);
    air.emit(dt, 8 + 12 * s.more, r); air.step(dt, 60 + 45 * s.more);
    if (s.water) {
      acw += dt * 60;
      while (acw >= 1) { acw--; const a = aim() + (r() - 0.5) * 0.07; water.add({ x: s.x + 23, y: YS - 36, vx: 210 * Math.cos(a), vy: 210 * Math.sin(a), life: 0.8 }); if (r() < 0.12) steam.add({ x: 292 + r() * 56, y: 62 + r() * 36, vx: 4, vy: -12, life: 0.9 }); }
    }
    water.step(dt, p => { if (p.y < YR + 5) { p.y = YR + 5; p.vy = 0; } if (p.x > X1 - 5 || p.y > YS - 3 || (p.x > BED[0] && p.y > BT - 2)) p.life = 0; });
    steam.step(dt);
    draw();
    if (t >= dur()) { finish(); return false; }
    return true;
  }
  const clearAll = () => { for (const f of Object.values(F)) f.clear(); air.clear(); water.clear(); steam.clear(); };
  function finish() { playing = false; t = dur(); clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acw = 0; r = rng(113); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
