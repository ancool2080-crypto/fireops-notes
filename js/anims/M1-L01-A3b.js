// M1-L01 4-3「熱慣性」の動く図(D-066)
// 同じ約20 kW/m² を受けた2枚の板が着火するまでの時間 [S-034 p.22] を、時間を縮めて並べた模式図。
// 図に出す数値は SHOWS に書く。検査(tools/check_content.py)が、レッスンの ::: anim の説明文にすべてあるかを確かめる。
// 試験の装置は描かない。着火の前の板の変化(表面の温度など)は測った値がないので描かない。時間の途中の値は数値で出さない。
import { svg, ticker, reduceMotion, stageSvg, playControls, defs, fuelAndFlame, heatArrow } from './lib.js';

export const SHOWS = ['約20', 'kW/m²', '50秒', '180秒'];

const RESULT = '教本の例では、同じ約20 kW/m²を受けても、熱慣性の小さい軟質繊維板は50秒、パーティクルボードは180秒で着火した。';

const BOARDS = [
  { name: '軟質繊維板', note: '熱慣性 小', x0: 30, x1: 186, tIgn: 50, mark: '50秒' },
  { name: 'パーティクルボード', note: '熱慣性 大', x0: 214, x1: 370, tIgn: 180, mark: '180秒' },
];
const YT = 122, YB = 146;            // 板の上面・下面
const BAR = { x0: 40, x1: 360, y: 214, tMax: 200 }; // 時間の目盛り(右端が200秒)
const SPEED = 20;                     // 実際の20秒を1秒で見せる
const T_END = 192;                    // 180秒の着火を少し過ぎたところで終える
const tx = s => BAR.x0 + ((BAR.x1 - BAR.x0) * s) / BAR.tMax;

export function mount(stage) {
  const reduce = reduceMotion();
  let t = 0, flow = 0, playing = false;

  const root = stageSvg(stage, {
    viewBox: '0 0 400 248',
    title: '同じ放射を受けた2枚の板が着火するまでの模式図',
    desc: '左に軟質繊維板、右にパーティクルボードを並べ、どちらも上から約20 kW/m²の放射を受ける。時間を縮めて進めると、熱慣性の小さい軟質繊維板が50秒で、パーティクルボードが180秒で着火する。',
  });
  const ids = defs(root);
  svg('rect', { x: 0, y: 0, width: 400, height: 248, rx: 8, style: 'fill: var(--an-room)' }, root);
  svg('text', { x: 200, y: 22, 'text-anchor': 'middle', 'font-size': 15, style: 'fill: var(--an-label)' }, root)
    .textContent = 'どちらも 約20 kW/m² の放射を受ける';

  // 放射の線(板ごとに4本、同じ本数)。炎の後ろになるよう先に描く
  const arrows = [];
  for (const b of BOARDS) {
    for (let k = 0; k < 4; k++) arrows.push(heatArrow(root, b.x0 + 20 + ((b.x1 - b.x0 - 40) * k) / 3, 32, YT - 2, ids.heat));
  }
  const parts = BOARDS.map(b => {
    const g = svg('g', {}, root);
    const ff = fuelAndFlame(g, { x0: b.x0, x1: b.x1, floorY: YB, height: YB - YT, flameTop: 54, gradId: ids.flame });
    const tag = svg('text', { x: (b.x0 + b.x1) / 2, y: YT + 17, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#ffffff' }, g);
    tag.textContent = '着火';
    svg('text', { x: (b.x0 + b.x1) / 2, y: YB + 22, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-label)' }, root).textContent = b.name;
    svg('text', { x: (b.x0 + b.x1) / 2, y: YB + 40, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, root).textContent = b.note;
    return { b, ff, tag };
  });

  // 時間の目盛り
  const axis = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  svg('line', { x1: BAR.x0, x2: BAR.x1, y1: BAR.y, y2: BAR.y, style: 'stroke: var(--an-wall)', 'stroke-width': 3, 'stroke-linecap': 'round' }, axis);
  const done = svg('line', { x1: BAR.x0, x2: BAR.x0, y1: BAR.y, y2: BAR.y, style: 'stroke: var(--an-heat)', 'stroke-width': 3, 'stroke-linecap': 'round' }, axis);
  svg('text', { x: BAR.x0 - 2, y: BAR.y + 22 }, axis).textContent = '加熱開始';
  svg('text', { x: BAR.x1 + 4, y: BAR.y + 4 }, axis).textContent = '時間';
  const dots = parts.map(({ b }) => {
    svg('line', { x1: tx(b.tIgn), x2: tx(b.tIgn), y1: BAR.y - 7, y2: BAR.y + 7, style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, axis);
    svg('text', { x: tx(b.tIgn), y: BAR.y + 22, 'text-anchor': 'middle', 'font-size': 14 }, axis).textContent = b.mark;
    return svg('circle', { cx: tx(b.tIgn), cy: BAR.y, r: 5, fill: '#f08c00' }, axis);
  });
  const cursor = svg('path', { d: 'M0,-12 L6,-20 L-6,-20 Z M0,-12 V8', style: 'fill: var(--an-label); stroke: var(--an-label)', 'stroke-width': 2 }, axis);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const x = tx(Math.min(t, BAR.tMax));
    cursor.setAttribute('transform', `translate(${x.toFixed(1)} ${BAR.y})`);
    done.setAttribute('x2', x.toFixed(1));
    parts.forEach(({ b, ff, tag }, i) => {
      const k = Math.max(0, Math.min(1, (t - b.tIgn) / 8)); // 着火から実際の8秒で炎が出そろう(見た目)
      ff.flame.setAttribute('opacity', k.toFixed(2));
      tag.setAttribute('opacity', t >= b.tIgn ? '1' : '0');
      dots[i].setAttribute('opacity', t >= b.tIgn ? '1' : '0');
    });
    for (const a of arrows) a.setAttribute('stroke-dashoffset', (-flow).toFixed(1));
  }

  function frame(dt) {
    if (!playing) return false;
    t += dt * SPEED; flow += 22 * dt;
    for (const p of parts) if (t >= p.b.tIgn) p.ff.flicker(dt);
    draw();
    if (t >= T_END) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = T_END; draw();
    ctl.done(RESULT);
  }

  function reset() {
    tk.stop(); playing = false;
    t = 0; flow = 0;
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
