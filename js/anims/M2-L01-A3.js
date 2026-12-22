// M2-L01 4-3「膨張か収縮か」の動く図(D-066)
// 教本の試算 [S-646 p.154] を、扉を閉めた部屋の断面に置き換えた模式図。
// 図に出す数値は SHOWS に書く。検査(tools/check_content.py)が、レッスンの ::: anim の説明文にすべてあるかを確かめる。
// 途中の値(冷えていく途中の温度、増えていく途中の体積)は数値で出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, meter, defs, crewKneeling, fuelAndFlame } from './lib.js';

export const SHOWS = ['600℃', '300℃', '0.79', '1.47', '7割', '3割'];

const CASES = [
  { key: 'gas', label: 'すべて煙の中で', share: 1, ratio: 0.79,
    result: '教本の試算では、煙の体積は約0.79倍に減る。閉じた部屋では、煙層は薄くなり、天井の方へ縮む。' },
  { key: 'surface', label: 'すべて熱い面で', share: 0, ratio: 1.47,
    result: '教本の試算では、煙の体積は約1.47倍に増える。閉じた部屋では、煙層は厚くなり、下へ広がる。開口があれば、膨らんだ煙はそこ(隊員の背後)へ流れる。' },
  { key: 'mix', label: '熱い面 約7割・煙の中 約3割', share: 0.3, ratio: 1,
    result: '教本の試算では、煙の体積はほぼ変わらない。' },
];

// 部屋の断面(SVG の座標)。天井 YC、床 YF。はじめの煙層の厚さ T0 は部屋の高さの半分弱に置いた(模式化)
const X0 = 22, X1 = 388, YC = 14, YF = 232, T0 = 92;
const FUEL = { x0: 320, x1: 376, top: 140 }; // 燃えている物と炎の当たり判定(大まか)
const G = 260; // 粒にかかる重力(見た目の値)

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'gas', drops = [], t = 0, prog = 0, playing = false;
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '水が蒸発する場所', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 256',
    title: '区画の断面の模式図',
    desc: '扉を閉めた部屋の上部に煙層があり、膝をついた隊員が天井へ向けて短く噴霧する。水が蒸発する場所によって、煙層が薄くなるか厚くなるかが変わる。',
  });
  const ids = defs(root);
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: X0, y: YC, width: X1 - X0, height: T0, fill: `url(#${ids.smoke})` }, root);
  const edge = svg('line', { x1: X0, x2: X1, y1: YC + T0, y2: YC + T0, style: 'stroke: var(--an-edge)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }, root);
  const edgeLabel = svg('text', { x: 236, y: YC + T0 + 16, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-edge)' }, root);
  edgeLabel.textContent = '煙層の下端';
  const temp = svg('text', { x: 205, y: 44, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: '#ffffff' }, root);
  const fire = fuelAndFlame(root, { x0: FUEL.x0, x1: FUEL.x1, floorY: YF, height: 22, flameTop: FUEL.top, gradId: ids.flame });
  svg('path', { d: `M${X0},${YC} H${X1} V${YF} H${X0} Z`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  svg('rect', { x: X0 - 5, y: 92, width: 9, height: YF - 92, style: 'fill: var(--an-wall)', opacity: 0.55 }, root);
  const noz = crewKneeling(root, 70, YF);
  const labels = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  svg('text', { x: X0 - 6, y: 251 }, labels).textContent = '扉(閉)';
  svg('text', { x: 104, y: 251, 'text-anchor': 'middle' }, labels).textContent = '隊員';
  svg('text', { x: 346, y: 251, 'text-anchor': 'middle' }, labels).textContent = '燃えている物';
  const dropsG = svg('g', {}, root);
  const flow = svg('g', { opacity: 0 }, root);
  svg('path', { d: 'M240,98 C180,98 100,94 34,94', fill: 'none', stroke: '#ffffff', 'stroke-width': 2.4, 'marker-end': `url(#${ids.arrow})` }, flow);
  svg('text', { x: 40, y: 82, 'font-size': 15, fill: '#ffffff' }, flow).textContent = '開口があれば背後へ';

  const vol = meter(stage, '煙の体積', 1.6);
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function schedule() {
    // 短く区切った噴霧を3回。煙の中で蒸発する粒の割合を、場合ごとの値にそろえる
    const r = rng(7), c = cur(), out = [];
    let n = 0;
    for (const start of [0, 0.8, 1.6]) {
      for (let k = 0; k < 14; k++, n++) {
        const ang = (26 + r() * 22) * Math.PI / 180, sp = 400 + r() * 70;
        const gas = c.share === 1 || ((n * 0.37) % 1) < c.share - 1e-9;
        out.push({ t0: start + k * 0.025, x: noz.x, y: noz.y, vx: sp * Math.cos(ang), vy: -sp * Math.sin(ang),
          gas, dIn: 30 + r() * 70, inLen: 0, state: 'wait', age: 0, el: null });
      }
    }
    return out;
  }

  const bottomY = p => YC + T0 * (1 + (cur().ratio - 1) * p);

  function draw() {
    const c = cur(), yb = bottomY(prog);
    smoke.setAttribute('height', (yb - YC).toFixed(1));
    edge.setAttribute('y1', yb.toFixed(1)); edge.setAttribute('y2', yb.toFixed(1));
    edgeLabel.setAttribute('y', (yb + 16).toFixed(1));
    temp.textContent = prog <= 0 ? '煙 600℃' : prog >= 1 ? '煙 300℃' : '煙 冷えていく';
    vol.set(1 + (c.ratio - 1) * prog);
    flow.setAttribute('opacity', c.ratio > 1.01 ? Math.max(0, (prog - 0.6) / 0.4).toFixed(2) : '0');
    for (const d of drops) {
      if (!d.el) continue;
      if (d.state === 'fly') { d.el.setAttribute('cx', d.x.toFixed(1)); d.el.setAttribute('cy', d.y.toFixed(1)); }
      else if (d.state === 'evap') { const k = Math.min(1, d.age / 0.3); d.el.setAttribute('r', (2 * (1 - k)).toFixed(2)); d.el.setAttribute('opacity', (1 - k).toFixed(2)); }
      else if (d.state === 'puff') { const k = Math.min(1, d.age / 1.4); d.el.setAttribute('r', (3 + 14 * k).toFixed(1)); d.el.setAttribute('opacity', (0.85 * (1 - k)).toFixed(2)); }
    }
  }

  // 1こま進める。終わったら true
  function step(dt) {
    t += dt;
    let resolved = 0;
    for (const d of drops) {
      if (d.state === 'wait' && t >= d.t0) {
        d.state = 'fly';
        d.el = svg('circle', { r: 2, style: 'fill: var(--an-water)' }, dropsG);
      }
      if (d.state === 'fly') {
        d.x += d.vx * dt; d.vy += G * dt; d.y += d.vy * dt;
        if (d.gas && d.y < bottomY(prog)) {
          d.inLen += Math.hypot(d.vx, d.vy) * dt;
          if (d.inLen >= d.dIn) { d.state = 'evap'; d.age = 0; }
        }
        const hit = d.y <= YC + 2 || d.x >= X1 - 2 || d.y >= YF - 2 || (d.x >= FUEL.x0 && d.x <= FUEL.x1 && d.y >= FUEL.top);
        if (d.state === 'fly' && hit) {
          d.x = Math.min(Math.max(d.x, X0), X1 - 2); d.y = Math.min(Math.max(d.y, YC + 2), YF - 2);
          d.age = 0;
          if (d.gas) d.state = 'evap';
          else {
            // 熱い面で蒸発 → 100℃の蒸気が煙に加わる
            d.state = 'puff';
            d.el.setAttribute('style', 'fill: var(--an-steam); stroke: var(--an-steam-edge)');
            d.el.setAttribute('stroke-width', '0.8');
            d.el.setAttribute('cx', d.x.toFixed(1)); d.el.setAttribute('cy', d.y.toFixed(1));
          }
        }
      } else if (d.state === 'evap' || d.state === 'puff') d.age += dt;
      if (d.state === 'evap' || d.state === 'puff') resolved++;
    }
    // 煙の温度と体積は、蒸発した粒の割合に少し遅れて追いつく
    const target = resolved / drops.length;
    prog += (target - prog) * Math.min(1, dt / 0.7);
    if (target === 1 && 1 - prog < 0.004) prog = 1;
    draw();
    return prog >= 1 && drops.every(d => d.state !== 'puff' || d.age > 1.4);
  }

  function frame(dt) {
    if (!playing) return false;
    fire.flicker(dt);
    if (step(dt)) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; prog = 1; draw();
    ctl.done(cur().result);
  }

  function reset() {
    tk.stop(); playing = false;
    dropsG.replaceChildren(); drops = schedule(); t = 0; prog = 0;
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
