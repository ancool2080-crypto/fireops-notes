// M2-L06 4-4「噴霧による排煙」の動く図(D-067)
// 向きの違う2つの実験を、場面で分けて見せる模式図。
//   中から外へ: 米国の実火の実験2 [S-009 pp.35-42]。2階の間取りを上から見る(図3.24の並び)。
//   外から中へ: 東京消防庁の火のない実験 [S-688 pp.6-11]。区画(奥行き10 m・高さ2.4 m)を横から見る(図2の寸法、1 m = 20)。
// 決めて描いたもの: 煙の濃さの変わり方(測った時間までの途中)、水の粒、米国の実験の間取りの細かい寸法。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, particlePool, smooth, arrowMarker, pathFlow } from './lib.js';

export const SHOWS = ['床上1〜5 ft', '15 Pa', '40秒', '3 m', '1 m', '1.8×0.9 m', '0.9×0.9 m', '320秒', '410秒', '260秒'];

const X40 = 40; // 国内の実験は40倍の速さ
const CASES = [
  { key: 'us', label: '中から外へ(米国)', dur: 8,
    result: '火災室の中から窓の外へ噴霧すると、窓が煙の出口になり、火災室の圧力は15 Pa下がった。流路の上の踊り場では、床上1〜5 ftの温度が点火前に近い値まで下がった。流路から外れた寝室2の温度には、目立った効果がなかった。' },
  { key: 'dist', label: '外から中へ: 距離', dur: 410 / X40 + 0.8, lanes: [{ head: '3 m 離れる(角度が小さい)', d: 3, h: 1.8, T: 320 }, { head: '1 m 離れる(角度が大きい)', d: 1, h: 1.8, T: 410 }],
    result: '3 m離れたほうが早く、320秒で煙が抜けた。1 mでは410秒かかった。離れると、開口を覆う角度が小さくなり、風量が大きくなるためと、報告は考察している。火のない実験で、煙は反対側の開口から出している。' },
  { key: 'open', label: '外から中へ: 開口の形', dur: 320 / X40 + 0.8, lanes: [{ head: '縦長 1.8×0.9 m', d: 3, h: 1.8, T: 320 }, { head: '正方形 0.9×0.9 m', d: 3, h: 0.9, T: 260 }],
    result: '小さい正方形の開口のほうが早く、260秒で煙が抜けた。縦長の開口は320秒だった。角度が小さくなることに加え、円く広がる噴霧のうち、開口から外れる分が少ないためと、報告は考察している。' },
];
const STATUS = {
  us: [[0.01, '鎮圧した後。2階の間取りを上から見る', '玄関は開いている'], [3.6, '火災室の中から、窓の外へ噴霧する(40秒)', '窓が、煙の出口になる'], [99, '踊り場の床上1〜5 ft は、点火前に近い温度へ', '流路から外れた寝室2は、目立った効果なし']],
  dist: [[0.01, '煙を満たした区画へ、外から中へ噴霧する', '火はない実験。横から見る'], [410 / X40, '反対側の開口から、煙が押し出される', '開口の外が、もとの見え方に戻るまでを比べる'], [99, '離れて角度を小さくしたほうが、早い', '風量が大きくなるためと、報告は考察している']],
  open: [[0.01, '煙を満たした区画へ、外から中へ噴霧する', '火はない実験。どちらも3 m 離れる'], [320 / X40, '反対側の開口から、煙が押し出される', '開口の外が、もとの見え方に戻るまでを比べる'], [99, '小さい正方形の開口のほうが、早い', '外れる噴霧が少ないためと、報告は考察している']],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'us', t = 0, playing = false, acc = 0, r = rng(29);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '噴霧の向き', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 262',
    title: '噴霧による排煙の2つの向き。中から窓の外へ出す米国の実験と、外から中へ入れて反対側から出す東京消防庁の実験の模式図',
    desc: '中から外へ: 2階の間取り。火災室の中から窓の外へ噴霧すると、階段から踊り場、火災室、窓へと空気が流れ、踊り場の温度が下がる。流路から外れた寝室2には目立った効果がない。外から中へ: 煙を満たした奥行き10メートルの区画を横から見る。開口から3メートル離れて噴霧すると320秒、1メートルでは410秒で煙が抜ける。3メートル離れる場合、縦長の開口では320秒、小さい正方形の開口では260秒で抜ける。',
  });
  defs(root); const airMk = arrowMarker(root, 'fill: var(--an-air)'), smMk = arrowMarker(root, 'fill: var(--an-label)');
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2)), show = (el, on) => el.setAttribute('display', on ? 'inline' : 'none');
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const WALL = { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3.5 }, SMK = 'fill: var(--an-smoke-bottom); stroke: var(--an-label); stroke-width: .7';

  // ---- 中から外へ(上から見た間取り) ----
  const U = svg('g', {}, root);
  svg('path', { d: 'M22,30 H164 V30 H254 V30 H386 V172 H254 V126 H164 V172 H22 Z', style: 'fill: var(--an-room)' }, U);
  const fireS = svg('rect', { x: 22, y: 30, width: 142, height: 142, style: 'fill: var(--an-smoke-bottom)' }, U);
  const warmL = svg('rect', { x: 164, y: 30, width: 90, height: 96, style: 'fill: var(--an-heat)' }, U), warmB = svg('rect', { x: 254, y: 30, width: 132, height: 142, style: 'fill: var(--an-heat)' }, U);
  svg('path', { d: [0, 1, 2, 3, 4].map(i => `M${176 + i * 13},34 V56`).join(' ') + ' M170,56 H234', fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.5 }, U);
  svg('path', { d: 'M46,172 H22 V30 H386 V172 H254 V122 M132,172 H164 V122 M76,172 H102 M164,30 V88 M254,30 V88 M164,126 H254', ...WALL }, U);
  const spray = svg('path', { d: 'M61,146 L36,206 H86 Z', style: 'fill: var(--an-water)' }, U), drops = particlePool(svg('g', {}, U), 'fill: var(--an-water)', 1.8);
  svg('circle', { cx: 61, cy: 128, r: 8, style: 'fill: var(--an-crew)' }, U);
  svg('path', { d: 'M61,136 V147', style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, U);
  const airU = pathFlow(U, 'fill: var(--an-air)', [[242, 44], [240, 78], [210, 104], [164, 105], [126, 106]], { r: 2.2, spread: 5 });
  const outU = pathFlow(U, SMK, [[126, 106], [116, 130], [117, 172], [117, 206]], { r: 2.6, spread: 9 });
  const outV = pathFlow(U, SMK, [[92, 104], [84, 128], [70, 172], [66, 206]], { r: 2.6, spread: 9 });
  const airA = svg('path', { d: airU.d, fill: 'none', style: 'stroke: var(--an-air)', 'stroke-width': 3, 'marker-end': `url(#${airMk})` }, U), outA = svg('path', { d: outU.d, fill: 'none', style: 'stroke: var(--an-label)', 'stroke-width': 3, 'marker-end': `url(#${smMk})` }, U);
  T({ x: 30, y: 48, 'font-weight': 700 }, '火災室', U); T({ x: 209, y: 76, 'text-anchor': 'middle', 'font-weight': 700 }, '踊り場', U); T({ x: 320, y: 60, 'text-anchor': 'middle', 'font-weight': 700 }, '寝室2', U);
  T({ x: 209, y: 22, 'text-anchor': 'middle' }, '階段(玄関から)', U); T({ x: 320, y: 78, 'text-anchor': 'middle' }, '(流路の外)', U); T({ x: 144, y: 190 }, '窓の外', U);
  const pT = T({ x: 30, y: 68 }, '', U), lT = T({ x: 209, y: 144, 'text-anchor': 'middle' }, '', U), bT = T({ x: 320, y: 112, 'text-anchor': 'middle' }, '', U);

  // ---- 外から中へ(横から見た区画、1 m = 20) ----
  const S = 20, XO = 86, XE = XO + 10 * S, H = 2.4 * S, V = svg('g', {}, root);
  const clock = T({ x: 200, y: 18, 'text-anchor': 'middle', 'font-weight': 700 }, '', V); T({ x: 396, y: 18, 'text-anchor': 'end' }, `${X40}倍の速さ`, V);
  const lanes = [98, 188].map(yF => {
    const g = svg('g', {}, V), y0 = yF - H;
    svg('rect', { x: XO, y: y0, width: XE - XO, height: H, style: 'fill: var(--an-room)' }, g);
    const smoke = svg('rect', { x: XO, y: y0, width: XE - XO, height: H, style: 'fill: var(--an-smoke-bottom)' }, g), cone = svg('path', { style: 'fill: var(--an-water)' }, g), wall = svg('path', { ...WALL }, g);
    svg('path', { d: `M4,${yF} H${XE + 34}`, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, g);
    const noz = svg('path', { style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    const out = pathFlow(g, SMK, [[XE - 60, yF - 20], [XE, yF - 19], [XE + 36, yF - 24]], { r: 2.4, spread: 12 }), dr = particlePool(svg('g', {}, g), 'fill: var(--an-water)', 1.6);
    // 正面から見た開口と、円く広がる噴霧
    const front = svg('g', {}, g), ring = svg('circle', { cx: 364, style: 'fill: var(--an-water)', opacity: 0.35 }, front), hole = svg('rect', { x: 355, width: 18, style: 'fill: var(--an-water); stroke: var(--an-wall)', 'stroke-width': 2 }, front);
    return { yF, y0, smoke, cone, wall, noz, out, dr, front, ring, hole, head: T({ x: 4, y: y0 - 7, 'font-weight': 700 }, '', g), time: T({ x: XE, y: y0 - 7, 'text-anchor': 'end', 'font-weight': 700 }, '', g) };
  });
  const frontT = T({ x: 364, y: 40, 'text-anchor': 'middle' }, '正面', V);

  const line1 = T({ x: 200, y: 234, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 253, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  /** 国内の実験の配置(場面を切り替えたときだけ) */
  function layout() {
    const us = key === 'us'; show(U, us); show(V, !us); show(frontT, key === 'open');
    if (us) return;
    cur().lanes.forEach((L, i) => {
      const n = lanes[i], bot = L.h > 1 ? n.yF : n.yF - 0.9 * S, top = bot - L.h * S, mid = (top + bot) / 2, nx = XO - L.d * S;
      n.head.textContent = L.head; n.top = top; n.bot = bot; n.mid = mid; n.nx = nx; n.k = (bot - top) / 2 / (XO - nx);
      n.wall.setAttribute('d', `M${XO},${bot} V${n.yF} M${XO},${top} V${n.y0} H${XE} V${n.yF - 1.8 * S}`);
      n.noz.setAttribute('d', `M${nx - 14},${mid} H${nx}`);
      const e = Math.min(XO + 34, nx + (H / 2) / n.k); n.cone.setAttribute('d', `M${nx},${mid} L${XO},${top} L${e},${Math.max(n.y0 + 2, mid - (e - nx) * n.k)} V${Math.min(n.yF - 2, mid + (e - nx) * n.k)} L${XO},${bot} Z`);
      show(n.front, key === 'open');
      const c = n.yF - 24, rad = Math.hypot(0.45, L.h / 2) * S; n.ring.setAttribute('cy', c); n.ring.setAttribute('r', rad.toFixed(1)); n.hole.setAttribute('y', c - L.h * S / 2); n.hole.setAttribute('height', L.h * S);
    });
  }

  function draw() {
    const c = cur();
    [line1.textContent, line2.textContent] = STATUS[key].find(([u]) => t < u).slice(1);
    if (key === 'us') {
      const on = smooth(0.3, 0.9, t), k = smooth(0.8, 5, t);
      op(spray, 0.4 * on); op(airA, 0.85 * smooth(0.8, 1.6, t)); op(outA, 0.85 * smooth(0.8, 1.6, t));
      op(fireS, 0.42 * (1 - 0.8 * k)); op(warmL, 0.3 * (1 - 0.9 * k)); op(warmB, 0.24);
      pT.textContent = t > 1.6 ? '圧力 15 Pa 低下' : ''; lT.textContent = t > 3.6 ? '温度が下がる' : ''; bT.textContent = t > 3.6 ? '目立った効果なし' : '';
      return;
    }
    const sec = Math.min(t * X40, Math.max(...c.lanes.map(L => L.T)));
    clock.textContent = `放水から ${Math.round(sec / 10) * 10}秒`;
    c.lanes.forEach((L, i) => { const n = lanes[i], k = Math.min(1, sec / L.T); op(n.smoke, 0.92 * (1 - k) + 0.04); op(n.cone, t > 0 ? 0.4 : 0.12); n.time.textContent = k >= 1 ? `${L.T}秒で抜けた` : ''; });
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); acc += dt * 60;
    const n0 = Math.floor(acc); acc -= n0;
    if (key === 'us') {
      const on = t > 0.4 ? 1 : 0, fl = t > 0.9 ? 1 : 0;
      for (let i = 0; i < n0 * on; i++) drops.add({ x: 61, y: 148, vx: (r() - 0.5) * 50, vy: 78, life: 0.72 });
      drops.step(dt);
      for (const [p, q, v] of [[airU, 13, 80], [outU, 11, 75], [outV, 8, 85]]) { p.emit(dt, q * fl, r); p.step(dt, v); }
    } else {
      cur().lanes.forEach((L, i) => {
        const n = lanes[i], left = t * X40 < L.T ? 1 : 0;
        for (let j = 0; j < n0; j++) if (r() < 0.8) { const a = (r() - 0.5) * 2 * n.k, v = 120; n.dr.add({ x: n.nx, y: n.mid, vx: v, vy: a * v, life: Math.min(0.9, (XO + 26 - n.nx) / v) }); }
        n.dr.step(dt); n.out.emit(dt, (i ? 13 : 15) * left * (1.1 - Math.min(1, t * X40 / L.T)), r); n.out.step(dt, 60);
      });
    }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { for (const p of [drops, airU, outU, outV]) p.clear(); for (const n of lanes) { n.dr.clear(); n.out.clear(); } };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; acc = 0; r = rng(29); clearAll(); ctl.clear(); layout(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
