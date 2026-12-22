// M2-L04 4-2「『押し込む』『蒸す』は本当か」の動く図(D-066)
// 棒状: 窓は上の煙の流出がなくなり、すべて流入に変わった。主な原因は、冷やされたガスの収縮 [S-008 p.127]。流路への影響は小さかった [S-008 pp.190-191]。
// 噴霧を円で: 窓をふさいで流路を屋内へ向けうる [S-008 pp.190-191]。煙を廊下へ押し出しうるが、廊下の先では居間への流れを抑えた [S-008 p.127]。
// 蒸気: 全部が蒸気になれば約170 m³。同時にガスが冷えて縮み、正味では収縮だった [S-008 pp.196-197]。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth, arrowMarker } from './lib.js';

export const SHOWS = ['約100 L', '約38 m³', '約170 m³', '約820℃', '約150℃'];

const CASES = [
  { key: 'jet', label: '棒状を動かさずに', dur: 7.4,
    result: '窓は、上の煙の流出がなくなり、すべて流入に変わった。主な原因は空気の巻き込みではなく、冷やされたガスの収縮だった。棒状は、流路への影響が小さかった。' },
  { key: 'fog', label: '噴霧を円で動かす', dur: 7.4,
    result: '噴霧を円で動かすと、窓をふさいで流路を屋内へ向けうる。煙を廊下へ押し出しうるが、廊下の先では、逆に居間への流れを抑えた。' },
  { key: 'vol', label: '蒸気でふくらむか', dur: 8.6,
    result: '全部が蒸気になれば部屋より大きな体積になる。しかし同時にガスが冷えて縮み、収縮が水の膨張を上回った。要救助者の位置で、蒸気の膨張や湿気は目立って増えなかった。' },
];

const X0 = 96, XA = 232, XB = 318, X1 = 392, YC = 14, YF = 142; // 外壁、間仕切り2つ、奥の壁、天井、床
const WIN = [42, 94], DOOR = 50, SM = 76;                       // 窓の上下、扉の上端、煙層の下端
const JET = { tip: [86, 93], to: [117, YC + 5], x: 46 }, FOG = { tip: [54, 68], half: 27, x: 28 }; // x は隊員の位置
const BX = 126, PXM = 1.05;                                     // 棒の左端と、1 m³ あたりの長さ

function crewStand(parent) {
  const g = svg('g', { style: 'fill: var(--an-crew)' }, parent);
  svg('circle', { cx: 0, cy: -85, r: 9 }, g);
  svg('path', { d: 'M-10,-74 L9,-74 L11,-38 L-10,-38 Z M-10,-40 L11,-40 L16,0 L6,0 L1,-26 L-5,0 L-15,0 Z' }, g);
  return g;
}

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'jet', t = 0, playing = false, ph = 0, acw = 0, acs = 0, aca = 0, acd = 0, r = rng(97);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '入れ方', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 266',
    title: '窓から水を入れたときの、窓と廊下の流れの模式図',
    desc: '家の断面。左から、外の隊員、窓のある火災室、廊下、居間。はじめは窓の上から煙が出て、下から空気が入る。棒状を動かさずに入れると、窓はすべて流入に変わる。噴霧を円で動かすと窓がふさがり、煙が廊下へ押し出されることがある。3つめは、水が全部蒸気になった場合の体積と部屋の体積を棒で比べ、実際にはガスが冷えて縮み、窓も扉も流入に変わったことを示す。',
  });
  const ids = defs(root);
  const mkS = arrowMarker(root, 'fill: #ffffff; stroke: rgba(0,0,0,.65); stroke-width: 1.4', 3.6), mkA = arrowMarker(root, 'fill: var(--an-air)', 3.4);
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const HALO = 'fill: #ffffff; paint-order: stroke; stroke: rgba(0,0,0,.55); stroke-width: 3';
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  svg('rect', { x: X0, y: YC, width: XA - X0, height: SM - YC, fill: `url(#${ids.smoke})` }, root);
  const hot = svg('rect', { x: X0, y: YC, width: XA - X0, height: SM - YC, style: 'fill: var(--an-heat)' }, root);
  const hall = svg('rect', { x: XA, y: YC, width: XB - XA, height: 46, fill: `url(#${ids.smoke})`, opacity: 0.75 }, root);
  svg('rect', { x: XB, y: YC, width: X1 - XB, height: 38, fill: `url(#${ids.smoke})`, opacity: 0.55 }, root);
  svg('rect', { x: 176, y: YF - 15, width: 42, height: 15, rx: 4, style: 'fill: var(--an-fuel)' }, root);
  const flame = svg('path', { d: flameD(178, 216, YF - 15, 66), fill: `url(#${ids.flame})` }, root);
  const cone = svg('path', { style: 'fill: var(--an-water)', opacity: 0 }, root);
  const smoke = particlePool(svg('g', {}, root), 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .8', 3.4), air = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2.6), water = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 2);
  svg('path', { d: `M${X0},${WIN[0]} V${YC} H${X1} V${YF} M${X0},${WIN[1]} V${YF} M${XA},${YC} V${DOOR} M${XB},${YC} V${DOOR} M6,${YF} H396`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  // 煙の矢印は、煙の中でも部屋の中でも見えるように、白に暗い縁を付ける
  const AR = (x1, y1, x2, y2, smokeCol) => {
    const g = svg('g', {}, root), under = smokeCol && svg('line', { x1, y1, x2, y2, stroke: 'rgba(0,0,0,.65)' }, g);
    const top = svg('line', { x1, y1, x2, y2, style: smokeCol ? 'stroke: #ffffff' : 'stroke: var(--an-air)', 'marker-end': `url(#${smokeCol ? mkS : mkA})` }, g);
    const width = w => { top.setAttribute('stroke-width', w.toFixed(1)); if (under) under.setAttribute('stroke-width', (w + 2).toFixed(1)); };
    width(smokeCol ? 2.4 : 3);
    return { setAttribute: (k, v) => g.setAttribute(k, v), width };
  };
  const aOut = AR(116, 56, 72, 46, true), aIn = AR(66, 86, 118, 86, false), aIn2 = AR(66, 56, 118, 56, false);
  const aDoor = AR(214, 63, 262, 63, true), aDoorIn = AR(264, 100, 224, 100, false), aLiv = AR(300, 60, 344, 60, true);
  const temp = T({ x: 164, y: 38, 'text-anchor': 'middle', 'font-weight': 700, style: HALO });
  T({ x: 38, y: YF + 17, 'text-anchor': 'middle' }, '隊員'); T({ x: 164, y: YF + 17, 'text-anchor': 'middle' }, '火災室'); T({ x: 275, y: YF + 17, 'text-anchor': 'middle' }, '廊下'); T({ x: 355, y: YF + 17, 'text-anchor': 'middle' }, '居間');
  // 隊員と筒先
  const hose = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, root), body = crewStand(root), arm = svg('line', { y1: YF - 67, style: 'stroke: var(--an-crew)', 'stroke-width': 7, 'stroke-linecap': 'round' }, root);
  const noz = svg('path', { d: 'M-20,-3.5 L0,-5.5 V5.5 L-20,3.5 Z', style: 'fill: var(--an-hose)' }, root);
  // 下の段: 流れのまとめ、または体積の棒
  const gT = svg('g', {}, root), rows = [184, 204].map((y, i) => { T({ x: 14, y, 'font-weight': 700 }, ['窓', '廊下へ'][i], gT); return T({ x: 74, y }, '', gT); });
  const gV = svg('g', {}, root), bars = [[172, '部屋', 38, '約38 m³'], [194, '全部が蒸気なら', 170, '約170 m³']].map(([y, name, v, text], i) => {
    T({ x: BX - 6, y: y + 13, 'text-anchor': 'end' }, name, gV);
    const b = svg('rect', { x: BX, y, height: 16, style: i ? 'fill: var(--an-water); fill-opacity: .25; stroke: var(--an-water); stroke-width: 1.5; stroke-dasharray: 4 3' : 'fill: var(--an-item)' }, gV);
    return { b, v, tx: T({ x: BX + v * PXM + 7, y: y + 13, 'font-weight': 700 }, text, gV) };
  });
  const line1 = T({ x: 200, y: 238, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 257, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);
  const START = 1.6;                                             // 水を入れ始める時刻(それまでは放水の前の流れ)
  const spraying = () => t > START && t < cur().dur - 0.8;
  const tilt = () => (key === 'fog' && playing && spraying() ? 6 * Math.sin(ph * 1.6) : 0);

  function draw() {
    const w = smooth(START + 0.2, START + 2.2, t), fog = key === 'fog', op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2));
    const m = fog ? { tip: FOG.tip, a: tilt() * Math.PI / 180 } : { tip: JET.tip, a: Math.atan2(JET.to[1] - JET.tip[1], JET.to[0] - JET.tip[0]) };
    const bx = m.tip[0] - 20 * Math.cos(m.a), by = m.tip[1] - 20 * Math.sin(m.a);
    noz.setAttribute('transform', `translate(${m.tip[0]} ${m.tip[1]}) rotate(${(m.a * 180 / Math.PI).toFixed(1)})`);
    hose.setAttribute('d', `M5,${YF - 5} C${fog ? 28 : 40},${YF - 5} ${(bx - 34 * Math.cos(m.a)).toFixed(1)},${Math.min(YF - 10, by - 34 * Math.sin(m.a) + 14).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`);
    const cx = fog ? FOG.x : JET.x;
    body.setAttribute('transform', `translate(${cx} ${YF})`); arm.setAttribute('x1', cx + 3);
    arm.setAttribute('x2', bx.toFixed(1)); arm.setAttribute('y2', by.toFixed(1));
    if (fog) {
      const rad = d => Math.tan(d * Math.PI / 180), x = X0 + 62, at = (px, d) => FOG.tip[1] + (px - FOG.tip[0]) * rad(d), lim = (y, a, b) => Math.max(a, Math.min(b, y)).toFixed(1);
      const lo = tilt() - FOG.half, hi = tilt() + FOG.half;
      cone.setAttribute('d', `M${FOG.tip[0]},${FOG.tip[1] - 3} L${X0},${lim(at(X0, lo), WIN[0] + 2, 200)} L${x},${lim(at(x, lo), YC + 3, 200)} L${x},${lim(at(x, hi), 0, YF - 3)} L${X0},${lim(at(X0, hi), 0, WIN[1] - 2)} L${FOG.tip[0]},${FOG.tip[1] + 3} Z`);
    }
    op(cone, fog ? 0.3 * smooth(START, START + 0.4, t) : 0);
    // 流れの矢印
    op(aOut, 1 - 1.4 * w); op(aIn, fog ? 1 - 1.4 * w : 1); op(aIn2, fog ? 0 : 1.6 * w - 0.6);
    op(aDoor, key === 'vol' ? 1 - 1.4 * w : 1); aDoor.width(fog ? 2.4 + 2.2 * w : 2.4);
    op(aDoorIn, key === 'vol' ? 1.6 * w - 0.6 : 0);
    op(aLiv, fog ? 0.9 - 0.65 * w : key === 'vol' ? 0.9 - 1.2 * w : 0.9); aLiv.width(fog ? 2.4 - 1.1 * w : 2.4);
    op(hot, 0.5 - (fog ? 0.25 : 0.42) * w); hall.setAttribute('height', (46 + (fog ? 22 * w : 0)).toFixed(1));
    flame.setAttribute('transform', `translate(197 ${YF - 15}) scale(1 ${(0.95 + 0.06 * Math.sin(ph * 1.7)).toFixed(3)}) translate(-197 ${-(YF - 15)})`);
    // 下の段
    const vol = key === 'vol';
    gT.setAttribute('display', vol ? 'none' : 'inline'); gV.setAttribute('display', vol ? 'inline' : 'none');
    temp.setAttribute('display', vol ? 'inline' : 'none'); temp.textContent = w > 0.6 ? '約150℃未満' : '約820℃超';
    const after = w > 0.6;
    rows[0].textContent = !after ? '上から煙が出て、下から空気が入る' : fog ? '噴霧がふさぐ' : 'すべて流入に変わる';
    rows[1].textContent = !after ? '煙が流れる' : fog ? '煙を押し出すことがある' : '流路への影響は小さい';
    rows.forEach(x => x.setAttribute('font-weight', after ? 700 : 400));
    bars[0].b.setAttribute('width', bars[0].v * PXM);
    const g = smooth(START, START + 2, t); bars[1].b.setAttribute('width', (bars[1].v * PXM * g).toFixed(1)); op(bars[1].tx, g >= 0.98 ? 1 : 0);
    const end = t >= cur().dur - 1.6;
    const S = {
      jet: ['開口の近くから、棒状を動かさずに', '', '冷えたガスが縮み、空気が入る', ''],
      fog: ['噴霧を、円を描くように動かす', '', '流れが、屋内へ向くことがある', '廊下の先では、居間への流れを抑えた'],
      vol: ['約100 L を入れる', '破線は、全部が蒸気になった場合', 'ガスの収縮が、水の膨張を上回った', '窓も扉も、流入に変わった'],
    }[key];
    [line1.textContent, line2.textContent] = t < START ? ['放水の前の流れ', ''] : end ? [S[2], S[3]] : [S[0], S[1]];
    if (t <= 0) line1.textContent = vol ? '水が全部蒸気になったら、どうなるか' : '窓から、火災室へ水を入れる';
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const w = smooth(START + 0.2, START + 2.2, t), fog = key === 'fog', vol = key === 'vol';
    // 窓の流れ
    acs += dt * 9 * (1 - w); aca += dt * (fog ? 8 * (1 - w) : 8 + 7 * w); acd += dt * (vol ? 5 * (1 - w) : fog ? 5 + 11 * w : 5);
    while (acs >= 1) { acs--; smoke.add({ x: X0 + 20 + r() * 20, y: 48 + r() * 18, vx: -46, vy: -5, life: 1.6, k: 'w' }); }
    while (aca >= 1) { aca--; air.add({ x: 50 + r() * 8, y: w > 0.5 && !fog ? 50 + r() * 40 : 78 + r() * 12, vx: 46, vy: 0, life: 1.8 }); }
    while (acd >= 1) { acd--; smoke.add({ x: XA - 34 + r() * 10, y: 54 + r() * 16, vx: fog ? 40 + 26 * w : 36, vy: 0, life: fog ? 2.2 - 0.5 * w : 2.6, k: 'd' }); }
    if (vol && w > 0.4 && r() < dt * 9) air.add({ x: XA + 40, y: 80 + r() * 40, vx: -44, vy: 0, life: 1.8 });
    smoke.step(dt, p => { if (p.k === 'w' && p.x < X0 - 6) p.vy = -34; });
    air.step(dt);
    if (spraying()) {
      acw += dt * (fog ? 90 : 55);
      while (acw >= 1) {
        acw--;
        const a = fog ? (tilt() + (r() - 0.5) * 2 * FOG.half) * Math.PI / 180 : Math.atan2(JET.to[1] - JET.tip[1], JET.to[0] - JET.tip[0]) + (r() - 0.5) * 0.05, m = fog ? FOG.tip : JET.tip;
        water.add({ x: m[0], y: m[1], vx: 280 * Math.cos(a), vy: 280 * Math.sin(a), life: fog ? 0.5 : 1.1, fog });
      }
    }
    water.step(dt, p => {
      if (p.fog) { if (Math.abs(p.x - X0) < 5 && (p.y < WIN[0] || p.y > WIN[1])) p.life = 0; return; }
      if (p.y < YC + 6) { p.y = YC + 6; p.vy = 0; p.vx = 170; }
      if (p.x > XA - 7) { p.x = XA - 6; p.vx = 0; p.vy = 140; if (p.y > DOOR - 4) p.life = 0; }
    });
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { smoke.clear(); air.clear(); water.clear(); };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acw = acs = aca = acd = 0; r = rng(97); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
