// M1-L03 4-3「前兆と、見えないときの限界」の動く図(D-066)
// 東京消防庁の1993年の実大実験(約14 m²の居室、開口は窓1か所で半分開放、ベッド・本棚・机)[S-182 pp.7-9] の経過 [S-182 pp.9-11] を、
// 外から見た窓と中の断面の2画面で並べる。時計は実験の時刻どおりだが、4分までは早送りにし、出来事のところで時計を止める。
// 中の断面は外から見えない様子を描いたもので、実際には濃煙で炎は見えなかった [S-182 pp.10, 12]。
import { svg, ticker, reduceMotion, stageSvg, playControls, defs, flameD, particlePool, smooth, rng, uid } from './lib.js';

export const SHOWS = ['約14 m²', '4分15秒', '4分40秒', '350℃', '約6分', '600〜900℃', '8分', '150〜200℃', '4〜9 kW/m²'];

const RESULT = '天井に着火したあとは、窓から炎が見えないまま進み、約6分に一時的な火炎の噴出、8分に連続した噴出(フラッシュオーバー)となった。約14 m²・窓1か所の居室での時間である。報告は、炎が見えなくても、開口や床付近の煙がかなり熱ければ、遅くとも天井着火の後の段階にあると判断して行動すべきだとし、最初の一時的な噴出にも同じ安全対策が要るとしている。';

// 再生の秒と実験の秒の対応 [再生, 実験]。早送り(〜4分)と、出来事で時計を止めるところ
const SCHED = [[0, 0], [2.4, 240], [3.2, 255], [4.8, 255], [5.6, 280], [7.2, 280], [8.8, 362], [10.6, 362], [12.4, 480], [14.0, 480], [14.5, 495]];
const DUR = SCHED.at(-1)[0];
const E_CEIL = 255, E_HIDE = 280, E_B0 = 352, E_B1 = 378, E_FO = 480, E_END = SCHED.at(-1)[1];
function expAt(a) {
  for (let i = 1; i < SCHED.length; i++) {
    const [a0, e0] = SCHED[i - 1], [a1, e1] = SCHED[i];
    if (a <= a1) return e0 + (e1 - e0) * ((a - a0) / (a1 - a0));
  }
  return E_END;
}

// 左: 外から見た窓 / 右: 中の断面
const WIN = { x0: 58, x1: 144, xm: 101, y0: 96, y1: 152 };
const RM = { x0: 214, x1: 378, yc: 50, yf: 176 };
const BED = { x0: 222, x1: 284, h: 14 };
const OTHERS = [{ x0: 294, x1: 322, h: 24 }, { x0: 332, x1: 356, h: 54 }];
// 時間の軸
const TL = { x0: 24, x1: 376, y: 218, max: 510 };
const tx = e => TL.x0 + (TL.x1 - TL.x0) * (e / TL.max);
const EVENTS = [E_CEIL, E_HIDE, 360, E_FO];

const STATUS = [
  [E_CEIL, '点火後、火が育ち、煙層ができる', '窓から炎が見える'],
  [E_HIDE, '4分15秒 天井に着火。直後から煙が急増', '床付近も150〜200℃・4〜9 kW/m²に'],
  [E_B0, '4分40秒 煙で窓から炎が見えなくなる', '開口上端の室内側は350℃超'],
  [E_FO, '約6分 開口から一時的に火炎が噴出', '直前の天井付近は600〜900℃'],
  [Infinity, '8分 連続した火炎の噴出(フラッシュオーバー)', ''],
];

function ceilD(xl, xr, th) {
  const y = RM.yc + 2, w = Math.max(12, xr - xl);
  return `M${xl},${y} H${xl + w} C${xl + w * 0.94},${y + th * 0.5} ${xl + w * 0.8},${y + th * 0.8} ${xl + w * 0.65},${y + th * 0.7}`
    + ` C${xl + w * 0.45},${y + th * 1.05} ${xl + w * 0.2},${y + th * 1.1} ${xl},${y + th * 1.3} Z`;
}

export function mount(stage) {
  const reduce = reduceMotion();
  let a = 0, playing = false, ph = 0, acc = 0;
  const rand = rng(53);

  const root = stageSvg(stage, {
    viewBox: '0 0 400 310',
    title: '1993年の実大実験の経過の模式図(外から見た窓と中の断面)',
    desc: '約14 m²の居室、開口は窓1か所(半分開放)。左は外から見た窓、右は中の断面、下は点火からの時間。4分15秒に天井に着火して煙が急増し、4分40秒には煙で窓から炎が見えなくなる。中では天井が燃えている。約6分に開口から一時的に火炎が噴出し、8分に連続した火炎の噴出(フラッシュオーバー)になる。',
  });
  const ids = defs(root);
  const d = root.querySelector('defs');
  const clipWin = uid('an-clip'), clipLeft = uid('an-clip');
  svg('rect', { x: WIN.x0, y: WIN.y0, width: WIN.x1 - WIN.x0, height: WIN.y1 - WIN.y0 }, svg('clipPath', { id: clipWin }, d));
  svg('rect', { x: 8, y: 44, width: 186, height: 152 }, svg('clipPath', { id: clipLeft }, d));

  const labels = svg('g', { 'font-size': 14, 'text-anchor': 'middle', style: 'fill: var(--an-label)' }, root);
  svg('text', { x: 200, y: 16 }, labels).textContent = '約14 m² の居室・窓1か所(半分開放)';
  svg('text', { x: 101, y: 38, 'font-weight': 700 }, labels).textContent = '外から見た窓';
  svg('text', { x: 296, y: 38, 'font-weight': 700 }, labels).textContent = '中の断面';

  // 左: 外から見た窓
  const left = svg('g', { 'clip-path': `url(#${clipLeft})` }, root);
  svg('rect', { x: 8, y: 44, width: 186, height: 152, style: 'fill: var(--an-wall)', opacity: 0.25 }, left);
  const inside = svg('g', { 'clip-path': `url(#${clipWin})` }, left);
  svg('rect', { x: WIN.x0, y: WIN.y0, width: WIN.x1 - WIN.x0, height: WIN.y1 - WIN.y0, style: 'fill: var(--an-smoke-top)', opacity: 0.35 }, inside);
  const winFlame = svg('path', { fill: `url(#${ids.flame})` }, inside);
  const winSmoke = svg('rect', { x: WIN.x0, y: WIN.y0, width: WIN.x1 - WIN.x0, height: WIN.y1 - WIN.y0, style: 'fill: var(--an-smoke-top)' }, inside);
  svg('rect', { x: WIN.x0, y: WIN.y0, width: WIN.xm - WIN.x0, height: WIN.y1 - WIN.y0, style: 'fill: var(--an-steam-edge)', opacity: 0.35 }, left);
  svg('line', { x1: WIN.xm, x2: WIN.xm, y1: WIN.y0, y2: WIN.y1, style: 'stroke: var(--an-wall)', 'stroke-width': 3 }, left);
  svg('rect', { x: WIN.x0, y: WIN.y0, width: WIN.x1 - WIN.x0, height: WIN.y1 - WIN.y0, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3 }, left);
  const smokeOut = particlePool(svg('g', {}, left), 'fill: var(--an-smoke-top)', 4);
  const burstOut = svg('path', { d: flameD(WIN.xm - 2, WIN.x1 + 6, WIN.y0 + 18, WIN.y0 - 44), fill: `url(#${ids.flame})`, opacity: 0 }, left);
  const foOut = svg('path', { d: flameD(WIN.x0 + 20, WIN.x1 + 16, WIN.y0 + 34, 48), fill: `url(#${ids.flame})`, opacity: 0 }, left);
  const hidden = svg('text', { x: 101, y: 178, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-label)', opacity: 0 }, root);
  hidden.textContent = '炎は見えない';

  // 右: 中の断面
  svg('rect', { x: RM.x0, y: RM.yc, width: RM.x1 - RM.x0, height: RM.yf - RM.yc, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: RM.x0, y: RM.yc, width: RM.x1 - RM.x0, height: 0, fill: `url(#${ids.smoke})` }, root);
  svg('rect', { x: BED.x0, y: RM.yf - BED.h, width: BED.x1 - BED.x0, height: BED.h, rx: 3, style: 'fill: var(--an-fuel)' }, root);
  for (const it of OTHERS) svg('rect', { x: it.x0, y: RM.yf - it.h, width: it.x1 - it.x0, height: it.h, rx: 2, style: 'fill: var(--an-item)' }, root);
  const bedFlame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const ceil = svg('path', { fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const fill = svg('rect', { x: RM.x0, y: RM.yc, width: RM.x1 - RM.x0, height: RM.yf - RM.yc, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const burstIn = svg('path', { d: `M${RM.x1},${WIN.y0 + 2} C${RM.x1 + 10},${WIN.y0 - 2} ${RM.x1 + 16},${WIN.y0 - 14} ${RM.x1 + 20},${WIN.y0 - 30} C${RM.x1 + 16},${WIN.y0 - 10} ${RM.x1 + 14},${WIN.y0 + 14} ${RM.x1},${WIN.y0 + 26} Z`, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const foIn = svg('path', { d: `M${RM.x1},${WIN.y0} C${RM.x1 + 14},${WIN.y0 - 6} ${RM.x1 + 20},${WIN.y0 - 30} ${RM.x1 + 20},${WIN.y0 - 50} C${RM.x1 + 18},${WIN.y0 - 16} ${RM.x1 + 16},${WIN.y0 + 24} ${RM.x1},${WIN.y0 + 44} Z`, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  svg('path', { d: `M${RM.x1},${WIN.y0} V${RM.yc} H${RM.x0} V${RM.yf} H${RM.x1} V${WIN.y1}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const probe = svg('g', { opacity: 0 }, root);
  svg('circle', { cx: RM.x1 - 8, cy: WIN.y0 + 5, r: 3.5, fill: '#ffffff', style: 'stroke: var(--an-heat)', 'stroke-width': 1.5 }, probe);
  svg('text', { x: RM.x1 - 15, y: WIN.y0 + 10, 'text-anchor': 'end', 'font-size': 14, 'font-weight': 700, fill: '#ffffff' }, probe).textContent = '350℃超';

  // 時間の軸
  const tl = svg('g', {}, root);
  svg('line', { x1: TL.x0, x2: TL.x1, y1: TL.y, y2: TL.y, style: 'stroke: var(--an-wall)', 'stroke-width': 1.6 }, tl);
  const prog = svg('line', { x1: TL.x0, y1: TL.y, y2: TL.y, style: 'stroke: var(--an-heat)', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, tl);
  const tickText = svg('g', { 'font-size': 14, 'text-anchor': 'middle', style: 'fill: var(--an-label)' }, tl);
  for (let m = 0; m <= 8; m += 2) {
    svg('line', { x1: tx(m * 60), x2: tx(m * 60), y1: TL.y - 4, y2: TL.y + 4, style: 'stroke: var(--an-wall)', 'stroke-width': 1.4 }, tl);
    svg('text', { x: tx(m * 60), y: TL.y + 20 }, tickText).textContent = `${m}分`;
  }
  const dots = EVENTS.map(e => svg('circle', { cx: tx(e), cy: TL.y, r: 4.5, 'stroke-width': 2 }, tl));
  const cursor = svg('line', { y1: TL.y - 10, y2: TL.y + 6, style: 'stroke: var(--an-label)', 'stroke-width': 2 }, tl);
  const clock = svg('text', { x: 200, y: 260, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);
  const ff = svg('text', { x: 276, y: 260, 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  ff.textContent = '早送り';
  const line1 = svg('text', { x: 200, y: 284, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);
  const line2 = svg('text', { x: 200, y: 303, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, root);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const e = expAt(a);
    const wob = playing ? 2.5 * Math.sin(ph * 2.3) : 0;
    const burst = smooth(E_B0, E_B0 + 6, e) * (1 - smooth(E_B1 - 6, E_B1, e));
    const fo = smooth(E_FO, E_FO + 6, e);

    // 左: 窓の中の炎は、煙が増えると見えなくなる
    winFlame.setAttribute('d', flameD(WIN.x0 + 8, WIN.x0 + 64, WIN.y1 + 4, WIN.y1 - 8 - 54 * smooth(0, E_CEIL, e) + wob));
    winSmoke.setAttribute('opacity', Math.min(1, 0.12 + 0.3 * smooth(120, E_CEIL, e) + 0.6 * smooth(E_CEIL, E_HIDE, e)).toFixed(2));
    burstOut.setAttribute('opacity', burst.toFixed(2));
    foOut.setAttribute('opacity', fo.toFixed(2));
    hidden.setAttribute('opacity', (smooth(E_HIDE - 4, E_HIDE, e) * (1 - burst) * (1 - smooth(E_FO - 4, E_FO, e))).toFixed(2));

    // 右: 中の断面
    const H = RM.yf - RM.yc;
    smoke.setAttribute('height', (H * (0.06 + 0.3 * smooth(60, E_CEIL, e) + 0.4 * smooth(E_CEIL, E_HIDE, e) + 0.12 * smooth(E_HIDE, 360, e))).toFixed(1));
    const base = RM.yf - BED.h;
    const top = base - 10 - (base - 10 - RM.yc - 2) * Math.min(1, (e / E_CEIL) ** 1.6);
    bedFlame.setAttribute('d', flameD(BED.x0 - 2, BED.x1 + 2, base, Math.max(RM.yc + 2, top + wob)));
    // 天井の着火: 物の上の天井から燃え始め、天井全体へ広がる
    ceil.setAttribute('d', ceilD(RM.x0 + 2, BED.x1 + 8 + (RM.x1 - 8 - BED.x1) * smooth(E_CEIL, E_HIDE + 10, e), 13 + wob));
    ceil.setAttribute('opacity', smooth(E_CEIL - 4, E_CEIL, e).toFixed(2));
    probe.setAttribute('opacity', smooth(E_HIDE - 3, E_HIDE, e).toFixed(2));
    burstIn.setAttribute('opacity', burst.toFixed(2));
    fill.setAttribute('opacity', (0.8 * fo).toFixed(2));
    foIn.setAttribute('opacity', fo.toFixed(2));

    // 時間の軸と、いまの出来事
    prog.setAttribute('x2', tx(e).toFixed(1));
    cursor.setAttribute('x1', tx(e).toFixed(1)); cursor.setAttribute('x2', tx(e).toFixed(1));
    EVENTS.forEach((ev, i) => dots[i].setAttribute('style', `stroke: var(--an-heat); fill: var(${e >= ev ? '--an-heat' : '--an-room'})`));
    const s = Math.round(e);
    clock.textContent = `点火後 ${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`;
    ff.setAttribute('opacity', playing && e < 240 ? 1 : 0);
    const st = STATUS.find(([until]) => e < until);
    line1.textContent = a <= 0 ? '点火' : st[1];
    line2.textContent = a <= 0 ? '' : st[2];
  }

  function emitSmoke(dt) {
    const e = expAt(a);
    const rate = e < E_CEIL ? 3 + 8 * smooth(120, E_CEIL, e) : e < E_HIDE ? 28 : 34;
    acc += dt * rate;
    while (acc >= 1) {
      acc -= 1;
      smokeOut.add({ x: WIN.xm + 4 + rand() * (WIN.x1 - WIN.xm - 8), y: WIN.y0 + 3, vx: (rand() - 0.4) * 10, vy: -(22 + rand() * 16), life: 1.6 + rand() * 0.8, r: 3 + rand() * 2.5 });
    }
  }

  function frame(dt) {
    if (!playing) return false;
    a = Math.min(DUR, a + dt); ph += dt * 6;
    emitSmoke(dt);
    smokeOut.step(dt);
    draw();
    if (a >= DUR) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; a = DUR; draw();
    ctl.done(RESULT);
  }

  function reset() {
    tk.stop(); playing = false; a = 0; ph = 0; acc = 0;
    smokeOut.clear(); ctl.clear(); draw();
  }

  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }

  reset();
  return { stop: () => tk.stop() };
}
