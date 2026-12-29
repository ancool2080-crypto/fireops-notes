// M1-L04 4-3「煙爆発・ガス着火」の動く図(D-067)
// 1つめ: 煙が隣の天井裏へ漏れ、空気と混ざって燃焼範囲に入り、小さな着火源で着火する [S-034 pp.151-153]。開口は変えない [S-034 p.152]。
// 2つめ: 壊れる圧力の目安 [S-034 p.154] と、ホテルの爆発の推定の圧力 [S-034 pp.160-161] を、同じ目盛りに並べる。
// 3つめ: ガスが溜まる前に、隣の空間を換気する [S-034 p.157]。間取り、時間、着火源と開口の位置は決めて描いた。
import { svg, uid, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, smooth, pathFlow } from './lib.js';

export const SHOWS = ['20〜30 mbar', '20〜50 mbar', '20〜70 mbar', '30〜50 mbar', '200〜350 mbar', '50〜250 mbar', '10 cm', '約25 m'];

const CASES = [
  { key: 'void', label: '漏れて、着火する', dur: 11.6,
    result: '煙が隣の天井裏に漏れ、空気とよく混ざって燃焼範囲に入ったところで着火すると、圧力が大きく上がる。開口を変えなくても起きる。スウェーデンのホテルでは、廊下(約25 m)の天井裏に溜まった煙が着火し、窓ガラスが吹き飛び、天井が広い範囲で落ちた。' },
  { key: 'press', label: 'どの圧力で壊れるか', dur: 8,
    result: '室内の扉・軽い間仕切り壁・窓ガラスは 20 mbar から、二重の石膏ボードは 30 mbar から、壊れる範囲に入る。ホテルの爆発は推定 50〜250 mbar で、上のほうは、厚さ 10 cm のれんが壁が壊れる範囲に入る。' },
  { key: 'early', label: '溜まる前に換気する', dur: 9,
    result: '早い段階で隣の空間を換気するか加圧して、ガスが溜まる前に手を打つのが、いちばん容易である。溜まった後は、煙が冷たいと、細かい水滴をかけても蒸発しにくく、ガスを不活性にしにくい。排煙で開口を作るときは、火花を出さないことが最も重要になる。' },
];

// 建物の断面。左が火災室、右が廊下、その上が天井裏
const X0 = 14, XW = 134, X1 = 362, YT = 34, YC = 82, YF = 200;      // 左の壁、間の壁、右の壁、屋根、天井、床
const HOLE = [52, 68], DOOR = 112, WIN = [100, 148], VENT = [316, 342]; // 壁の貫通部、扉の上枠、窓、換気の開口
const SPARK = [292, 60], N = 8, PW = (X1 - XW) / N;                    // 着火源、天井の板
const FALL = [1, 2, 3, 4, 5, 6];                                       // 落ちる板(大部分)
const T_IGN = 6.8;
// 圧力の表 [名前, 下, 上, 添える文字]
const ROWS = [['室内の扉', 20, 30], ['軽い間仕切り壁', 20, 50], ['窓ガラス', 20, 70], ['二重の石膏ボード', 30, 50], ['れんが壁(10 cm)', 200, 350], ['ホテルの爆発(推定)', 50, 250]];
const PX = v => 142 + v * 0.68, RY = i => 24 + i * 28 + (i === 5 ? 8 : 0);

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'void', t = 0, playing = false, ph = 0, r = rng(61);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '見るもの', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 258',
    title: '煙爆発(ガス着火)の流れと、壊れる圧力の目安の模式図',
    desc: '建物の断面。左の火災室の煙が、壁の貫通部から、隣の廊下の天井裏へ漏れる。空気とよく混ざって燃焼範囲に入ったところで、小さな着火源で着火し、圧力が上がって天井と窓が壊れる。扉は閉じたままである。2つめは、壊れる圧力の目安を同じ目盛りに並べた図。3つめは、煙が溜まる前に天井裏を換気する場面。',
  });
  const ids = defs(root), d = root.querySelector('defs'), flameFill = `url(#${ids.flame})`, smokeFill = `url(#${ids.smoke})`;
  const HALO = 'fill: #ffffff; paint-order: stroke; stroke: rgba(0,0,0,.6); stroke-width: 3';
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2));

  // ---- 建物の断面 ----
  const H = svg('g', {}, root);
  const mixId = uid('an-mix'), clipId = uid('an-clip');
  svg('rect', { width: 3.2, height: 7, style: 'fill: var(--an-air)' }, svg('pattern', { id: mixId, patternUnits: 'userSpaceOnUse', width: 7, height: 7, patternTransform: 'rotate(35)' }, d));
  const clipC = svg('circle', { cx: SPARK[0], cy: SPARK[1], r: 0 }, svg('clipPath', { id: clipId }, d));
  svg('rect', { x: X0, y: YT, width: X1 - X0, height: YF - YT, style: 'fill: var(--an-room)' }, H);
  // 火災室
  svg('rect', { x: X0, y: YT, width: XW - X0, height: 72, fill: smokeFill }, H);
  svg('rect', { x: 30, y: YF - 20, width: 54, height: 20, rx: 4, style: 'fill: var(--an-fuel)' }, H);
  const flame = svg('path', { fill: flameFill }, H);
  // 天井裏: 煙、混ざった所(縞)、着火した炎
  const smoke = svg('rect', { x: XW, y: YT, width: 0, height: YC - YT, fill: smokeFill }, H);
  const mix = svg('rect', { x: XW, y: YT, width: X1 - XW, height: YC - YT, fill: `url(#${mixId})` }, H);
  const burn = svg('rect', { x: XW, y: YT, width: X1 - XW, height: YC - YT, fill: flameFill, 'clip-path': `url(#${clipId})` }, H);
  const down = svg('path', { fill: flameFill }, H);
  const SMK = 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .7';
  const leak = pathFlow(svg('g', {}, H), SMK, [[112, 56], [134, 56], [170, 58], [230, 56], [290, 60], [350, 58]], { r: 3.2, spread: 9 });
  const vented = pathFlow(svg('g', {}, H), SMK, [[112, 56], [134, 56], [180, 60], [250, 60], [312, 54], [328, 34], [334, 4]], { r: 3.2, spread: 8 });
  // 壁・屋根・天井・扉・窓
  const roof = svg('path', { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, H);
  svg('path', { d: `M${X0},${YT - 2} V${YF} M${XW},${YT} V${HOLE[0]} M${XW},${HOLE[1]} V${DOOR} M${X1},${YT - 2} V${WIN[0]} M${X1},${WIN[1]} V${YF} M6,${YF} H396`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, H);
  svg('rect', { x: XW - 3, y: DOOR, width: 6, height: YF - DOOR, style: 'fill: var(--an-item)' }, H);
  svg('path', { d: 'M98,60 H172', style: 'stroke: var(--an-item)', 'stroke-width': 5, 'stroke-linecap': 'round' }, H); // 壁を貫く配管
  const panels = Array.from({ length: N }, (_, i) => svg('rect', { x: -PW / 2 + 0.6, y: -2, width: PW - 1.2, height: 4, style: 'fill: var(--an-wall)' }, H));
  const glass = svg('line', { x1: X1, x2: X1, y1: WIN[0], y2: WIN[1], style: 'stroke: var(--an-water)', 'stroke-width': 2.5 }, H);
  const shards = Array.from({ length: 7 }, (_, i) => svg('path', { d: i % 2 ? 'M-4,-3 L4,0 L-2,4 Z' : 'M-3,-4 L4,-1 L0,5 Z', style: 'fill: var(--an-water)' }, H));
  const spark = svg('path', { d: 'M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z', fill: '#ffd43b', stroke: '#d9480f', 'stroke-width': 1.2 }, H);
  T({ x: 62, y: 90, 'text-anchor': 'middle', 'font-weight': 700, style: HALO }, '火災室', H);
  T({ x: 126, y: 50, 'text-anchor': 'end', 'font-weight': 700, style: HALO }, '配管の貫通部', H);
  T({ x: 146, y: 174 }, '扉(閉)', H);
  const hall = T({ x: 262, y: 134, 'text-anchor': 'middle' }, '廊下', H);
  T({ x: 356, y: 94 + 34, 'text-anchor': 'end' }, '窓', H);
  const atticT = T({ x: 200, y: 27, 'text-anchor': 'middle' }, '天井裏', H), ventT = T({ x: 308, y: 20, 'text-anchor': 'end', 'font-weight': 700 }, '換気の開口', H);
  const tag = T({ 'text-anchor': 'middle', 'font-weight': 700, style: HALO }, '', H);

  // ---- 圧力の目盛り ----
  const P = svg('g', {}, root);
  for (let v = 0; v <= 300; v += 100) { svg('line', { x1: PX(v), x2: PX(v), y1: 12, y2: 198, style: 'stroke: var(--an-wall)', 'stroke-width': 1, opacity: 0.6 }, P); T({ x: PX(v), y: 213, 'text-anchor': 'middle' }, v === 300 ? '300 mbar' : String(v), P); }
  svg('line', { x1: 4, x2: 396, y1: RY(5) - 6, y2: RY(5) - 6, style: 'stroke: var(--an-wall)', 'stroke-width': 1, 'stroke-dasharray': '4 4' }, P);
  const rows = ROWS.map(([name, a, b], i) => {
    const y = RY(i), bar = i === 5 ? 'var(--an-crew)' : 'var(--an-heat)';
    const label = T({ x: 4, y: y + 13 }, name, P);
    svg('rect', { x: PX(a), y, width: PX(b) - PX(a), height: 17, rx: 2, fill: 'none', style: `stroke: ${bar}`, 'stroke-width': 1.3 }, P);
    const fill = svg('rect', { x: PX(a), y, width: 0, height: 17, rx: 2, style: `fill: ${bar}` }, P);
    // 目盛りの線と重なっても読めるように、地の色で縁を取る
    T({ ...(i === 4 ? { x: PX(a) - 6, 'text-anchor': 'end' } : { x: PX(b) + 6 }), y: y + 13, style: 'fill: var(--an-label); paint-order: stroke; stroke: var(--surface2); stroke-width: 5' }, `${a}〜${b}`, P);
    return { a, b, label, fill };
  });
  const needle = svg('line', { y1: 10, y2: 200, style: 'stroke: var(--an-edge)', 'stroke-width': 2.4 }, P);

  const line1 = T({ x: 200, y: 233, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 251, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);
  const pressure = () => 350 * smooth(0.4, 6.8, t);

  function lines() {
    const pick = L => L.find(([u]) => t < u).slice(1);
    if (key === 'void') return pick([[0.01, '左の部屋が燃えている', '扉は閉じたまま'], [3.4, '煙が、隣の天井裏へ漏れる', '扉は閉じたまま'], [T_IGN - 0.7, '空気とよく混ざり、燃焼範囲に入る', '温度が低くても、危険は変わらない'],
      [T_IGN + 0.2, 'とても小さな着火源で、着火する', '開口は変えていない'], [T_IGN + 1.6, '圧力が逃げず、強い爆燃になる', ''], [99, '開口を変えなくても起きる', '窓が吹き飛び、天井が広い範囲で落ちた例がある']]);
    if (key === 'press') {
      const p = pressure();
      if (t <= 0) return ['壊れる圧力の目安', '再生すると、圧力が上がっていく'];
      if (p < 20) return ['圧力が上がっていく', ''];
      if (p < 30) return ['扉・間仕切り・窓が、壊れる範囲に入る', ''];
      if (p < 200) return ['石膏ボードも、壊れる範囲に入る', ''];
      return ['れんが壁も、壊れる範囲に入る', 'ホテルの爆発の推定は、この範囲に届く'];
    }
    return pick([[0.01, '左の部屋が燃えている', '扉は閉じたまま'], [1.6, '煙が、隣の天井裏へ漏れはじめる', 'まだ、少ししか溜まっていない'], [4.6, '早い段階で、隣の空間を換気する', '開口を作るときは、火花を出さない'], [99, 'ガスが溜まる前に、手を打つ', 'この対応が、いちばん容易']]);
  }

  function draw() {
    const press = key === 'press', early = key === 'early', wob = playing ? Math.sin(ph * 1.7) : 0;
    H.setAttribute('display', press ? 'none' : 'inline'); P.setAttribute('display', press ? 'inline' : 'none');
    [line1.textContent, line2.textContent] = lines();
    if (press) {
      const p = pressure();
      needle.setAttribute('x1', PX(p).toFixed(1)); needle.setAttribute('x2', PX(p).toFixed(1));
      for (const q of rows) { q.fill.setAttribute('width', Math.max(0, PX(Math.min(p, q.b)) - PX(q.a)).toFixed(1)); q.label.setAttribute('font-weight', p >= q.a ? 700 : 400); }
      return;
    }
    flame.setAttribute('d', flameD(30, 84, YF - 20, 112 + 3 * wob));
    const open = early ? smooth(1.6, 2.3, t) : 0, m = (VENT[0] + VENT[1]) / 2, w = (VENT[1] - VENT[0]) / 2 * open;
    roof.setAttribute('d', open > 0.02 ? `M${X0},${YT} H${(m - w).toFixed(1)} M${(m + w).toFixed(1)},${YT} H${X1}` : `M${X0},${YT} H${X1}`);
    op(ventT, open); atticT.setAttribute('x', early ? 180 : 248);
    // 煙が溜まる量と、混ざった所
    const boom = key === 'void' ? smooth(T_IGN, T_IGN + 0.7, t) : 0, after = key === 'void' ? smooth(T_IGN + 1.3, T_IGN + 2.6, t) : 0;
    const front = smooth(0.1, early ? 1.6 : 2.6, t);
    smoke.setAttribute('width', ((X1 - XW) * front).toFixed(1));
    op(smoke, early ? 0.28 * smooth(0, 1.6, t) * (1 - 0.6 * smooth(2.4, 5, t)) : 0.75 * smooth(0, 4, t) * (1 - 0.6 * after));
    op(mix, early ? 0 : 0.85 * smooth(3.2, 5.6, t) * (1 - boom));
    clipC.setAttribute('r', (260 * boom).toFixed(1));
    op(burn, boom > 0 ? 1 - after : 0);
    // 落ちた天井の穴から下へ出る炎
    const blast = smooth(T_IGN + 0.6, T_IGN + 1.2, t), fd = key === 'void' ? blast * (1 - after) : 0, xa = XW + PW + 4, xb = X1 - PW - 4;
    down.setAttribute('d', fd > 0.02 ? `M${xa},${YC} C${xa + 10},${YC + 40 * blast} ${xa + 40},${YC + (62 + 6 * wob) * blast} ${(xa + xb) / 2},${YC + (54 - 5 * wob) * blast} C${xb - 40},${YC + (66 + 5 * wob) * blast} ${xb - 10},${YC + 36 * blast} ${xb},${YC} Z` : ''); op(down, 0.9 * fd);
    op(hall, 1 - (key === 'void' ? smooth(T_IGN + 0.3, T_IGN + 0.6, t) : 0));
    // 天井の板と窓
    panels.forEach((e, i) => {
      const k = key === 'void' && FALL.includes(i) ? smooth(T_IGN + 0.55 + 0.05 * (i % 3), T_IGN + 1.7 + 0.12 * (i % 3), t) : 0;
      e.setAttribute('transform', `translate(${(XW + PW * (i + 0.5)).toFixed(1)} ${(YC + (YF - 6 - YC - 3 * (i % 2)) * k * k).toFixed(1)}) rotate(${((i % 2 ? 1 : -1) * (150 + 14 * i) * k).toFixed(0)})`);
    });
    const sh = key === 'void' ? smooth(T_IGN + 0.6, T_IGN + 1.5, t) : 0;
    op(glass, sh > 0 ? 0 : 1);
    shards.forEach((e, i) => { e.setAttribute('transform', `translate(${(X1 + 2 + (12 + 3.2 * i) * sh).toFixed(1)} ${(WIN[0] + 4 + i * 6.6 + (YF - 6 - WIN[0] - i * 6.6) * smooth(T_IGN + 0.9, T_IGN + 2.2, t)).toFixed(1)}) rotate(${(200 * sh + 40 * i).toFixed(0)})`); op(e, sh > 0 ? 1 : 0); });
    // 着火源と、図の中の札
    const sp = key === 'void' ? smooth(T_IGN - 0.7, T_IGN - 0.4, t) * (1 - smooth(T_IGN + 0.1, T_IGN + 0.4, t)) : 0;
    spark.setAttribute('transform', `translate(${SPARK[0]} ${SPARK[1]}) scale(${(1 + 0.15 * Math.sin(ph * 3)).toFixed(2)})`); op(spark, sp);
    const mixed = key === 'void' && t > 4.4 && t < T_IGN - 0.7;
    tag.textContent = sp > 0.3 ? '着火源' : mixed ? '燃える濃さに混ざった所' : '';
    tag.setAttribute('x', sp > 0.3 ? SPARK[0] - 40 : 248); tag.setAttribute('y', 63);
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    if (key === 'void') { if (t < T_IGN - 0.4) leak.emit(dt, 11, r); if (t > T_IGN) leak.clear(); leak.step(dt, 62); }
    if (key === 'early') { (t < 1.4 ? leak : vented).emit(dt, 9, r); leak.step(dt, 62); vented.step(dt, 74); }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { leak.clear(); vented.clear(); };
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
