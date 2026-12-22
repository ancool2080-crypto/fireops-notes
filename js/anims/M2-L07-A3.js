// M2-L07 4-3「貫通(槍型)ノズルと小屋裏の火」の動く図(D-066)
// 天井の下から: 中性帯より下の制御された開口は、すぐには火を大きくしない [S-667 p.4]。展開角度60°〜90°で四方に振る [S-201 p.59]。
// 屋根を先に: 換気した小屋裏の火は、間接の方法で抑えにくかった [S-667 p.4]。軒裏から: 野地板を濡らすと、乾くまで炎の広がりが止まる [S-667 p.4]。
// 壁の中空部: ストレートで仰角を大きくとるほど上へ届く [S-201 pp.58-59]。火の大きさ、空気の入り方、時間は決めて描いた。
import { svg, uid, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, particlePool, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['60°〜90°'];

const CASES = [
  { key: 'low', label: '天井の下から', dur: 10,
    result: '小屋裏の火は、多くの場合に換気支配になる。天井の下からの小さな開口は、すぐには火を大きくせず、水の入口になる。展開角度を60°〜90°にして四方に振り、広く放水する。' },
  { key: 'roof', label: '屋根を先に開ける', dur: 10.4,
    result: '換気した小屋裏の火は、換気しない小屋裏より、間接の方法で抑えにくかった。屋根を開ける垂直換気は、小屋裏に水が入るまで時機を合わせるか、控える。' },
  { key: 'eave', label: '屋根から火が出たら', dur: 9,
    result: '屋根から火が出ている火には、軒裏を外して軒に沿って水を入れるのが最も効果的だった。野地板を濡らすと、乾くまで小屋裏の主な炎の広がりが止まる。' },
  { key: 'wall', label: '壁の中空部へ', dur: 9,
    result: '壁の中空部を上へ燃えているときは、ストレートで仰角を大きくとるほど、水が上へ届く。' },
];

const APEX = [214, 16], EAVE = [66, 90], EAVE_R = 362, HL = 92, HR = 336, YC = 94, YG = 192;   // 棟、軒先、左右の壁、天井、床(地面)
const roofY = x => (x <= APEX[0] ? EAVE[1] - (EAVE[1] - APEX[1]) * (x - EAVE[0]) / (APEX[0] - EAVE[0]) : APEX[1] + (EAVE[1] - APEX[1]) * (x - APEX[0]) / (EAVE_R - APEX[0]));
const HOLE = [189, 217], TIP = [203, 101], HALF = 37;                                          // 天井の開口、筒先、噴霧の半分の角度
const RH = { roof: [238, 264], eave: [168, 194] };                                             // 屋根の開口(開けた所、燃え抜けた所)
const WI = 238, WO = 284, WT = 18, WH = [118, 158], WTIP = [246, 138], WF = [30, 114];         // 壁の内側・外側の面、上端、壁の開口、筒先、壁の中の炎の上下

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'low', t = 0, playing = false, ph = 0, acw = 0, acs = 0, r = rng(127);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '水の入れ方', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 244',
    title: '小屋裏の火に水を入れる4つの場面の模式図',
    desc: '平家建ての家の断面。三角の小屋裏が燃えている。1つめは、室内の隊員がとび口で天井を小さく開け、筒先を開口に向けて広い噴霧を振ると、火が小さくなる。2つめは、先に屋根を開けると空気が入り、火が大きくなって、あとから水を入れても抑えにくい。3つめは、屋根から火が出ている場合で、外の隊員が軒裏から水を入れ、野地板を濡らす。4つめは、壁の中を上へ燃える火に、棒状の水を上向きに入れる。',
  });
  const ids = defs(root), airMk = arrowMarker(root, 'fill: var(--an-air)', 3.6), flameFill = `url(#${ids.flame})`, smokeFill = `url(#${ids.smoke})`;
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2)), show = (el, on) => el.setAttribute('display', on ? 'inline' : 'none');
  const SMK = 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .7';

  // ---- 家の断面 ----
  const H = svg('g', {}, root);
  const attic = `M${EAVE[0] + 3},${YC} L${APEX} L${EAVE_R - 3},${YC} Z`; // 軒の中は小屋裏とつながる
  svg('path', { d: attic, style: 'fill: var(--an-room)' }, H); svg('rect', { x: HL, y: YC, width: HR - HL, height: YG - YC, style: 'fill: var(--an-room)' }, H);
  svg('path', { d: attic, fill: smokeFill, opacity: 0.7 }, H);
  const clipId = uid('an-clip');
  svg('path', { d: attic }, svg('clipPath', { id: clipId }, root.querySelector('defs')));
  const inA = svg('g', { 'clip-path': `url(#${clipId})` }, H);
  const fire = svg('path', { fill: flameFill }, inA), cone = svg('path', { style: 'fill: var(--an-water)', opacity: 0 }, inA);
  const plume = svg('path', { fill: flameFill }, H);
  const flowG = svg('g', {}, H);
  const out = Object.fromEntries([['roof', [[258, 62], [252, 40], [252, 22], [262, 2]]], ['eave', [[190, 58], [182, 40], [180, 20], [188, 2]]]].map(([k, p]) => [k, pathFlow(flowG, SMK, p, { r: 3.4, spread: 8 })]));
  const air = pathFlow(flowG, 'fill: var(--an-air)', [[52, 104], [80, 92], [112, 84], [160, 82], [206, 78]], { r: 2.6, spread: 3 });
  const aAir = svg('path', { d: air.d, fill: 'none', style: 'stroke: var(--an-air)', 'stroke-width': 3, 'marker-end': `url(#${airMk})` }, flowG);
  const steam = particlePool(svg('g', {}, H), 'fill: var(--an-steam); stroke: var(--an-steam-edge)', 4.5), water = particlePool(svg('g', {}, H), 'fill: var(--an-water)', 1.9);
  const wet = svg('path', { fill: 'none', style: 'stroke: var(--an-water)', 'stroke-width': 4 }, H);
  const roof = svg('path', { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 5, 'stroke-linejoin': 'round' }, H);
  const ceil = svg('path', { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3.5 }, H), soffit = svg('path', { d: `M${EAVE[0] + 2},${YC - 1} H${HL}`, style: 'stroke: var(--an-wall)', 'stroke-width': 3.5 }, H);
  svg('path', { d: `M${HL},${YC} V130 M${HR},${YC} V${YG} M${EAVE_R - 2},${YC - 1} H${HR} M4,${YG} H396`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, H);
  T({ x: 398, y: 52, 'text-anchor': 'end' }, '小屋裏', H); T({ x: 290, y: 150, 'text-anchor': 'middle' }, '室内', H);
  const np = svg('g', {}, H);
  svg('line', { x1: 48, x2: 316, y1: 67, y2: 67, style: 'stroke: var(--an-label)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, np); T({ x: 2, y: 72 }, '中性帯', np);
  const tag = T({ 'font-weight': 700 }, '', H);

  // 隊員(足元の中央が原点)
  const CS = 0.76;
  const mkBody = parent => {
    const g = svg('g', { style: 'fill: var(--an-crew)' }, parent);
    svg('circle', { cx: 0, cy: -85, r: 9 }, g);
    svg('path', { d: 'M-10,-74 L9,-74 L11,-38 L-10,-38 Z M-10,-40 L11,-40 L16,0 L6,0 L1,-26 L-5,0 L-15,0 Z' }, g);
    return g;
  };
  const mkArm = parent => svg('line', { style: 'stroke: var(--an-crew)', 'stroke-width': 5.5, 'stroke-linecap': 'round' }, parent), setL = (e, x1, y1, x2, y2) => { for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) e.setAttribute(k, v.toFixed(1)); };
  // とび口を持つ隊員(左向き)
  const hook = svg('g', {}, H), pole = svg('g', {}, hook), hookB = mkBody(hook), hookA = mkArm(hook);
  svg('path', { d: 'M0,0 V-86 M0,-86 l-7,3', fill: 'none', style: 'stroke: var(--an-fuel)', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, pole);
  hookB.setAttribute('transform', `translate(252 ${YG}) scale(${-CS} ${CS})`);
  // 筒先を持つ隊員
  const mkNoz = parent => {
    const g = svg('g', {}, parent), hose = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g), body = mkBody(g), arm = mkArm(g), noz = svg('path', { d: 'M-17,-3 L0,-4.8 V4.8 L-17,3 Z', style: 'fill: var(--an-hose)' }, g);
    return { g, set(x, tip, a, back) {
      const bx = tip[0] - 17 * Math.cos(a), by = tip[1] - 17 * Math.sin(a);
      body.setAttribute('transform', `translate(${x.toFixed(1)} ${YG}) scale(${CS})`); noz.setAttribute('transform', `translate(${tip[0].toFixed(1)} ${tip[1].toFixed(1)}) rotate(${(a * 180 / Math.PI).toFixed(1)})`);
      setL(arm, x + 3, YG - 51, bx, by);
      hose.setAttribute('d', `M${back},${YG - 4} C${x},${YG - 4} ${(bx - 30 * Math.cos(a)).toFixed(1)},${Math.min(YG - 10, by - 30 * Math.sin(a) + 12).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`);
    } };
  };
  const nozH = mkNoz(H);

  // ---- 壁の中空部 ----
  const W = svg('g', {}, root);
  svg('rect', { x: 20, y: WT, width: WO - 20, height: YG - WT, style: 'fill: var(--an-room)' }, W);
  svg('rect', { x: WI, y: WT, width: WO - WI, height: YG - WT, fill: smokeFill, opacity: 0.35 }, W);
  const wFire = svg('path', { fill: flameFill }, W), waterW = particlePool(svg('g', {}, W), 'fill: var(--an-water)', 2.1), steamW = particlePool(svg('g', {}, W), 'fill: var(--an-steam); stroke: var(--an-steam-edge)', 4.5);
  svg('path', { d: `M${WI},${WT} V${WH[0]} M${WI},${WH[1]} V${YG} M${WO},${WT} V${YG} M12,${YG} H396`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, W);
  T({ x: 316, y: 72 }, '壁の中空部', W); svg('line', { x1: 312, x2: 264, y1: 67, y2: 67, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 }, W); T({ x: 60, y: 60 }, '室内', W); T({ x: 316, y: 150 }, '外', W);
  const nozW = mkNoz(W);

  const line1 = T({ x: 200, y: 217, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 236, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  /** 場面ごとの状態。f は火の大きさ、hole は天井の開口、vent は屋根の開口、spray は放水中か */
  function state() {
    const s = (a, b) => smooth(a, b, t), end = cur().dur - 1.6;
    if (key === 'low') return { f: 0.62 * (1 - 0.96 * s(3.4, 7.8)), hole: s(1, 2.4), vent: 0, spray: t > 3 && t < end, crew: s(2.4, 3) };
    if (key === 'roof') return { f: 0.62 + 0.38 * s(2, 4.4) - 0.4 * s(5.6, 8.6), hole: s(4.2, 4.9), vent: s(0.9, 1.7), spray: t > 5.3 && t < end, crew: s(4.7, 5.3) };
    if (key === 'eave') return { f: 0.8, hole: 0, vent: 1, soffit: s(0.9, 1.6), spray: t > 2 && t < end, front: s(2.2, 6.6) };
    return { el: 14 + 46 * s(4.1, 4.9), spray: t > 1 && t < end, reach: t < 1 ? 0 : 0.2 * s(1.1, 2) + 0.8 * s(4.5, 7) };
  }
  function lines() {
    const S = {
      low: [[0.01, '小屋裏が燃えている', '屋根は閉じている'], [2.8, '天井の下から、小さく開ける', 'すぐには、火を大きくしない'], [8.2, '展開角度60°〜90°で、四方に振る', '小屋裏へ、広く放水する'], [99, '小屋裏に、水が広く入った', '屋根は、水が入るまで開けない']],
      roof: [[0.01, '小屋裏が燃えている', '屋根は閉じている'], [2, '水より先に、屋根を開ける', ''], [4.2, '換気支配の火に、空気が入る', ''], [8.6, '天井の下から、水を入れる', ''], [99, '換気した火は、抑えにくかった', '屋根は、水が入るまで開けない']],
      eave: [[0.01, '屋根から、火が出ている', ''], [2, '外から、軒裏を外す', ''], [7, '軒裏から入れた水が、野地板を濡らす', ''], [99, '乾くまで、炎の広がりが止まる', '屋根から出た火に、最も効果的だった']],
      wall: [[1, '壁の中空部を、上へ燃えている', ''], [4.1, 'ストレート。仰角が小さいと', '届く高さは低い'], [7.2, '仰角を大きくとる', ''], [99, '仰角を大きくとるほど、上へ届く', '']],
    };
    return S[key].find(([u]) => t < u).slice(1);
  }
  /** 屋根の下の面をはう炎 */
  function band(xa, xb, h) {
    if (xb - xa < 4 || h < 1) return '';
    const n = Math.max(6, Math.round((xb - xa) / 3)), top = [], bot = [];
    for (let i = 0; i <= n; i++) {
      const x = xa + (xb - xa) * i / n, k = Math.min(1, (x - xa) / 18, (xb - x) / 18);
      top.push(`${x.toFixed(1)},${(roofY(x) + 1).toFixed(1)}`);
      bot.unshift(`${x.toFixed(1)},${(roofY(x) + 2 + h * Math.max(0, k) * (0.76 + 0.17 * Math.sin(x * 0.19 - ph * 1.3) + 0.07 * Math.sin(x * 0.45 + ph))).toFixed(1)}`);
    }
    return `M${top.join(' L')} L${bot.join(' L')} Z`;
  }
  const tilt = () => (playing ? 24 * Math.sin(ph * 0.42) : 0);

  function draw() {
    const s = state(), wall = key === 'wall', wob = playing ? Math.sin(ph * 1.7) : 0;
    show(H, !wall); show(W, wall);
    [line1.textContent, line2.textContent] = lines();
    if (wall) {
      const a = -s.el * Math.PI / 180;
      nozW.set(196, WTIP, a, 26);
      const base = WF[1] - (WF[1] - WF[0] + 4) * s.reach, top = WF[0] - 6, m = (WI + WO) / 2;
      wFire.setAttribute('d', base - top < 12 ? '' : `M${WI + 3},${base.toFixed(1)} C${WI + 4},${(base - (base - top) * 0.5).toFixed(1)} ${m - 14 + 2 * wob},${(top + (base - top) * 0.35).toFixed(1)} ${m + 3 * wob},${top.toFixed(1)} C${m + 12 + 2 * wob},${(top + (base - top) * 0.3).toFixed(1)} ${WO - 4},${(base - (base - top) * 0.45).toFixed(1)} ${WO - 3},${base.toFixed(1)} Q${m + 8},${(base - 7 - 2 * wob).toFixed(1)} ${m},${base.toFixed(1)} Q${m - 8},${(base - 7 + 2 * wob).toFixed(1)} ${WI + 3},${base.toFixed(1)} Z`);
      return;
    }
    const eave = key === 'eave', vh = RH[key], vent = vh && s.vent > 0.02;
    // 屋根・天井・軒裏
    if (vent) {
      const mid = (vh[0] + vh[1]) / 2, w = (vh[1] - vh[0]) / 2 * s.vent, a = mid - w, b = mid + w;
      roof.setAttribute('d', a > APEX[0] ? `M${EAVE} L${APEX} L${a},${roofY(a)} M${b},${roofY(b)} L${EAVE_R},${EAVE[1]}` : `M${EAVE} L${a},${roofY(a)} M${b},${roofY(b)} L${APEX} L${EAVE_R},${EAVE[1]}`);
    } else roof.setAttribute('d', `M${EAVE} L${APEX} L${EAVE_R},${EAVE[1]}`);
    const hw = (HOLE[1] - HOLE[0]) / 2 * s.hole, hm = (HOLE[0] + HOLE[1]) / 2;
    ceil.setAttribute('d', s.hole > 0.02 ? `M${HL},${YC} H${(hm - hw).toFixed(1)} M${(hm + hw).toFixed(1)},${YC} H${HR}` : `M${HL},${YC} H${HR}`);
    op(soffit, eave ? 1 - s.soffit : 1); show(np, key === 'low');
    // 火
    if (eave) {
      const x0 = Math.max(112, HL + (APEX[0] + 44 - HL) * s.front);
      fire.setAttribute('d', band(x0, APEX[0] + 46, 26));
      const e = x0 - 4, at = x => `${x.toFixed(1)},${(roofY(x) + 5).toFixed(1)}`, [ha, hb] = RH.eave; // 屋根の穴の所は、線を切る
      wet.setAttribute('d', s.front < 0.02 ? '' : `M${at(HL - 6)} L${at(Math.min(ha, e))}` + (e > hb ? ` M${at(hb)} L${at(Math.min(APEX[0], e))}` : '') + (e > APEX[0] ? ` L${at(e)}` : ''));
    } else { fire.setAttribute('d', band(214 - 100 * s.f, 214 + 118 * s.f, 14 + 34 * s.f)); wet.setAttribute('d', ''); }
    const pf = eave ? 1 - smooth(0.35, 0.75, s.front) : key === 'roof' ? s.vent * smooth(0.62, 0.95, s.f) : 0;
    if (pf > 0.03) { const [a, b] = vh, m = (a + b) / 2, y = roofY(m) + 6, h = 40 * pf + 2 * wob; plume.setAttribute('d', `M${a + 2},${roofY(a) + 3} C${a},${y - h * 0.6} ${m - 8},${y - h * 0.5} ${m - 2 + 2 * wob},${(y - h - 6).toFixed(1)} C${m + 5},${y - h * 0.6} ${b + 2},${y - h * 0.5} ${b - 2},${roofY(b) + 3} Z`); }
    show(plume, pf > 0.03);
    op(aAir, key === 'roof' ? 0.85 * smooth(1.8, 2.6, t) : 0);
    // 噴霧
    const ti = s.spray ? tilt() : 0, rad = d => (d - 90) * Math.PI / 180, R = 96;
    cone.setAttribute('d', `M${TIP[0] - 3},${TIP[1]} L${(TIP[0] + R * Math.cos(rad(ti - HALF))).toFixed(1)},${(TIP[1] + R * Math.sin(rad(ti - HALF))).toFixed(1)} L${(TIP[0] + R * Math.cos(rad(ti + HALF))).toFixed(1)},${(TIP[1] + R * Math.sin(rad(ti + HALF))).toFixed(1)} L${TIP[0] + 3},${TIP[1]} Z`);
    op(cone, !eave && s.spray ? 0.32 : 0);
    // 隊員
    show(hook, !eave); show(nozH.g, eave || s.crew > 0.02 || key === 'low');
    if (eave) { nozH.set(26, [54, 122], Math.atan2(YC - 4 - 122, 80 - 54), 4); op(nozH.g, 1); }
    else {
      const c = s.crew, tx = 172 + (TIP[0] - 172) * c, ty = 134 + (TIP[1] - 134) * c;
      nozH.set(key === 'low' ? 132 + 42 * c : 118 + 56 * c, [key === 'low' ? tx - 14 * (1 - c) : tx - 28 * (1 - c), ty], rad(ti * 0.5) * c - 0.35 * (1 - c), HL + 4); op(nozH.g, key === 'low' ? 1 : c);
      const w0 = key === 'low' ? 0.9 : 4, busy = t > w0 && s.hole < 0.99, back = smooth(w0 + 0.2, w0 + 1, t) * (s.hole >= 0.99 ? 1 : 0), jab = busy ? 8 * Math.abs(Math.sin((t - w0) * 7)) : 0;
      const up = t > w0 ? 1 - back : 0, ang = -24 * up, px = 238, py = YG - 4 - 6 * up;
      pole.setAttribute('transform', `translate(${px} ${(py - jab * up).toFixed(1)}) rotate(${ang.toFixed(1)})`);
      setL(hookA, 249, YG - 51, px + 46 * Math.sin(ang * Math.PI / 180) + 1, py - jab * up - 46 * Math.cos(ang * Math.PI / 180));
    }
    // 図の中の短い札
    const L = key === 'roof' && t > 0.9 ? ['屋根の開口', 276, 24, 'start'] : eave && t > 0.9 ? ['軒裏', 60, 88, 'end'] : null;
    show(tag, !!L); if (L) { tag.textContent = L[0]; tag.setAttribute('x', L[1]); tag.setAttribute('y', L[2]); tag.setAttribute('text-anchor', L[3]); }
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const s = state();
    if (key === 'wall') {
      if (s.spray) { acw += dt * 70; while (acw >= 1) { acw--; const a = -(s.el + (r() - 0.5) * 3) * Math.PI / 180; waterW.add({ x: WTIP[0], y: WTIP[1], vx: 230 * Math.cos(a), vy: 230 * Math.sin(a), life: 1.6 }); if (s.reach > 0.05 && r() < 0.1) steamW.add({ x: WI + 10 + r() * 26, y: WF[1] - (WF[1] - WF[0]) * s.reach + 4, vx: 0, vy: -14, life: 0.9 }); } }
      // 外側の面に当たると、上向きの勢いだけが残り、しだいに落ちる
      waterW.step(dt, p => { if (p.x > WO - 5 && !p.hit) { p.hit = true; p.x = WO - 5; p.vx = -4; } if (p.hit) p.vy += 210 * dt; if (p.x < WI + 5) p.vx = 0; if (p.y < WT + 4) { p.y = WT + 4; p.vy = 30; } if (p.y > YG - 5) p.life = 0; });
      steamW.step(dt);
    } else {
      const eave = key === 'eave';
      if (out[key] && s.vent > 0.5) out[key].emit(dt, eave ? 12 * (1 - 0.7 * s.front) : 16, r);
      for (const f of Object.values(out)) f.step(dt, 46);
      if (key === 'roof' && t > 1.9) air.emit(dt, 14, r);
      air.step(dt, 62);
      if (s.spray) {
        acw += dt * (eave ? 70 : 100); acs += dt * 12;
        while (acw >= 1) {
          acw--;
          const a = eave ? Math.atan2(YC - 4 - 122, 80 - 54) + (r() - 0.5) * 0.05 : (tilt() + (r() - 0.5) * 2 * HALF - 90) * Math.PI / 180, v = eave ? 220 : 190, m = eave ? [54, 122] : TIP;
          water.add({ x: m[0], y: m[1], vx: v * Math.cos(a), vy: v * Math.sin(a), life: eave ? 1.5 : 1.2 + r() * 0.6, drop: 100 + r() * 170 });
        }
        while (acs >= 1) { acs--; const x = eave ? HL + 20 + r() * 110 * s.front : 150 + r() * 130; steam.add({ x, y: roofY(x) + 14 + r() * 24, vx: (r() - 0.5) * 24, vy: 2, life: 1.1 }); }
      }
      water.step(dt, p => {
        if (eave) {
          if (p.fall) { if (p.y > YC - 3) p.life = 0; return; }
          if (p.x > 78) { p.vx = 190; p.y = roofY(p.x) + 6; p.vy = p.x < APEX[0] ? -95 : 95; if (p.x > p.drop || p.x > HL + 30 + 150 * s.front) { p.fall = true; p.vx = 20; p.vy = 60; } } // 野地板の下の面に沿って進み、落ちる
          return;
        }
        if (p.age > 0.3) { p.vx *= 1 - 5 * dt; p.vy *= 1 - 5 * dt; }                          // 細かい粒は、浮かんで残る
        if (p.y < roofY(p.x) + 5) { p.y = roofY(p.x) + 5; p.vy = 12; p.vx *= 0.5; }
        if (p.x < EAVE[0] + 14 || p.x > EAVE_R - 14) p.life = 0;
      });
      steam.step(dt);
    }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { for (const f of Object.values(out)) f.clear(); air.clear(); water.clear(); steam.clear(); waterW.clear(); steamW.clear(); };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acw = 0; acs = 0; r = rng(127); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
