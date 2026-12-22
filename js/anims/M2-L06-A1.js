// M2-L06 4-1「玄関を開けた瞬間から」の動く図(D-066)
// 玄関を開けると流路ができて火が大きくなる。流路の入口に近い所の条件はよくなる [S-009 pp.1, 395]。
// 放水を始めるまで扉を必要な分だけに保つと、火に向かう空気を抑えられる [S-008 pp.130-131]。
// 3つめの場面の時間は実験7・8・9の値 [S-009 p.308]。1つめと2つめの時間は決めて描いたもので、値は出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['26秒', '41秒', '45秒', '42秒', '60秒', '65秒', '80秒', '76秒', '137秒', '42〜65秒'];

const CASES = [
  { key: 'ready', label: '準備をしてから開ける', dur: 9.4,
    result: '玄関を開けた時点で換気が始まり、火へ空気が向かう。ホースの準備をしてから開け、放水を始めるまで扉を必要な分だけに保ち、開けてから水が届くまでを短くする。' },
  { key: 'early', label: '準備の前に開ける', dur: 12.4,
    result: '準備の前に開けると、ホースを準備している間も、火へ空気が向かい続ける。開けてから水が届くまでが長くなる。' },
  { key: 'exp', label: '実験の時間', dur: 10.4,
    result: '2階の寝室の火の実験では、玄関を開けてから火災室に水が入るまで42〜65秒だった。火災室に入ったのは、その後である。3回とも、放水の前に追加の換気をしていた。' },
];

const X0 = 58, XS = [130, 216], XF = 262, X1 = 358, YR = 24, YS = 108, YG = 190; // 玄関の壁、階段の左右、火災室の壁、奥の壁、2階の天井・床、1階の床
const DOOR = YG - 62, WIN = [42, 78], BED = [312, 348], BT = YS - 14;             // 玄関の上端、火災室の窓、燃えている物
const OPEN = 1.6, WALK = 3.2, ARRIVE = { ready: 5.0, early: 9.4 };                // 玄関を開ける時刻、進む時間、水が届く時刻
const BX = 60, PXS = 28;                                                          // 下の棒の左端と、1秒あたりの長さ
const EXP = [['実験7', 26, 42, 80], ['実験8', 41, 60, 76], ['実験9', 45, 65, 137]], CX = 62, PX = 2.3, RATE = 15.4; // 実験の表と、時間の線

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'ready', t = 0, playing = false, ph = 0, acw = 0, r = rng(101);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '場合', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 312',
    title: '玄関を開けてから、水が火災室に届くまでの模式図',
    desc: '2階建ての家の断面。左に玄関、中央に階段、右の2階に窓の開いた火災室がある。玄関を開けると、空気が階段を上がって火災室へ流れ、火が大きくなる。隊員が階段を上がり、火災室に水を入れると火が小さくなる。下の棒は、玄関を開けてから水が届くまでの長さで、準備の前に開けると長くなる。3つめは、3回の実験で、最初の放水、火災室に水が入る、火災室に入る、までの時間を並べた線。',
  });
  const ids = defs(root), airMk = arrowMarker(root, 'fill: var(--an-air)', 3.6);
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2));

  // ---- 家の断面 ----
  const H = svg('g', {}, root);
  svg('rect', { x: X0, y: YR, width: X1 - X0, height: YG - YR, style: 'fill: var(--an-room)' }, H);
  const smF = svg('rect', { x: XF, y: YR, width: X1 - XF, height: 40, fill: `url(#${ids.smoke})` }, H), smH = svg('rect', { x: XS[0], y: YR, width: XF - XS[0], height: 26, fill: `url(#${ids.smoke})` }, H);
  const hot = svg('rect', { x: XF, y: YR, width: X1 - XF, height: 40, style: 'fill: var(--an-heat)' }, H);
  let sd = `M${XS[0]},${YG}`;
  for (let i = 0; i < 7; i++) sd += ` v${(YS - YG) / 7} h${(XS[1] - XS[0]) / 7}`;
  svg('path', { d: sd, fill: 'none', style: 'stroke: var(--an-item)', 'stroke-width': 3 }, H);
  svg('rect', { x: BED[0], y: BT, width: BED[1] - BED[0], height: YS - BT, rx: 3, style: 'fill: var(--an-fuel)' }, H);
  const wf = svg('path', { d: `M${X1 - 3},${WIN[1] - 4} C376,${WIN[1] - 10} 390,58 380,24 C374,38 366,44 ${X1 - 3},${WIN[0] + 2} Z`, fill: `url(#${ids.flame})` }, H);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, H);
  const flowG = svg('g', {}, H);
  const hotF = pathFlow(flowG, 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .7', [[330, 52], [350, 52], [372, 42], [396, 18]], { r: 3.2, spread: 7 });
  const air = pathFlow(flowG, 'fill: var(--an-air)', [[4, 178], [58, 176], [118, 172], [170, 136], [214, 96], [262, 94], [306, 94]], { r: 2.6, spread: 8 });
  const aAir = svg('path', { d: air.d, fill: 'none', style: 'stroke: var(--an-air)', 'marker-end': `url(#${airMk})` }, flowG);
  const steam = particlePool(svg('g', {}, H), 'fill: var(--an-steam); stroke: var(--an-steam-edge)', 4), water = particlePool(svg('g', {}, H), 'fill: var(--an-water)', 1.9);
  svg('path', { d: `M${X0},${DOOR} V${YR} H${X1} V${WIN[0]} M${X1},${WIN[1]} V${YG} M4,${YG} H396 M${X0},${YS} H${XS[0]} V${YR} M${XS[1]},${YS} H${X1} M${XS[1] + 2},${YS} V${YG} M${XF},${YR} V${YR + 26}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, H);
  const leaf = svg('path', { style: 'fill: var(--an-fuel); stroke: var(--an-fuel)', 'stroke-width': 4, 'stroke-linejoin': 'round' }, H);
  T({ x: 94, y: 71, 'text-anchor': 'middle' }, '別の部屋', H); T({ x: 268, y: YR + 17, 'font-weight': 700, style: 'fill: #ffffff; paint-order: stroke; stroke: rgba(0,0,0,.6); stroke-width: 3' }, '火災室', H); T({ x: 288, y: 154, 'text-anchor': 'middle' }, '1階の部屋', H);
  T({ x: X0, y: YG + 17, 'text-anchor': 'middle' }, '玄関', H); T({ x: 173, y: YG + 17, 'text-anchor': 'middle' }, '階段', H);
  // 隊員(立った形を小さくしたもの)とホース
  const hose = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, H), body = svg('g', { style: 'fill: var(--an-crew)' }, H);
  svg('circle', { cx: 0, cy: -85, r: 9 }, body);
  svg('path', { d: 'M-10,-74 L9,-74 L11,-38 L-10,-38 Z M-10,-40 L11,-40 L16,0 L6,0 L1,-26 L-5,0 L-15,0 Z' }, body);
  const arm = svg('line', { style: 'stroke: var(--an-crew)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, H), noz = svg('path', { d: 'M-13,-2.4 L0,-3.8 V3.8 L-13,2.4 Z', style: 'fill: var(--an-hose)' }, H);
  // 玄関を開けてから水が届くまでの棒
  T({ x: 14, y: 228, 'font-weight': 700 }, '玄関を開けてから、水が届くまで', H);
  const bar = svg('rect', { x: BX, y: 235, height: 12, style: 'fill: var(--an-air)' }, H), barT = T({ y: 246, 'font-weight': 700 }, '水が届く', H);
  const ghost = svg('g', {}, H), GW = (ARRIVE.ready - OPEN) * PXS;
  svg('rect', { x: BX, y: 253, width: GW, height: 10, fill: 'none', style: 'stroke: var(--an-air)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, ghost);
  T({ x: BX + GW + 7, y: 263 }, '準備をしてから開けた場合', ghost);

  // ---- 実験の時間 ----
  const G = svg('g', {}, root);
  const shape = (i, x, y, parent) => svg('path', { d: [`M${x - 5},${y} a5,5 0 1,0 10,0 a5,5 0 1,0 -10,0`, `M${x},${y - 7} l6,7 l-6,7 l-6,-7 Z`, `M${x},${y - 7} l7,12 h-14 Z`][i], style: 'fill: var(--an-label); stroke: var(--an-room)', 'stroke-width': 1.5 }, parent);
  [[20, '最初の放水'], [122, '火災室に水が入る'], [268, '火災室に入る']].forEach(([x, s], i) => { shape(i, x, 14, G); T({ x: x + 11, y: 19 }, s, G); });
  const rows = EXP.map(([name, ...v], i) => {
    const y = 72 + i * 58;
    T({ x: 8, y: y + 5, 'font-weight': 700 }, name, G);
    svg('line', { x1: CX, x2: CX + 142 * PX, y1: y, y2: y, style: 'stroke: var(--an-wall)', 'stroke-width': 1.5 }, G);
    const seg = ['fill: var(--an-air)', 'fill: var(--an-water); fill-opacity: .4', 'fill: var(--an-water)'].map(style => svg('rect', { y: y - 6, height: 12, style }, G));
    const mk = v.map((s, j) => { const g = svg('g', {}, G); shape(j, CX + s * PX, y, g); T({ x: CX + s * PX, y: y - 14, 'text-anchor': 'middle', 'font-weight': j === 1 ? 700 : 400 }, `${s}秒`, g); return g; });
    return { v, seg, mk };
  });
  svg('line', { x1: CX, x2: CX, y1: 46, y2: 208, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 }, G);
  T({ x: CX, y: 225, 'text-anchor': 'middle' }, '玄関を開けた時', G);
  const now = svg('line', { y1: 46, y2: 208, style: 'stroke: var(--an-edge)', 'stroke-width': 2 }, G);

  const line1 = T({ x: 200, y: 287, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 306, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  /** 時刻ごとの状態。open は玄関の開き具合、fire は火の大きさ、x は隊員の位置、water は放水中か */
  function state() {
    const s = (a, b) => smooth(a, b, t), A = ARRIVE[key], ready = key === 'ready', end = cur().dur - 0.9;
    const grow = 0.42 + 0.58 * s(OPEN + 0.5, OPEN + 4.6), drop = 1 - 0.97 * s(A + 0.1, A + 2.3);
    return {
      open: s(OPEN - 0.3, OPEN + 0.2) * (ready ? 1 - 0.55 * s(OPEN + 1.1, OPEN + 1.6) + 0.55 * s(A - 0.1, A + 0.4) : 1),
      flow: s(OPEN, OPEN + 0.6), fire: grow * drop, x: 28 + 204 * Math.max(0, Math.min(1, (t - (A - WALK)) / WALK)),
      charged: ready ? s(0.2, 0.9) : s(A - WALK - 1.2, A - WALK - 0.4), water: t > A && t < end,
    };
  }
  function lines() {
    const A = ARRIVE[key], pick = arr => arr.find(([until]) => t < until).slice(1);
    if (key === 'exp') return pick([[0.01, '玄関を開けてからの時間', '2階の寝室の火の、3回の実験'], [cur().dur - 0.9, '玄関を開けてからの時間', '2階の寝室の火の、3回の実験'], [Infinity, '火災室に水が入るまで、42〜65秒', '3回とも、放水の前に追加の換気をした']]);
    if (key === 'ready') return pick([[0.01, '2階の火災室が燃えている', '火災室の窓は、はじめから開いている'], [OPEN - 0.2, 'ホースに水を入れ、玄関で準備する', ''], [OPEN + 1.1, '玄関を開ける。換気が始まる', '空気が火へ向かい、火は大きくなる'], [A, '扉は必要な分だけに保ち、進む', '火へ向かう空気を抑える'],
      [cur().dur - 1.4, '火災室に水が入る', ''], [Infinity, '開けてから水が届くまでを、短くする', '流路の入口に近い所は、早くよくなる']]);
    return pick([[0.01, '2階の火災室が燃えている', '火災室の窓は、はじめから開いている'], [OPEN - 0.2, 'ホースの準備は、まだできていない', ''], [OPEN + 1.7, '玄関を開ける。換気が始まる', '空気が火へ向かい、火は大きくなる'], [A - WALK, 'ホースを準備している', 'その間も、空気が火へ向かう'], [A, '準備ができて、進む', ''],
      [cur().dur - 1.4, '火災室に水が入る', ''], [Infinity, '開けてから水が届くまでが、長くなる', '']]);
  }

  function draw() {
    const exp = key === 'exp';
    H.setAttribute('display', exp ? 'none' : 'inline'); G.setAttribute('display', exp ? 'inline' : 'none');
    [line1.textContent, line2.textContent] = lines();
    if (exp) {
      const T0 = t * RATE;
      for (const { v, seg, mk } of rows) {
        [0, ...v].slice(0, 3).forEach((a, j) => { const b = Math.max(a, Math.min(v[j], T0)); seg[j].setAttribute('x', (CX + a * PX).toFixed(1)); seg[j].setAttribute('width', ((b - a) * PX).toFixed(1)); });
        mk.forEach((g, j) => op(g, T0 >= v[j] ? 1 : 0));
      }
      const x = CX + Math.min(142, T0) * PX; now.setAttribute('x1', x); now.setAttribute('x2', x); op(now, T0 > 0 && T0 < 142 ? 1 : 0);
      return;
    }
    const s = state(), wob = playing ? Math.sin(ph * 1.7) : 0;
    const w = 24 * s.open; // 開いた扉は、奥へ開いた板として描く
    leaf.setAttribute('d', `M${X0},${DOOR} L${(X0 + w).toFixed(1)},${(DOOR + 5 * s.open).toFixed(1)} V${(YG - 2 - 4 * s.open).toFixed(1)} L${X0},${YG - 2} Z`);
    op(aAir, 0.8 * s.flow); aAir.setAttribute('stroke-width', (1.4 + 2.4 * s.open).toFixed(1));
    const top = BT - 14 - 50 * s.fire * (1 + 0.05 * wob);
    flame.setAttribute('d', flameD(BED[0] - 4 * s.fire, BED[1] + 2 * s.fire, BT, top)); flame.setAttribute('display', s.fire > 0.05 ? 'inline' : 'none');
    op(hot, 0.05 + 0.5 * s.fire); op(wf, smooth(0.6, 0.95, s.fire)); wf.setAttribute('transform', `translate(${X1} 0) scale(${(0.9 + 0.06 * wob).toFixed(3)} 1) translate(${-X1} 0)`);
    const hF = 32 + 16 * s.fire; smF.setAttribute('height', hF.toFixed(1)); hot.setAttribute('height', hF.toFixed(1)); smH.setAttribute('height', (16 + 14 * s.fire).toFixed(1));
    // 隊員: 1階 → 階段 → 2階
    const yAt = x => (x <= XS[0] ? YG : x >= XS[1] ? YS : YG + (YS - YG) * (x - XS[0]) / (XS[1] - XS[0]));
    const x = s.x, y = yAt(x) - (x > 30 && x < 230 ? Math.abs(Math.sin(x / 7)) * 1.5 : 0), a = aim(), tip = [x + 23, y - 36], bx = tip[0] - 13 * Math.cos(a), by = tip[1] - 13 * Math.sin(a);
    body.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(.6)`);
    noz.setAttribute('transform', `translate(${tip[0].toFixed(1)} ${tip[1].toFixed(1)}) rotate(${(a * 180 / Math.PI).toFixed(1)})`);
    for (const [k, v] of Object.entries({ x1: x + 2, y1: y - 40, x2: bx, y2: by })) arm.setAttribute(k, v.toFixed(1));
    let d = `M4,${YG - 4}`; const xb = x - 12;
    if (xb > XS[0]) d += ` L${XS[0] - 4},${YG - 4}`; if (xb > XS[1]) d += ` L${XS[1]},${YS - 5}`;
    d += ` L${xb.toFixed(1)},${(yAt(xb) - 4).toFixed(1)} Q${(x + 2).toFixed(1)},${(y - 6).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
    hose.setAttribute('d', d); hose.setAttribute('stroke-width', (1.6 + 2.4 * s.charged).toFixed(1));
    // 下の棒
    const L = Math.max(0, Math.min(t, ARRIVE[key]) - OPEN) * PXS, done = t >= ARRIVE[key];
    bar.setAttribute('width', L.toFixed(1)); barT.setAttribute('x', (BX + L + 7).toFixed(1)); op(barT, done ? 1 : 0);
    op(ghost, key === 'early' && t > 0 ? 1 : 0);
  }
  const aim = () => { const A = ARRIVE[key]; return t < A ? -0.25 : -0.22 + 0.5 * Math.sin((t - A) * 3.1 - 1.2); };

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    if (key !== 'exp') {
      const s = state();
      hotF.emit(dt, 4 + 12 * s.fire, r); hotF.step(dt, 34 + 30 * s.fire);
      air.emit(dt, s.flow * (4 + 12 * s.open), r); air.step(dt, 60 + 40 * s.open);
      if (s.water) {
        acw += dt * 60;
        while (acw >= 1) { acw--; const a = aim() + (r() - 0.5) * 0.07, x = s.x + 23, y = YS - 36; water.add({ x, y, vx: 210 * Math.cos(a), vy: 210 * Math.sin(a), life: 0.8 }); if (r() < 0.12) steam.add({ x: 292 + r() * 56, y: 52 + r() * 36, vx: 4, vy: -12, life: 0.9 }); }
      }
      water.step(dt, p => { if (p.y < YR + 5) { p.y = YR + 5; p.vy = 0; } if (p.x > X1 - 5 || p.y > YS - 3 || (p.x > BED[0] && p.y > BT - 2)) p.life = 0; });
      steam.step(dt);
    }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { hotF.clear(); air.clear(); water.clear(); steam.clear(); };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acw = 0; r = rng(101); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
