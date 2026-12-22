// M1-L03 4-1「定義とメカニズム」の動く図(D-066)
// 炎が天井に届いて天井に沿って広がると、区画の下部への放射が大きく増える [S-034 p.97]。周囲からの放射が増えると熱分解が増え、
// 炎が大きくなり、温度が上がって放射がさらに増える(正のフィードバック)[S-034 pp.95-96]。内装が燃えると天井下の火炎が速く広がる
// [S-034 p.95]。煙層はその直前に着火することが多い [S-034 p.97]。終わると換気支配になり、未燃ガスが開口の外で燃える [S-034 p.88]。
// 時間の目盛りと数値は出さない。2つの場合の速さの差は決めて描いたもので、測った差ではない。
import { svg, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, heatArrow, flameD, particlePool, smooth, rng, uid } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'plain', label: '天井が燃えにくい内装',
    result: '炎が天井に届いて天井の下を広がると、下への放射が大きく増え、離れた物も熱分解を始める。熱分解が増えると炎が大きくなり、温度が上がって放射がさらに増える。この正のフィードバックで、区画内の物の表面がすべて燃える状態へ急に移る。その後は換気支配になり、開口から火炎が噴き出す。' },
  { key: 'lining', label: '天井が燃える内装',
    result: '天井の内装が燃えると、天井の下の火炎が速く広がり、下への放射が一気に増える。この過程はフラッシュオーバーの直前に起きることが多い。煙層もその直前に着火することが多い。' },
];

// 部屋の断面(上)と、フィードバックの輪(下)の座標
const R = { x0: 20, x1: 364, yc: 10, yf: 160 };
const DOOR = 72;                                   // 右の壁の開口の上端(床まで開いている)
const SOFA = { x0: 34, x1: 96, h: 20 };            // はじめに燃えている物
const ITEMS = [{ x0: 134, x1: 162, h: 28 }, { x0: 196, x1: 248, h: 18 }, { x0: 284, x1: 314, h: 46 }];
const AX = [112, 148, 184, 222, 262, 299, 336];    // 放射の矢印の位置
const AY0 = 92;                                    // 矢印の始まり(煙層の下)
const FRONT0 = 70, FRONT1 = R.x1 - 6;              // 天井の下の炎の先が進む範囲
const ROLL = [[122, 58], [176, 44], [232, 62], [288, 46], [334, 60]]; // 煙層の中の炎(ロールオーバー)

// 場合ごとの時間(再生の秒)。reach: 炎が天井に届く / spread: 天井の下を端まで広がるのにかかる / ro: 煙層の中の炎 / fo: フラッシュオーバー
const TIME = {
  plain: { reach: 3.2, spread: 3.0, ro: 6.8, fo: 8.4, end: 10.4, th: 15 },
  lining: { reach: 3.2, spread: 1.1, ro: 4.9, fo: 5.9, end: 7.9, th: 22 },
};

const BOX = [
  { x: 20, y: 196, text: '炎が大きくなる' },
  { x: 214, y: 196, text: '温度が上がる' },
  { x: 214, y: 274, text: '下への放射が増える' },
  { x: 20, y: 274, text: '熱分解が増える' },
];
const BW = 166, BH = 34;
const LINKS = [[188, 213, 211, 213], [297, 232, 297, 271], [212, 291, 189, 291], [103, 272, 103, 233]]; // i 番の箱から次の箱へ

const clamp01 = x => Math.max(0, Math.min(1, x));
const groundAt = x => {
  for (const it of [SOFA, ...ITEMS]) if (x >= it.x0 - 2 && x <= it.x1 + 2) return R.yf - it.h;
  return R.yf;
};

/** 天井の下を広がる炎(xl から xr まで、厚さ th) */
function ceilD(xl, xr, th) {
  const y = R.yc + 2, w = Math.max(12, xr - xl);
  return `M${xl},${y} H${xl + w} C${xl + w * 0.94},${y + th * 0.5} ${xl + w * 0.8},${y + th * 0.8} ${xl + w * 0.65},${y + th * 0.7}`
    + ` C${xl + w * 0.45},${y + th * 1.05} ${xl + w * 0.2},${y + th * 1.1} ${xl},${y + th * 1.3} Z`;
}

/** 煙層の中を走る横長の炎 */
const rollD = (x, y) => `M${x - 22},${y} C${x - 10},${y - 9} ${x + 6},${y - 7} ${x + 22},${y - 1} C${x + 8},${y + 5} ${x - 8},${y + 6} ${x - 22},${y} Z`;

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'plain', t = 0, playing = false, ph = 0, phase = 0;
  const rand = rng(31);
  const acc = ITEMS.map(() => 0); // 物ごとの、熱分解のガスの粒を出すための端数

  caseButtons(stage, '天井の内装', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 318',
    title: 'フラッシュオーバーに至る正のフィードバックの模式図',
    desc: '上に部屋の断面、下に「炎が大きくなる」「温度が上がる」「下への放射が増える」「熱分解が増える」の4つの箱をつないだ輪を描く。炎が天井に届いて天井の下を広がると、下への放射の矢印が増え、離れた物から熱分解のガスが出始める。輪は回るほど速くなる。煙層の中に炎が走ったあと、部屋全体が炎になり、開口から火炎が噴き出す。天井の内装が燃える場合は、天井の下の炎が速く広がる。',
  });
  const ids = defs(root);
  const mk = uid('an-loop');
  const m = svg('marker', { id: mk, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, root.querySelector('defs'));
  svg('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill: var(--an-wall)' }, m);
  const mkh = uid('an-loop-h');
  const mh = svg('marker', { id: mkh, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, root.querySelector('defs'));
  svg('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill: var(--an-heat)' }, mh);

  // 部屋
  svg('rect', { x: R.x0, y: R.yc, width: R.x1 - R.x0, height: R.yf - R.yc, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: R.x0, y: R.yc, width: R.x1 - R.x0, height: 0, fill: `url(#${ids.smoke})` }, root);
  const lining = svg('rect', { x: R.x0 + 2, y: R.yc + 2, width: R.x1 - R.x0 - 4, height: 4, style: 'fill: var(--an-fuel)' }, root);
  svg('rect', { x: SOFA.x0, y: R.yf - SOFA.h, width: SOFA.x1 - SOFA.x0, height: SOFA.h, rx: 5, style: 'fill: var(--an-fuel)' }, root);
  for (const it of ITEMS) svg('rect', { x: it.x0, y: R.yf - it.h, width: it.x1 - it.x0, height: it.h, rx: 3, style: 'fill: var(--an-item)' }, root);
  const gas = particlePool(svg('g', {}, root), 'fill: var(--an-wall)', 2.6);
  const arrows = AX.map(x => ({ x, el: heatArrow(root, x, AY0, groundAt(x) - 3, ids.heat), ta: 0 }));
  const radLabel = svg('text', { x: 190, y: 116, 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-heat)' }, root);
  radLabel.textContent = '放射';
  const sofaFlame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const ceilFlame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const rolls = ROLL.map(([x, y]) => svg('path', { d: rollD(x, y), fill: `url(#${ids.flame})`, opacity: 0 }, root));
  const itemFlames = ITEMS.map(it => svg('path', { d: flameD(it.x0 - 3, it.x1 + 3, R.yf - it.h, Math.max(R.yc + 30, R.yf - it.h - 44)), fill: `url(#${ids.flame})`, opacity: 0 }, root));
  const fill = svg('rect', { x: R.x0, y: R.yc, width: R.x1 - R.x0, height: R.yf - R.yc, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const outFlame = svg('path', { d: `M${R.x1},${DOOR + 4} C${R.x1 + 18},${DOOR - 2} ${R.x1 + 22},${DOOR - 24} ${R.x1 + 34},${DOOR - 40} C${R.x1 + 30},${DOOR - 16} ${R.x1 + 26},${DOOR + 10} ${R.x1},${DOOR + 30} Z`, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  svg('path', { d: `M${R.x1},${DOOR} V${R.yc} H${R.x0} V${R.yf} H${R.x1}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const nowText = svg('text', { x: 192, y: 182, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);

  // フィードバックの輪
  const loop = svg('g', {}, root);
  const boxes = BOX.map(b => {
    const r = svg('rect', { x: b.x, y: b.y, width: BW, height: BH, rx: 8, style: 'fill: var(--an-room)' }, loop);
    svg('text', { x: b.x + BW / 2, y: b.y + 22, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, loop).textContent = b.text;
    return r;
  });
  const links = LINKS.map(([x1, y1, x2, y2]) => svg('line', { x1, y1, x2, y2, 'stroke-width': 2 }, loop));
  const center = svg('text', { x: 200, y: 258, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-label)' }, loop);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function drawStatic() {
    const T = TIME[key];
    lining.setAttribute('opacity', key === 'lining' ? 1 : 0);
    for (const a of arrows) a.ta = T.reach + T.spread * clamp01((a.x - FRONT0) / (FRONT1 - FRONT0)) + 0.15;
  }

  function status() {
    const T = TIME[key];
    if (t < 0.15) return '着火';
    if (t < T.reach) return '炎が大きくなり、煙層ができる';
    if (t < T.reach + Math.max(0.5, T.spread * 0.35)) return key === 'lining' ? '天井の内装に着火し、炎が天井の下を速く広がる' : '炎が天井に届き、天井の下を広がる';
    if (t < T.ro) return '下への放射が増え、離れた物も熱分解を始める';
    if (t < T.fo) return '煙層の中を炎が走る(ロールオーバー)';
    if (t < T.fo + 0.8) return 'フラッシュオーバー: 物の表面がすべて燃える';
    return '換気支配: 未燃ガスが開口の外で燃える';
  }

  function draw() {
    const T = TIME[key];
    const L = smooth(T.reach, T.fo, t);
    const wob = playing ? 3 * Math.sin(ph * 2.3) : 0;
    const H = R.yf - R.yc;
    smoke.setAttribute('height', (H * (0.08 + 0.37 * smooth(0, T.reach + 0.6, t) + 0.05 * L)).toFixed(1));

    // はじめに燃えている物の炎: 天井に届いたあとは、熱分解が増えて太くなる
    const base = R.yf - SOFA.h;
    const top = t < T.reach ? base - (14 + (base - R.yc - 16) * (t / T.reach) ** 1.5) : R.yc + 2;
    const grow = 12 * L;
    sofaFlame.setAttribute('d', flameD(SOFA.x0 - 4 - grow, SOFA.x1 + 4 + grow, base, Math.max(R.yc + 2, top + wob)));

    // 天井の下を広がる炎
    if (t >= T.reach) {
      const xr = FRONT0 + (FRONT1 - FRONT0) * clamp01((t - T.reach) / T.spread);
      ceilFlame.setAttribute('d', ceilD(SOFA.x0 + 4, xr, T.th * (0.6 + 0.4 * L) + wob));
      ceilFlame.setAttribute('opacity', 1);
    } else ceilFlame.setAttribute('opacity', 0);

    // 下への放射
    const fade = 1 - smooth(T.fo, T.fo + 0.4, t);
    for (const a of arrows) {
      a.el.setAttribute('opacity', (smooth(a.ta, a.ta + 0.5, t) * fade).toFixed(2));
      a.el.setAttribute('stroke-dashoffset', (-ph * (4 + 10 * L)).toFixed(1));
    }
    radLabel.setAttribute('opacity', (smooth(arrows[2].ta, arrows[2].ta + 0.5, t) * fade).toFixed(2));

    // 煙層の中の炎、フラッシュオーバー、開口の外の炎
    const ro = smooth(T.ro, T.ro + 0.4, t) * (1 - smooth(T.fo + 0.2, T.fo + 0.6, t));
    rolls.forEach((el, i) => el.setAttribute('opacity', (ro * (playing ? 0.55 + 0.45 * Math.sin(ph * 1.9 + i * 1.7) : 0.8)).toFixed(2)));
    const foK = smooth(T.fo - 0.15, T.fo + 0.35, t);
    itemFlames.forEach(el => el.setAttribute('opacity', foK.toFixed(2)));
    fill.setAttribute('opacity', (0.8 * smooth(T.fo, T.fo + 0.5, t)).toFixed(2));
    outFlame.setAttribute('opacity', smooth(T.fo + 0.3, T.fo + 0.8, t).toFixed(2));
    nowText.textContent = status();

    // 輪: いまの箱と、そこから出る矢印を強調する。フラッシュオーバーのあとは止める
    const after = t >= T.fo;
    const k = Math.floor(phase) % 4;
    boxes.forEach((r, i) => {
      const on = after || i === k;
      r.setAttribute('style', `fill: var(--an-room); stroke: var(${on ? '--an-heat' : '--an-wall'})`);
      r.setAttribute('stroke-width', on ? 3 : 1.6);
      r.setAttribute('opacity', after ? 0.6 : 1);
    });
    links.forEach((l, i) => {
      const on = !after && i === k;
      l.setAttribute('style', `stroke: var(${on ? '--an-heat' : '--an-wall'})`);
      l.setAttribute('marker-end', `url(#${on ? mkh : mk})`);
    });
    center.textContent = after ? '換気支配へ' : '正のフィードバック';
  }

  function emitGas(dt) {
    const T = TIME[key];
    if (t >= T.fo) { gas.clear(); return; }
    const L = smooth(T.reach, T.fo, t);
    ITEMS.forEach((it, i) => {
      const start = T.reach + T.spread * clamp01(((it.x0 + it.x1) / 2 - FRONT0) / (FRONT1 - FRONT0)) + 0.65;
      if (t < start) return;
      acc[i] += dt * (5 + 20 * L);
      while (acc[i] >= 1) {
        acc[i] -= 1;
        gas.add({ x: it.x0 + rand() * (it.x1 - it.x0), y: R.yf - it.h - 2, vx: (rand() - 0.5) * 6, vy: -(16 + rand() * 12), life: 1.1 + rand() * 0.6 });
      }
    });
  }

  function frame(dt) {
    if (!playing) return false;
    const T = TIME[key];
    t = Math.min(T.end, t + dt); ph += dt * 6;
    if (t < T.fo) phase += dt * (0.7 + 4.5 * smooth(T.reach, T.fo, t));
    emitGas(dt);
    gas.step(dt);
    draw();
    if (t >= T.end) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = TIME[key].end; gas.clear(); draw();
    ctl.done(CASES.find(c => c.key === key).result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; ph = 0; phase = 0;
    gas.clear(); acc.fill(0);
    ctl.clear(); drawStatic(); draw();
  }

  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }

  reset();
  return { stop: () => tk.stop() };
}
