// M2-L01 4-1「水はどれだけ熱を奪えるか」の動く図(D-066)
// 1 L の水: 米国の教本の計算(温める分 1,200 Btu、蒸発の分 8,083 Btu)[S-656 p.132] の比で棒を描き、一定の速さで熱を加える。
// 筒先の水: 全部が蒸発した場合の MW(換算は本ノートの計算)と、共同住宅の住戸の火災 2〜5 MW [S-034 p.42] を同じ目盛りで比べる。
// 実際に吸えた熱の値は本文にないので、棒では描かない(「消火に役立つのは、かけた水の5〜10%という見積もり」[S-008 p.5] に合わせ、残りが床へ流れる様子を絵で示す)。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth } from './lib.js';

export const SHOWS = ['1 L', '20℃', '2.6 MJ', '約6倍', '230 L', '約10 MW', '380 L', '約16 MW', '2〜5 MW'];

const CASES = [
  { key: 'litre', label: '1 L の水', dur: 9.2,
    result: '沸点の水を蒸気に変える熱は、同じ量の水を沸点まで温める熱の約6倍である。1 Lの水が全部蒸気になると、約2.6 MJを吸う。水は、蒸発したときに最も多くの熱を奪う。' },
  { key: 'nozzle', label: '筒先の水と住戸の火災', dur: 9.6,
    result: '全部が蒸発すれば、毎分約380 Lで約16 MW、毎分230 Lで約10 MWを吸える。共同住宅の住戸の火災は2〜5 MW程度である。実際には、かけた水のうち消火に役立つのは5〜10%という見積もりがある。全部が蒸発すれば足りる量でも、水が熱を受け取る場所に届かなければ効かない(本ノートの整理)。火を消すのに要る流量は M2-L03 で扱う。' },
];

const WARM = 1200, EVAP = 8083, TOTAL = WARM + EVAP;       // 1ガロンあたりの Btu(比だけを使う)
const BAR = { x0: 20, x1: 380, y: 186, h: 26 };
const HEAT_T = 8.2;                                         // 1 L に熱を加える時間(見た目の秒)
const MW = { x0: 92, k: 17.5 };                             // 1 MW あたりの長さ
const ROWS = [146, 174, 202];

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'litre', t = 0, playing = false, ph = 0, acc = 0, r = rng(5);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '比べるもの', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 272',
    title: '水が奪える熱の模式図',
    desc: '1つめは、1 Lの水に熱を加え続ける図。沸点まで温める熱の棒は短く、蒸発させる熱の棒はその約6倍の長さになる。2つめは、筒先の水が全部蒸発した場合に吸える熱を、共同住宅の住戸の火災の発熱速度と同じ目盛りで比べる図。毎分380 Lで約16 MW、230 Lで約10 MW、火災は2〜5 MW。実際には、消火に役立つのはかけた水の5〜10%という見積もりがあり、残りが床を流れる様子で描く。',
  });
  const ids = defs(root);
  const T = (parent, attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const steamStyle = 'fill: var(--an-steam); stroke: var(--an-steam-edge); stroke-width: 0.8';

  // ---- 1 L の水 ----
  const gL = svg('g', {}, root);
  const P = { x0: 40, x1: 124, y0: 44, y1: 124 };           // 鍋
  const water = svg('rect', { x: P.x0 + 3, width: P.x1 - P.x0 - 6, style: 'fill: var(--an-water)', opacity: 0.75 }, gL);
  svg('path', { d: `M${P.x0},${P.y0} V${P.y1} H${P.x1} V${P.y0}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, gL);
  const burner = svg('path', { fill: `url(#${ids.flame})` }, gL);
  const steamL = particlePool(svg('g', {}, gL), steamStyle, 5);
  const state = T(gL, { x: 150, y: 76, 'font-size': 18, 'font-weight': 700 });
  const sub = T(gL, { x: 150, y: 100 });
  T(gL, { x: 150, y: 52 }, '水 1 L に、同じ強さで熱を加える');
  const wPx = (BAR.x1 - BAR.x0) * WARM / TOTAL;
  svg('rect', { x: BAR.x0, y: BAR.y, width: BAR.x1 - BAR.x0, height: BAR.h, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.5 }, gL);
  const bWarm = svg('rect', { x: BAR.x0, y: BAR.y, width: 0, height: BAR.h, style: 'fill: var(--an-water)' }, gL);
  const bEvap = svg('rect', { x: BAR.x0 + wPx, y: BAR.y, width: 0, height: BAR.h, style: 'fill: var(--an-heat)' }, gL);
  svg('line', { x1: BAR.x0 + wPx, x2: BAR.x0 + wPx, y1: BAR.y - 4, y2: BAR.y + BAR.h + 4, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, gL);
  T(gL, { x: BAR.x0 + wPx / 2, y: BAR.y - 8, 'text-anchor': 'middle' }, '温める');
  T(gL, { x: BAR.x0 + wPx + (BAR.x1 - BAR.x0 - wPx) / 2, y: BAR.y - 8, 'text-anchor': 'middle' }, '蒸発させる(温める熱の約6倍)');

  // ---- 筒先の水と住戸の火災 ----
  const gN = svg('g', {}, root), FLOOR = 116;
  svg('rect', { x: 20, y: 12, width: 360, height: FLOOR - 12, style: 'fill: var(--an-room)' }, gN);
  const pool = svg('path', { style: 'fill: var(--an-water)', opacity: 0.8 }, gN);
  svg('rect', { x: 300, y: FLOOR - 16, width: 56, height: 16, rx: 4, style: 'fill: var(--an-fuel)' }, gN);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, gN);
  const dropsG = svg('g', {}, gN), steamN = particlePool(svg('g', {}, gN), steamStyle, 5);
  const drops = particlePool(dropsG, 'fill: var(--an-water)', 2.4);
  svg('path', { d: `M20,12 H380 V${FLOOR} H20`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, gN);
  svg('path', { d: 'M22,74 H52', style: 'stroke: var(--an-hose)', 'stroke-width': 6, 'stroke-linecap': 'round' }, gN);
  svg('path', { d: 'M50,68 L70,64 V80 L50,78 Z', style: 'fill: var(--an-crew)' }, gN);
  T(gN, { x: 28, y: 58 }, '筒先');
  const runoff = T(gN, { x: 180, y: 104, 'text-anchor': 'middle', 'font-weight': 700 }, '役立たなかった水');
  const row = (y, name) => T(gN, { x: 88, y: y + 14, 'text-anchor': 'end' }, name);
  row(ROWS[0], '住戸の火災'); row(ROWS[1], '毎分230 L'); row(ROWS[2], '毎分380 L');
  svg('line', { x1: MW.x0, x2: MW.x0, y1: ROWS[0] - 5, y2: ROWS[2] + 24, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, gN);
  const fire2 = svg('rect', { x: MW.x0, y: ROWS[0], height: 18, width: 0, style: 'fill: var(--an-heat)' }, gN);
  const fire5 = svg('rect', { x: MW.x0 + 2 * MW.k, y: ROWS[0], height: 18, width: 0, style: 'fill: var(--an-heat)', opacity: 0.5 }, gN);
  const fireText = T(gN, { x: MW.x0 + 5 * MW.k + 6, y: ROWS[0] + 14, 'font-weight': 700 }, '2〜5 MW 程度');
  // 「全部が蒸発すれば」の値は、実際の値ではないので破線の枠で描く
  const pot = [[ROWS[1], 10, '全部蒸発で 約10 MW'], [ROWS[2], 16, '全部蒸発で 約16 MW']].map(([y, v, text]) => ({
    v, bar: svg('rect', { x: MW.x0, y, height: 18, width: 0, style: 'fill: var(--an-water); fill-opacity: .22; stroke: var(--an-water)', 'stroke-width': 1.5, 'stroke-dasharray': '5 3' }, gN),
    text: T(gN, { x: MW.x0 + 8, y: y + 14, 'font-weight': 700 }, text),
  }));
  const line1 = T(root, { x: 200, y: 244, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T(root, { x: 200, y: 263, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function drawLitre() {
    const q = Math.max(0, Math.min(1, (t - 0.4) / HEAT_T)) * TOTAL, w = Math.min(1, q / WARM), e = Math.max(0, (q - WARM) / EVAP);
    bWarm.setAttribute('width', (wPx * w).toFixed(1)); bEvap.setAttribute('width', ((BAR.x1 - BAR.x0 - wPx) * e).toFixed(1));
    const h = 58 * (1 - e);
    water.setAttribute('y', (P.y1 - 2 - h).toFixed(1)); water.setAttribute('height', h.toFixed(1));
    burner.setAttribute('d', e < 1 ? flameD(58, 106, 156, 131 - (playing ? 1.5 * Math.sin(ph * 2.3) : 0)) : '');
    state.textContent = t <= 0 ? '20℃ の水' : w < 1 ? '温まっていく' : e < 1 ? '蒸発していく' : '全部が蒸気になった';
    sub.textContent = t <= 0 ? '' : w < 1 ? '沸点まで温める' : e < 1 ? '沸点のまま、熱を吸い続ける' : '合わせて 約2.6 MJ を吸った';
    line1.textContent = t <= 0 ? '温める熱と、蒸発させる熱を比べる' : w < 1 ? '温める分は、すぐ終わる' : e < 1 ? '蒸発に、ずっと多くの熱が要る' : '蒸発したときに、最も多くの熱を奪う';
    line2.textContent = '';
  }
  function drawNozzle() {
    const a = smooth(0.2, 1.4, t), b = smooth(1.8, 4.4, t), run = smooth(5, 8, t), wob = playing ? Math.sin(ph * 2.3) : 0;
    fire2.setAttribute('width', (2 * MW.k * Math.min(1, a * 2.5)).toFixed(1)); fire5.setAttribute('width', (3 * MW.k * Math.max(0, (a - 0.4) / 0.6)).toFixed(1));
    fireText.setAttribute('opacity', a >= 1 ? 1 : 0);
    for (const p of pot) { p.bar.setAttribute('width', (p.v * MW.k * b).toFixed(1)); p.text.setAttribute('opacity', b >= 0.98 ? 1 : 0); }
    flame.setAttribute('d', flameD(298, 358, FLOOR - 16, 48 - 2 * wob));
    pool.setAttribute('d', run > 0 ? `M300,${FLOOR - 2} H${(296 - 262 * run).toFixed(1)} Q${(292 - 262 * run).toFixed(1)},${FLOOR - 7} ${(306 - 262 * run).toFixed(1)},${FLOOR - 8} H300 Z` : '');
    runoff.setAttribute('opacity', smooth(0.4, 0.8, run).toFixed(2));
    line1.textContent = t <= 0 ? '筒先の水が吸える熱と、火災の熱を比べる' : t < 1.8 ? '住戸の火災が出す熱' : t < 5 ? '水が全部蒸発すれば、火災の熱より大きい' : '消火に役立つのは、かけた水の5〜10%という見積もり';
    line2.textContent = t < 7 ? '' : '熱を受け取る場所に、水を届かせる';
  }
  function draw() {
    gL.setAttribute('display', key === 'litre' ? 'inline' : 'none'); gN.setAttribute('display', key === 'nozzle' ? 'inline' : 'none');
    if (key === 'litre') drawLitre(); else drawNozzle();
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6; acc += dt;
    if (key === 'litre') {
      const boil = (t - 0.4) / HEAT_T > WARM / TOTAL && t < 0.4 + HEAT_T;
      while (acc > 0.09) { acc -= 0.09; if (boil) steamL.add({ x: P.x0 + 14 + r() * 56, y: P.y1 - 8 - 50 * (1 - t / 9), vx: (r() - 0.5) * 10, vy: -42 - r() * 14, life: 1.5, r: 3.5 + r() * 3 }); }
      steamL.step(dt);
    } else {
      const on = t > 4.6 && t < 8.8;
      while (acc > 0.035) {
        acc -= 0.035;
        if (on) drops.add({ x: 72, y: 71 + r() * 4, vx: 330 + r() * 40, vy: -14 + r() * 24, life: 5, wet: r() < 0.12, hit: false });
      }
      drops.step(dt, p => {
        if (!p.hit && p.x > 292 + (p.y % 7)) {
          p.hit = true;
          if (p.wet) { p.life = 0; steamN.add({ x: p.x, y: p.y, vx: (r() - 0.5) * 16, vy: -34, life: 1.1, r: 4 + r() * 3 }); }   // 蒸発する粒は少しだけ(割合は決めて描いた)
          else { p.vx = 0; p.vy = 90; }
        }
        if (p.hit && p.y >= FLOOR - 6) { p.y = FLOOR - 5; p.vy = 0; p.vx = -110; if (p.x < 40) p.life = Math.min(p.life, p.age + 0.2); }
      });
      steamN.step(dt);
    }
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  const clearAll = () => { steamL.clear(); steamN.clear(); drops.clear(); };
  function finish() { playing = false; t = cur().dur; clearAll(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; r = rng(5); clearAll(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
