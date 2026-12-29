// M1-L04 4-1「開口のあとの急変」の動く図(D-066)
// 3つの場合を部屋の断面で動かす模式図。
//  ・くん焼の部屋の窓を開ける: 東京消防庁の1995年の実大実験(共同住宅の住戸・2DK)[S-183 pp.32, 34-35]
//  ・煙が熱い部屋の扉を開ける: 開口での自然着火 [S-034 pp.121-122] と、炎が区画の中へ戻る経過 [S-040 p.5]
//  ・燃え出したら扉を閉める: 酸素が尽きて炎が消える [S-034 pp.121-122]
// 時間の目盛りは付けない。約3分40秒は実験の値として文に出すだけ。開口の煙の温度が上がる時機は決めて描いた。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth } from './lib.js';

export const SHOWS = ['2DK', '100〜200℃', '200℃', '600〜700℃', '10〜20秒', '約3分40秒', '500〜600℃'];

const CASES = [
  { key: 'smolder', label: 'くん焼の部屋の窓を開ける', dur: 10.4,
    result: '1995年の実大実験(共同住宅の住戸・2DK)では、くん焼の後に窓を開けてから約3分40秒で出火室がフラッシュオーバーした。報告は、くん焼の間に室内の物が100〜200℃に温められていたため、天井に着火してから一気に燃え広がったと考えている。開口から出る煙は10〜20秒で200℃から600〜700℃に上がった。報告は、出てくる煙が熱くなくても開口の前にいるのは非常に危険だとしている。' },
  { key: 'hot', label: '煙が熱い部屋の扉を開ける', dur: 8.0,
    result: '煙が500〜600℃を超えていると、開口で空気と混ざったところで自ら着火し、区画の外で燃える。英国の指針は、煙が十分に熱ければ自然着火して、炎が新鮮な空気と一緒に区画の中へ戻り、急速な火災の成長になるが、必ずしもバックドラフトではないと説明している。' },
  { key: 'close', label: '燃え出したら扉を閉める', dur: 6.8,
    result: '開口で燃え出したのを見て扉を閉めると、酸素が尽きて炎は消える。' },
];

// 部屋の断面(SVG の座標)。右の壁に開口、外は x > X1
const X0 = 20, X1 = 300, YC = 32, YF = 206;
const OPEN = { smolder: { y0: 84, y1: 146, yn: 122 }, hot: { y0: 96, y1: YF, yn: 150 }, close: { y0: 96, y1: YF, yn: 150 } };
const SOFA = { x0: 36, x1: 100, h: 22 };
const ITEMS = [{ x0: 140, x1: 186, h: 20 }, { x0: 222, x1: 250, h: 52 }];
const BASE = YF - SOFA.h;
// 開口から出る煙の温度の目盛り(0〜800℃)
const G = { x0: 124, x1: 384, y: 274, max: 800 };
const gx = v => G.x0 + (G.x1 - G.x0) * (v / G.max);

const TITLE = { smolder: '1995年の実大実験: 共同住宅の住戸(2DK)', hot: '煙が500〜600℃を超えている部屋', close: '煙が500〜600℃を超えている部屋' };
const INIT = {
  smolder: ['酸欠でくん焼になった部屋(炎はない)', '室内の物は100〜200℃に温められている'],
  hot: ['換気支配の部屋。扉は閉まっている', '煙は500〜600℃を超えている'],
  close: ['換気支配の部屋。扉は閉まっている', '煙は500〜600℃を超えている'],
};
// [この時刻まで, 1行目, 2行目]
const STATUS = {
  smolder: [
    [0.8, '窓を開ける', ''],
    [3.4, '上から煙が出て、下から空気が入る', ''],
    [6.2, '空気が入り、火が再び育つ', '拡散火炎なので静かに進むことが多い'],
    [7.0, '炎が天井に届き、天井に着火', ''],
    [8.6, '温められていた物へ一気に燃え広がる', '開口の煙は10〜20秒で200℃→600〜700℃'],
    [Infinity, '窓を開けてから約3分40秒でフラッシュオーバー', '(実験の1回目の値)'],
  ],
  hot: [
    [0.8, '扉を開ける', ''],
    [2.0, '上から煙が出て、下から空気が入る', ''],
    [3.4, '開口で煙が空気と混ざり、自ら着火する', '区画の外で燃える'],
    [5.2, '炎が新鮮な空気と一緒に区画の中へ戻る', ''],
    [Infinity, '急速な火災の成長になる', '必ずしもバックドラフトではない'],
  ],
  close: [
    [0.8, '扉を開ける', ''],
    [2.0, '上から煙が出て、下から空気が入る', ''],
    [3.4, '開口で煙が空気と混ざり、自ら着火する', '区画の外で燃える'],
    [4.2, '燃え出したのを見て扉を閉める', ''],
    [Infinity, '酸素が尽きて炎は消える', ''],
  ],
};

// 開口から外へ出る舌の形の炎(開口の y0〜y1 から、右上へ len・rise)
const outD = (y0, y1, len, rise) =>
  `M${X1},${y1} C${X1 + len * 0.5},${y1 - 3} ${X1 + len * 0.9},${y0 + (y1 - y0) * 0.2} ${X1 + len},${y0 - rise}`
  + ` C${X1 + len * 0.55},${y0 - rise * 0.25} ${X1 + len * 0.3},${y0 - 2} ${X1},${y0} Z`;
// 天井の下を、ソファの上から右へ広がる炎
const ceilD = (xr, th) => {
  const xl = X0 + 2, w = Math.max(12, xr - xl), y = YC + 2;
  return `M${xl},${y} H${xl + w} C${xl + w * 0.96},${y + th * 0.5} ${xl + w * 0.85},${y + th * 0.8} ${xl + w * 0.7},${y + th * 0.7}`
    + ` C${xl + w * 0.45},${y + th * 1.05} ${xl + w * 0.2},${y + th * 1.1} ${xl},${y + th * 1.3} Z`;
};
// 煙層の下面に沿って、開口から中へ戻る炎
const backD = (yb, len) =>
  `M${X1},${yb - 18} C${X1 - len * 0.4},${yb - 16} ${X1 - len * 0.8},${yb - 9} ${X1 - len},${yb - 2}`
  + ` C${X1 - len * 0.7},${yb + 4} ${X1 - len * 0.3},${yb + 5} ${X1},${yb + 7} Z`;

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'smolder', t = 0, playing = false, ph = 0, emitS = 0, emitA = 0, r = rng(11);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '開口のあとの経過', CASES, key, k => { key = k; build(); reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 312',
    title: '開口のあとの急変の模式図',
    desc: '右の壁に開口がある部屋の断面と、開口から出る煙の温度の目盛り。くん焼の部屋の窓を開けると、空気が入って火が再び育ち、天井に着火してから温められていた物へ一気に燃え広がり、フラッシュオーバーになる。開口から出る煙は短い時間で200℃から600〜700℃に上がる。煙が500〜600℃を超えている部屋の扉を開けると、開口で煙が空気と混ざって自ら着火し、炎が区画の中へ戻って急速に成長する。燃え出したところで扉を閉めると、酸素が尽きて炎は消える。',
  });
  const ids = defs(root);
  const title = svg('text', { x: 200, y: 20, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);

  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: X0, y: YC, width: X1 - X0, height: 0, fill: `url(#${ids.smoke})` }, root);
  svg('rect', { x: SOFA.x0, y: BASE, width: SOFA.x1 - SOFA.x0, height: SOFA.h, rx: 5, style: 'fill: var(--an-fuel)' }, root);
  for (const it of ITEMS) svg('rect', { x: it.x0, y: YF - it.h, width: it.x1 - it.x0, height: it.h, rx: 2, style: 'fill: var(--an-item)' }, root);
  const glow = svg('ellipse', { cx: (SOFA.x0 + SOFA.x1) / 2, cy: BASE, rx: 22, ry: 4, fill: '#f08c00' }, root);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const itemFlames = ITEMS.map(() => svg('path', { fill: `url(#${ids.flame})`, opacity: 0 }, root));
  const ceil = svg('path', { fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const back = svg('path', { fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const fill = svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const smokeP = particlePool(svg('g', {}, root), 'fill: var(--an-smoke-top)', 3.2);
  const airP = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2.4);
  const outFlame = svg('path', { fill: `url(#${ids.flame})`, opacity: 0 }, root);
  // 壁と開口(場合ごとに作り直す)
  const wallG = svg('g', {}, root);
  let pane = null, openText = null;

  const line1 = svg('text', { x: 200, y: 241, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);
  const line2 = svg('text', { x: 200, y: 260, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  // 開口から出る煙の温度
  const gauge = svg('g', {}, root);
  svg('text', { x: X0, y: G.y + 8, 'font-size': 14, style: 'fill: var(--an-label)' }, gauge).textContent = '開口から出る煙';
  svg('rect', { x: G.x0, y: G.y, width: G.x1 - G.x0, height: 9, rx: 4.5, style: 'fill: var(--an-wall)', opacity: 0.25 }, gauge);
  const marksG = svg('g', {}, gauge);
  const merc = svg('rect', { x: G.x0, y: G.y + 1.5, height: 6, rx: 3, style: 'fill: var(--an-crew)' }, gauge);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 場合ごとの開口・目盛りの印
  function build() {
    const o = OPEN[key];
    wallG.replaceChildren();
    svg('path', { d: `M${X1},${o.y0} V${YC} H${X0} V${YF} H${X1} V${o.y1}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, wallG);
    if (o.y1 >= YF) svg('line', { x1: X1, x2: 396, y1: YF, y2: YF, style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, wallG);
    pane = svg('rect', { x: X1 - 3, y: o.y0, width: 6, height: o.y1 - o.y0, style: 'fill: var(--an-wall)' }, wallG);
    openText = svg('text', { x: X1 + 8, y: key === 'smolder' ? o.y1 + 18 : YF + 16, 'font-size': 14, style: 'fill: var(--an-label)' }, wallG);
    marksG.replaceChildren();
    const band = (a, b, text) => {
      svg('rect', { x: gx(a), y: G.y - 3, width: gx(b) - gx(a), height: 15, style: 'fill: var(--an-heat)', opacity: 0.3 }, marksG);
      svg('text', { x: (gx(a) + gx(b)) / 2, y: G.y + 28, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, marksG).textContent = text;
    };
    if (key === 'smolder') {
      svg('line', { x1: gx(200), x2: gx(200), y1: G.y - 4, y2: G.y + 13, style: 'stroke: var(--an-label)', 'stroke-width': 2 }, marksG);
      svg('text', { x: gx(200), y: G.y + 28, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, marksG).textContent = '200℃';
      band(600, 700, '600〜700℃');
    } else {
      band(500, 600, '500〜600℃');
    }
  }

  // t 秒の状態
  function state() {
    const o = OPEN[key];
    if (key === 'smolder') {
      const open = smooth(0, 0.8, t);
      return {
        open, flow: open > 0.5 ? 1 : 0,
        yb: 176 - 48 * smooth(0.8, 3.4, t),
        fire: smooth(1.8, 6.2, t), glow: 1 - smooth(2.4, 4, t),
        ceil: smooth(6.2, 7.8, t), items: smooth(7.4, 8.2, t), full: smooth(8.4, 9.2, t),
        out: smooth(8.4, 9.0, t), back: 0,
        temp: 200 * smooth(0.8, 1.6, t) + 450 * smooth(7.0, 8.4, t), yn: o.yn,
      };
    }
    const closing = key === 'close' ? smooth(3.4, 4.2, t) : 0;
    const open = smooth(0, 0.8, t) * (1 - closing);
    const ign = smooth(2.0, 2.8, t) * (key === 'close' ? 1 - smooth(3.6, 4.8, t) : 1);
    return {
      open, flow: open > 0.5 ? 1 : 0,
      yb: 150, fire: key === 'hot' ? 0.12 + 0.88 * smooth(4.6, 6.4, t) : 0.12, glow: 0,
      ceil: 0, items: key === 'hot' ? smooth(5.6, 6.4, t) : 0, full: key === 'hot' ? smooth(5.2, 6.6, t) : 0,
      out: ign, back: key === 'hot' ? smooth(3.4, 5.2, t) : 0,
      temp: 640 * smooth(0.8, 1.4, t) * (1 - smooth(3.6, 4.4, t) * (key === 'close' ? 1 : 0)), yn: o.yn,
    };
  }

  function draw() {
    const s = state(), o = OPEN[key];
    const wob = playing ? Math.sin(ph * 2.3) : 0;
    title.textContent = TITLE[key];
    smoke.setAttribute('height', ((s.full > 0.98 ? YF : s.yb) - YC).toFixed(1));
    pane.setAttribute('opacity', (1 - s.open).toFixed(2));
    openText.textContent = `${key === 'smolder' ? '窓' : '扉'}(${s.open > 0.5 ? '開' : '閉'})`;
    glow.setAttribute('opacity', (0.85 * s.glow * (0.8 + 0.2 * Math.sin(ph))).toFixed(2));
    const h = key === 'smolder' ? (s.fire > 0 ? 6 + (BASE - YC - 6) * s.fire : 0) : 20 + (BASE - YC - 20) * (s.fire - 0.12) / 0.88;
    flame.setAttribute('d', h > 0.5 ? flameD(SOFA.x0 - 4, SOFA.x1 + 4, BASE, Math.max(YC + 2, BASE - h - 3 * wob)) : '');
    ITEMS.forEach((it, i) => {
      itemFlames[i].setAttribute('d', flameD(it.x0 - 3, it.x1 + 3, YF - it.h, YF - it.h - 26 - 3 * wob));
      itemFlames[i].setAttribute('opacity', s.items.toFixed(2));
    });
    ceil.setAttribute('d', ceilD(SOFA.x1 + 6 + (X1 - 6 - SOFA.x1) * s.ceil, 16 + 2 * wob));
    ceil.setAttribute('opacity', smooth(0, 0.08, s.ceil).toFixed(2));
    back.setAttribute('d', backD(s.yb, 12 + (X1 - X0 - 30) * s.back));
    back.setAttribute('opacity', (smooth(0, 0.1, s.back) * (1 - s.full)).toFixed(2));
    fill.setAttribute('opacity', (0.78 * s.full).toFixed(2));
    // 開口の外の炎: くん焼の場合はフラッシュオーバーで噴き出す炎、熱い煙の場合は開口での自然着火
    const len = key === 'smolder' ? 74 : 34 + 30 * smooth(2.0, 3.0, t) + 20 * s.full;
    outFlame.setAttribute('d', outD(o.y0 + 2, key === 'smolder' ? o.yn : o.yn - 6, len + 4 * wob, key === 'smolder' ? 52 : 38 + 14 * s.full));
    outFlame.setAttribute('opacity', s.out.toFixed(2));
    merc.setAttribute('width', Math.max(0, gx(s.temp) - G.x0).toFixed(1));
    merc.setAttribute('opacity', s.temp > 1 ? 1 : 0);
    const st = STATUS[key].find(([until]) => t < until);
    line1.textContent = t <= 0 ? INIT[key][0] : st[1];
    line2.textContent = t <= 0 ? INIT[key][1] : st[2];
  }

  // 流れの粒: 煙は開口の上部から外へ、空気は下部から中へ
  function emit(dt, s) {
    if (!s.flow || s.full > 0.98) return;
    const o = OPEN[key];
    emitS += dt * 14; while (emitS >= 1) { emitS--; smokeP.add({ x: X1 - 6, y: o.y0 + 3 + r() * (s.yn - o.y0 - 6), vx: 60, vy: -4, life: 1.6 }); }
    emitA += dt * 12; while (emitA >= 1) { emitA--; airP.add({ x: X1 + 26, y: s.yn + 6 + r() * (o.y1 - s.yn - 10), vx: -70, vy: 0, life: 3 }); }
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const s = state();
    emit(dt, s);
    smokeP.step(dt, p => { if (p.x > X1 + 4) p.vy = -30; });
    // 空気は開口から入ると床へ下り、燃えている物の方へ進む
    airP.step(dt, p => { if (p.x < X1 - 4) p.vy = (YF - 8 - p.y) * 1.6; if (p.x < SOFA.x1 + 10) p.life = Math.min(p.life, p.age + 0.3); });
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = cur().dur; smokeP.clear(); airP.clear(); draw();
    ctl.done(cur().result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; ph = 0; emitS = emitA = 0; r = rng(11);
    smokeP.clear(); airP.clear();
    ctl.clear(); draw();
  }

  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }

  build();
  reset();
  return { stop: () => tk.stop() };
}
