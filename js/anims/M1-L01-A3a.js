// M1-L01 4-3「放射は温度とともに急に強くなる」の動く図(D-066)
// 教本の目安 [S-034 pp.22-23] を部屋の断面に置き換えた模式図。煙層が約500℃から約600℃へ上がると、下の物が受ける放射が約1.5倍になる。
// 図に出す数値は SHOWS に書く。検査(tools/check_content.py)が、レッスンの ::: anim の説明文にすべてあるかを確かめる。
// 途中の温度と放射の値は数値で出さない。放射は煙層からのものだけを描く(炎・熱い壁からの放射は描かない)。
import { svg, ticker, reduceMotion, stageSvg, playControls, meter, defs, fuelAndFlame, heatArrow } from './lib.js';

export const SHOWS = ['約500℃', '約600℃', '約20', '約30', 'kW/m²', '1.5倍'];

const RESULT = '教本の目安では、煙層が約500℃から約600℃に上がると、下の物が受ける放射は約20 kW/m²から約30 kW/m²へ、約1.5倍になる。';

// 部屋の断面(SVG の座標)。天井 YC、床 YF、煙層の下端 YL(厚さは模式化)
const X0 = 22, X1 = 388, YC = 14, YF = 232, YL = 106;
const FUEL = { x0: 322, x1: 376, top: 120 };
// 床の近くの物: ソファ(背もたれ・座面)と箱
const SOFA_BACK = { x0: 44, x1: 62, top: 176 }, SOFA_SEAT = { x0: 60, x1: 150, top: 200 }, BOX = { x0: 180, x1: 258, top: 204 };
// 放射の線。はじめ8本、終わり12本(2つの目安の比 1.5 に合わせただけで、本数に意味はない)
const N = 12, AX0 = 70, AX1 = 300;
const ADDED = [1, 4, 7, 10]; // 温度が上がるにつれて足す線
const DUR = 4; // 再生の長さ(秒)

const ease = p => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p));
function landY(x) {
  if (x >= SOFA_SEAT.x0 && x <= SOFA_SEAT.x1) return SOFA_SEAT.top - 2;
  if (x >= SOFA_BACK.x0 && x <= SOFA_BACK.x1) return SOFA_BACK.top - 2;
  if (x >= BOX.x0 && x <= BOX.x1) return BOX.top - 2;
  return YF - 2;
}

export function mount(stage) {
  const reduce = reduceMotion();
  let t = 0, prog = 0, playing = false, flow = 0;

  const root = stageSvg(stage, {
    viewBox: '0 0 400 256',
    title: '煙層の温度と、下の物が受ける放射の模式図',
    desc: '部屋の上部に煙層があり、煙層から床の近くのソファと箱へ放射の矢印が向かう。煙層が約500℃から約600℃に上がると、矢印が増え、下の物が受ける放射は約20から約30 kW/m²へ約1.5倍になる。',
  });
  const ids = defs(root);
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YL - YC, fill: `url(#${ids.smoke})` }, root);
  const temp = svg('text', { x: 170, y: 64, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: '#ffffff' }, root);

  // 床の近くの物
  const items = svg('g', { style: 'fill: var(--an-item)' }, root);
  svg('rect', { x: SOFA_BACK.x0, y: SOFA_BACK.top, width: SOFA_BACK.x1 - SOFA_BACK.x0, height: YF - SOFA_BACK.top, rx: 4 }, items);
  svg('rect', { x: SOFA_SEAT.x0, y: SOFA_SEAT.top, width: SOFA_SEAT.x1 - SOFA_SEAT.x0, height: YF - SOFA_SEAT.top, rx: 4 }, items);
  svg('rect', { x: BOX.x0, y: BOX.top, width: BOX.x1 - BOX.x0, height: YF - BOX.top, rx: 3 }, items);

  // 放射の線(煙層の下端から下の物・床へ)
  const arrows = [];
  for (let i = 0; i < N; i++) {
    const x = AX0 + ((AX1 - AX0) * i) / (N - 1);
    arrows.push(heatArrow(root, x, YL + 6, landY(x), ids.heat));
  }
  svg('text', { x: 28, y: 160, 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-heat)' }, root).textContent = '放射';

  const fire = fuelAndFlame(root, { x0: FUEL.x0, x1: FUEL.x1, floorY: YF, height: 22, flameTop: FUEL.top, gradId: ids.flame });
  svg('path', { d: `M${X0},${YC} H${X1} V${YF} H${X0} Z`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const labels = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  svg('text', { x: 150, y: 251, 'text-anchor': 'middle' }, labels).textContent = '床の近くの物';
  svg('text', { x: 349, y: 251, 'text-anchor': 'middle' }, labels).textContent = '燃えている物';

  const gauge = meter(stage, '下の物への放射(kW/m²)', 40, [{ v: 20, text: '約20' }, { v: 30, text: '約30' }]);
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    temp.textContent = prog <= 0 ? '煙層 約500℃' : prog >= 1 ? '煙層 約600℃' : '煙層 温度が上がる';
    gauge.set(20 + 10 * prog);
    ADDED.forEach((i, k) => {
      const s = 0.1 + 0.2 * k; // k 本目を足し始める進み具合
      arrows[i].setAttribute('opacity', Math.max(0, Math.min(1, (prog - s) / 0.15)).toFixed(2));
    });
    for (const a of arrows) a.setAttribute('stroke-dashoffset', (-flow).toFixed(1));
  }

  function frame(dt) {
    if (!playing) return false;
    t += dt; flow += 22 * dt;
    fire.flicker(dt);
    prog = ease(Math.min(1, t / DUR));
    draw();
    if (t >= DUR) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; prog = 1; draw();
    ctl.done(RESULT);
  }

  function reset() {
    tk.stop(); playing = false;
    t = 0; prog = 0; flow = 0;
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
