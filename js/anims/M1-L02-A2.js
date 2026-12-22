// M1-L02 4-2「燃料支配と換気支配」の動く図(D-066)
// 定義の表(扉を開けると)[S-034 pp.13, 18, 36] と、換気支配の区画の経過のうち再成長・脈動 [S-034 pp.115-121] を、部屋の断面で動かす模式図。
// 「酸素」「火勢」の目盛りは増えるか減るかの向きだけを示し、量は表さない。数値は出さない(SHOWS は空)。
// バックドラフト(数秒で爆発的に燃える)は描かない(M1-L04 の図で扱う)。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, meter, defs, flameD, particlePool, smooth } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'fuel', label: '燃料支配の部屋で扉を開ける', dur: 6,
    result: '燃料支配では酸素が足りているので、扉を開けても発熱速度は増えない。煙が急に着火する心配は小さい。' },
  { key: 'vent', label: '換気支配の部屋で扉を開ける', dur: 9,
    result: '換気支配では、扉が開くと上から煙が出て下から空気が入り、中性帯が上がる。火は再び育ち、火炎が煙層に届くと区画全体に広がる(再成長)。拡散火炎なので静かに進むことが多い。' },
  { key: 'pulse', label: '閉じたまま(脈動)', dur: 8.4,
    result: '酸素不足で発熱が下がる → 温度が下がって負圧になり空気を吸い込む → 燃えて正圧になり煙を押し出す、を繰り返す(脈動)。開口の大きさと発熱の釣り合いで起き、隙間から煙が出たり吸い込まれたりする。' },
];

// 部屋の断面(SVG の座標)。左の壁に扉、外は x < X0
const X0 = 64, X1 = 388, YC = 14, YF = 232, DOOR = 60; // 扉の上端
const FUEL = { x0: 262, x1: 318, h: 22 };
const BASE = YF - FUEL.h;
const GAP = { y0: DOOR, y1: DOOR + 12 };                  // 閉じた扉の上の隙間(脈動の場合)
const INIT = { fuel: '燃料支配(酸素は足りている)', vent: '換気支配(酸素が足りない)', pulse: '閉じた部屋(酸素が足りない)' };
const PULSE = ['酸素不足で発熱が下がる', '温度が下がり、負圧で吸い込む', '空気が入って燃える', '正圧で煙を押し出す'];

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'fuel', t = 0, playing = false, emitS = 0, emitA = 0, r = rng(3);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '部屋の状態', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 256',
    title: '燃料支配と換気支配の模式図',
    desc: '左の壁に扉がある部屋の断面。燃料支配の部屋で扉を開けても火勢は変わらない。換気支配の部屋で扉を開けると、上から煙が出て下から空気が入り、火が再び育って区画全体に広がる。閉じたままの部屋では、扉の上の隙間から空気を吸い込んだり煙を押し出したりを繰り返す。',
  });
  const ids = defs(root);
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: X0, y: YC, width: X1 - X0, height: 40, fill: `url(#${ids.smoke})` }, root);
  const np = svg('line', { x1: X0 - 18, x2: X0 + 70, style: 'stroke: var(--an-edge)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }, root);
  const npText = svg('text', { x: 2, 'font-size': 14, style: 'fill: var(--an-edge)' }, root);
  npText.textContent = '中性帯';
  svg('rect', { x: FUEL.x0, y: BASE, width: FUEL.x1 - FUEL.x0, height: FUEL.h, rx: 5, style: 'fill: var(--an-fuel)' }, root);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const ceil = svg('path', { fill: `url(#${ids.flame})`, opacity: 0 }, root);      // 天井に沿って広がる火炎
  const fill = svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const smokeP = particlePool(svg('g', {}, root), 'fill: var(--an-smoke-bottom)', 3);
  const airP = particlePool(svg('g', {}, root), 'fill: var(--an-air)', 2.4);
  // 壁と扉
  svg('path', { d: `M${X0},${DOOR} V${YC} H${X1} V${YF} H${X0 - 30}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const door = svg('rect', { x: X0 - 3, width: 6, style: 'fill: var(--an-wall)' }, root);
  const phase = svg('text', { x: 226, y: 40, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#ffffff' }, root);
  const labels = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  const doorText = svg('text', { x: 4, y: 251 }, labels);
  // 脈動の場合: 隙間の印と、流れの向きの矢印
  const gapG = svg('g', {}, root);
  svg('text', { x: 4, y: GAP.y0 - 8, 'font-size': 14, style: 'fill: var(--an-label)' }, gapG).textContent = '隙間';
  const gapArrow = svg('line', { y1: (GAP.y0 + GAP.y1) / 2, y2: (GAP.y0 + GAP.y1) / 2, 'stroke-width': 3, 'marker-end': `url(#${ids.arrow}-g)` }, gapG);
  const gm = svg('marker', { id: `${ids.arrow}-g`, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto-start-reverse' }, root.querySelector('defs'));
  const gmPath = svg('path', { d: 'M0,0 L10,5 L0,10 z' }, gm);
  svg('text', { x: 290, y: 251, 'text-anchor': 'middle' }, labels).textContent = '燃えている物';

  const o2 = meter(stage, '酸素', 1, []);
  const hr = meter(stage, '火勢', 1, []);
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 場合ごとの状態(t は秒)。煙層の下端 yb、中性帯 yn、扉の開き open、火勢 fire、酸素 ox、広がり spread
  function state() {
    if (key === 'fuel') {
      const open = smooth(0, 0.6, t);
      return { yb: 84 + 4 * open, yn: 80, open, fire: 0.4, ox: 0.85, spread: 0, phase: open < 1 ? '扉を開ける' : '火勢は変わらない' };
    }
    if (key === 'vent') {
      const open = smooth(0, 0.6, t);
      const grow = smooth(1.2, 4.2, t), spread = smooth(4, 6, t), full = smooth(5.8, 7.6, t);
      const yb = 182 - 64 * smooth(0.6, 4, t);
      const ph = t < 0.6 ? '扉を開ける' : t < 3.6 ? '空気が入り、火が再び育つ' : t < 5.8 ? '火炎が煙層に届く' : '区画全体に広がる';
      return { yb, yn: yb - 6, open, fire: 0.12 + 0.88 * grow, ox: 0.12 + 0.5 * smooth(0.6, 3, t) - 0.25 * full, spread, full, phase: ph };
    }
    // 脈動: 2.8秒の周期を3回
    const k = (t % 2.8) / 2.8, i = Math.min(3, Math.floor(k * 4));
    const fire = 0.2 + 0.25 * (k < 0.5 ? 1 - smooth(0, 0.5, k) : smooth(0.5, 0.8, k));
    return { yb: 176, yn: null, open: 0, fire, ox: 0.15 + 0.15 * (k > 0.3 && k < 0.7 ? smooth(0.3, 0.5, k) * (1 - smooth(0.6, 0.7, k)) : 0), spread: 0, k, phase: t >= cur().dur ? '吸い込みと押し出しをくり返す' : t > 0 ? PULSE[i] : '' };
  }

  function draw() {
    const s = state();
    smoke.setAttribute('height', (s.yb - YC).toFixed(1));
    const showNp = key !== 'pulse' && s.open > 0.5;
    np.setAttribute('opacity', showNp ? 1 : 0); npText.setAttribute('opacity', showNp ? 1 : 0);
    if (s.yn) { np.setAttribute('y1', s.yn.toFixed(1)); np.setAttribute('y2', s.yn.toFixed(1)); npText.setAttribute('y', (s.yn - 5).toFixed(1)); }
    // 扉: 閉じていれば戸板。脈動では上に隙間を残す
    const top = key === 'pulse' ? GAP.y1 : DOOR;
    door.setAttribute('y', top); door.setAttribute('height', YF - top); door.setAttribute('opacity', (1 - s.open).toFixed(2));
    doorText.textContent = key === 'pulse' ? '扉(閉・上に隙間)' : s.open > 0.5 ? '扉(開)' : '扉(閉)';
    const fh = 12 + 150 * s.fire + (playing ? 4 * Math.sin(t * 13) : 0);
    flame.setAttribute('d', flameD(FUEL.x0 - 6, FUEL.x1 + 6, BASE, Math.max(YC + 2, BASE - fh)));
    // 天井に沿って扉の方へ広がる火炎(換気支配の場合)
    // 火の真上から扉の方へ、天井の下を舌のように伸びる(根元が厚く、先が薄い)
    const sp = s.spread || 0, xr = FUEL.x1 + 16, xl = xr - (xr - X0 - 4) * sp, w = xr - xl;
    ceil.setAttribute('opacity', (Math.min(1, sp * 4) * 0.9).toFixed(2));
    ceil.setAttribute('d', `M${xr},${YC} H${xl.toFixed(1)} C${(xl + 6).toFixed(1)},${YC + 8} ${(xl + w * 0.35).toFixed(1)},${YC + 12} ${(xl + w * 0.6).toFixed(1)},${YC + 18} S${xr - 8},${YC + 30} ${xr},${YC + 36} Z`);
    fill.setAttribute('opacity', ((s.full || 0) * 0.75).toFixed(2));
    phase.textContent = t <= 0 ? INIT[key] : s.phase;
    gapG.setAttribute('opacity', key === 'pulse' ? 1 : 0);
    if (key === 'pulse') {
      const k = s.k ?? 0, inward = k > 0.28 && k < 0.55, outward = k > 0.74;
      const col = inward ? 'var(--an-air)' : 'var(--an-smoke-bottom)';
      gapArrow.setAttribute('opacity', playing && (inward || outward) ? 1 : 0);
      gapArrow.setAttribute('x1', inward ? X0 - 40 : X0 - 8); gapArrow.setAttribute('x2', inward ? X0 - 8 : X0 - 40);
      gapArrow.setAttribute('style', `stroke: ${col}`); gmPath.setAttribute('style', `fill: ${col}`);
    }
    o2.set(s.ox); hr.set(s.fire);
  }

  // 流れの粒: 煙は扉(隙間)の上部から外へ、空気は扉の下部から中へ
  function emit(dt, s) {
    if (key === 'pulse') {
      const k = s.k;
      if (k > 0.28 && k < 0.55) { emitA += dt * 26; while (emitA >= 1) { emitA--; airP.add({ x: X0 - 6, y: GAP.y0 + 2 + r() * 8, vx: 70, vy: (r() - 0.3) * 40, life: 1.4 }); } }
      if (k > 0.74 && k < 0.98) { emitS += dt * 26; while (emitS >= 1) { emitS--; smokeP.add({ x: X0 + 4, y: GAP.y0 + 2 + r() * 8, vx: -60, vy: -8, life: 1.3 }); } }
      return;
    }
    if (s.open < 0.5) return;
    const yn = s.yn;
    emitS += dt * 16; while (emitS >= 1) { emitS--; smokeP.add({ x: X0 + 10, y: DOOR + 3 + r() * (yn - DOOR - 6), vx: -70, vy: -6, life: 1.3 }); }
    const air = key === 'vent' ? 18 : 10;
    emitA += dt * air; while (emitA >= 1) { emitA--; airP.add({ x: X0 - 28, y: Math.max(yn + 8, YF - 6 - r() * (YF - yn - 14)), vx: 75, vy: 0, life: key === 'vent' ? 2.6 : 1.6 }); }
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt);
    const s = state();
    emit(dt, s);
    smokeP.step(dt, p => { if (p.x < X0 - 4) p.vy = -26; });
    airP.step(dt, p => { if (key === 'vent' && p.x > X0 + 10) { p.vy = (YF - 8 - p.y) * 1.8; } });
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = cur().dur; smokeP.clear(); airP.clear(); draw();
    ctl.done(cur().result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; emitS = emitA = 0; r = rng(3);
    smokeP.clear(); airP.clear();
    ctl.clear(); draw();
  }

  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }

  reset();
  return { stop: () => tk.stop() };
}
