// M2-L01 4-2「何を冷やすか」の動く図(D-066)
// 3つの技術 [S-646 p.147] を同じ部屋で切り替える: 表面冷却 [S-652 p.27]、煙冷却 [S-041 p.47; S-646 p.151]、蒸気による消火 [S-679 p.19]。
// 煙層の厚さの変化は 4-3 の図で扱い、ここでは描かない。温度の値は出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, crewKneeling, flameD, particlePool, smooth, arrowMarker } from './lib.js';

export const SHOWS = ['0.5 mm', '1967年'];

const CASES = [
  { key: 'face', label: '燃えている面を冷やす', dur: 5.6,
    result: '燃えている面に水をかけると、熱分解ガスの出る速さが、燃焼を続けられる量を下回り、火が消える。水の粒は0.5 mmより大きくなければならない。小さいと、燃料の面に届く前に煙の中で蒸発する。これが主な消火の仕組みである。' },
  { key: 'gas', label: '煙を冷やす', dur: 6.2,
    result: '煙を冷やすには、粒が煙の中で蒸発しなければならない。粒は最も熱い煙に届くだけの大きさと、反対側の壁に当たる前に蒸発し切る小ささが要る。煙冷却は火に近づくための技術で、燃えている面を冷やす代わりにはならない。' },
  { key: 'steam', label: '蒸気で炎を抑える', dur: 7.6,
    result: '1967年の小規模実験では、開口の小さい熱い部屋に噴霧を入れると、蒸気が中の空気を押し出し、空気の入りを抑えた。燃えているものは発火点以下まで冷えず、炎が消えたあともおき火が続いた。炎が消えてすぐ注水を止めると再燃しやすく、燃焼の中期までは煙の爆発がしばしば起きた。完全に消すには、直接注水が要る。' },
];

// 部屋の断面(SVG の座標)。蒸気の場合だけ、隊員と部屋の間に小さい開口のある壁を置く
const X0 = 22, X1 = 388, YC = 14, YF = 232, T0 = 92, XW = 116;
const FUEL = { x0: 318, x1: 376, h: 22 }, BASE = YF - FUEL.h;
const HOLE = [134, 168], G = 260;

const STATUS = {
  face: [[0.9, '燃えている面に、水をかける', '粒は 0.5 mm より大きいこと'], [3.8, '面が冷えて、熱分解ガスが減る', ''], [Infinity, '火が消える', '主な消火の仕組み']],
  gas: [[0.7, '天井の方へ、短く区切った噴霧を入れる', ''], [4.4, '粒が煙の中で蒸発し、熱を取る', '反対側の壁に当たる前に蒸発し切る'], [Infinity, '煙は冷えたが、火は燃え続ける', '近づいて、燃えている面に水をかける']],
  steam: [[0.9, '小さい開口から、熱い部屋へ噴霧を入れる', ''], [4.8, '蒸気が、中の空気を押し出す', '開口からの空気の入りを抑える'], [Infinity, '炎は消えたが、おき火が続く', '完全に消すには、直接注水が要る']],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'face', t = 0, playing = false, ph = 0, acc = 0, r = rng(29);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '冷やすもの', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 298',
    title: '水で何を冷やすかの模式図',
    desc: '上部に煙層がある部屋で、隊員が放水する。燃えている面にかけると炎が小さくなって消える。煙の中へ細かい噴霧を短く入れると、粒が煙の中で蒸発して煙が冷えるが、火は燃え続ける。小さい開口から噴霧を入れると、蒸気が空気を押し出して炎は消えるが、おき火が残る。',
  });
  const ids = defs(root), mk = arrowMarker(root, 'fill: var(--an-steam-edge)');
  const room = svg('rect', { y: YC, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { y: YC, height: T0, fill: `url(#${ids.smoke})` }, root);
  const hot = svg('rect', { y: YC, height: T0, style: 'fill: var(--an-heat)' }, root);   // 煙の熱さ(向きだけ)
  svg('rect', { x: FUEL.x0, y: BASE, width: FUEL.x1 - FUEL.x0, height: FUEL.h, rx: 5, style: 'fill: var(--an-fuel)' }, root);
  const wet = svg('rect', { x: FUEL.x0, y: BASE, width: FUEL.x1 - FUEL.x0, height: 7, rx: 3, style: 'fill: var(--an-water)', opacity: 0 }, root);
  const embers = svg('g', { opacity: 0 }, root);
  for (const [x, y] of [[326, 4], [335, 9], [346, 3], [356, 10], [367, 5]]) svg('circle', { cx: x, cy: BASE + y, r: 3.4, style: 'fill: var(--an-heat)' }, embers);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const steamFill = svg('rect', { y: YC, height: YF - YC, style: 'fill: var(--an-steam-edge)', opacity: 0 }, root);
  const steamP = particlePool(svg('g', {}, root), 'fill: var(--an-steam); stroke: var(--an-steam-edge); stroke-width: 0.8', 5);
  const drops = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 2);
  const wallA = svg('path', { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const pushOut = svg('g', { opacity: 0 }, root);
  for (const y of [HOLE[0] + 7, HOLE[1] - 7]) svg('line', { x1: XW + 26, x2: XW - 16, y1: y, y2: y, style: 'stroke: var(--an-steam-edge)', 'stroke-width': 3, 'marker-end': `url(#${mk})` }, pushOut);
  const noz = crewKneeling(root, 66, YF);
  const T = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };
  T({ x: 64, y: 251, 'text-anchor': 'middle' }, '隊員'); T({ x: 347, y: 251, 'text-anchor': 'middle' }, '燃えている物');
  const smokeText = svg('text', { x: 236, y: 40, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#ffffff', style: 'paint-order: stroke; stroke: rgba(0,0,0,.45); stroke-width: 3' }, root);
  const steamText = T({ x: 236, y: 136, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, opacity: 0, style: 'fill: #ffffff; paint-order: stroke; stroke: rgba(0,0,0,.5); stroke-width: 3' }, '蒸気');
  const line1 = T({ x: 200, y: 273, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 291, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const steam = key === 'steam', xl = steam ? XW : X0, wob = playing ? Math.sin(ph * 2.3) : 0;
    for (const e of [room, smoke, hot, steamFill]) { e.setAttribute('x', xl); e.setAttribute('width', X1 - xl); }
    wallA.setAttribute('d', steam ? `M${XW},${HOLE[0]} V${YC} H${X1} V${YF} H${X0} M${XW},${HOLE[1]} V${YF}` : `M${X0},84 V${YC} H${X1} V${YF} H${X0}`);
    const cool = key === 'gas' ? [0.7, 2.1, 3.5].reduce((s, a) => s + smooth(a, a + 0.9, t), 0) / 3 : 0;
    const ext = key === 'face' ? smooth(0.9, 3.8, t) : steam ? smooth(2.4, 5.2, t) : 0, st = steam ? smooth(0.8, 4.4, t) : 0;
    hot.setAttribute('opacity', (0.42 * (1 - 0.85 * cool)).toFixed(2));
    smokeText.textContent = cool >= 0.99 ? '冷えた煙' : '熱い煙';
    smokeText.setAttribute('opacity', steam && t > 0.8 ? 0 : 1);
    flame.setAttribute('d', ext < 0.99 ? flameD(FUEL.x0 - 2, FUEL.x1 + 2, BASE + 2, BASE - (74 + 3 * wob) * (1 - ext)) : '');
    wet.setAttribute('opacity', key === 'face' ? (0.7 * ext).toFixed(2) : 0);
    embers.setAttribute('opacity', steam ? (smooth(0.5, 1, ext) * (0.85 + 0.15 * Math.sin(ph))).toFixed(2) : 0);
    steamFill.setAttribute('opacity', (0.42 * st).toFixed(2)); steamText.setAttribute('opacity', smooth(0.5, 0.9, st).toFixed(2));
    pushOut.setAttribute('opacity', smooth(0.25, 0.5, st).toFixed(2));
    const s = STATUS[key].find(([until]) => t < until);
    line1.textContent = t <= 0 ? '何を冷やすかで、効き方が違う' : s[1];
    line2.textContent = t <= 0 ? '' : s[2];
  }

  const shoot = (deg0, deg1, sp, extra) => {
    const a = (deg0 + r() * (deg1 - deg0)) * Math.PI / 180, v = sp * (0.93 + 0.14 * r());
    drops.add({ x: noz.x, y: noz.y, vx: v * Math.cos(a), vy: -v * Math.sin(a), life: 4, in: 0, ...extra });
  };
  const puff = (x, y, k = 1) => steamP.add({ x, y, vx: (r() - 0.5) * 22, vy: -14 * k + (r() - 0.5) * 10, life: 1.2, r: 4 + r() * 4 });

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6; acc += dt;
    const burst = key === 'gas' && [0.3, 1.7, 3.1].some(a => t >= a && t < a + 0.35);
    const on = key === 'face' ? t > 0.2 && t < 4 : key === 'gas' ? burst : t > 0.2 && t < 4.6;
    const gap = key === 'face' ? 0.04 : 0.02;
    while (acc > gap) {
      acc -= gap;
      if (!on) continue;
      if (key === 'face') shoot(-5, -1.5, 430, { r: 3.4 });
      else if (key === 'gas') shoot(21, 35, 420, { r: 1.7, reach: 20 + r() * 130 });
      else shoot(-14, 34, 430, { r: 1.8 });
    }
    drops.step(dt, p => {
      p.vy += G * dt;
      if (key === 'gas' && p.y < YC + T0) { p.in += Math.hypot(p.vx, p.vy) * dt; if (p.in > p.reach) p.life = Math.min(p.life, p.age + 0.12); }
      const onFuel = p.x >= FUEL.x0 && p.y >= BASE - 3, onWall = p.x >= X1 - 4 || p.y <= YC + 4 || p.y >= YF - 3;
      if (key === 'steam' && p.x > XW - 2 && p.x < XW + 6 && (p.y < HOLE[0] + 2 || p.y > HOLE[1] - 2)) p.life = 0;
      if (p.life && (onFuel || onWall)) { p.life = 0; if (key === 'steam' || (onFuel && r() < 0.5)) puff(Math.min(p.x, X1 - 8), Math.max(YC + 8, Math.min(p.y, YF - 6))); }
    });
    steamP.step(dt);
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; drops.clear(); steamP.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; r = rng(29); drops.clear(); steamP.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
