// M2-L02 4-4「廊下を進む: 流しながらか、止めてか」の動く図(D-066)
// 流している間は隊の周りと前方が冷え続け、止めると主に頭上で温度が戻る。10〜15秒以内に再び流せば、放水前の温度までは戻らない [S-008 p.199]。
// 「壁・天井・壁」は 4-1 の [S-647 p.58]。温度は向きだけの曲線で描き、値は出さない。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, crewKneeling, particlePool, smooth } from './lib.js';

export const SHOWS = ['10〜15秒'];

const CASES = [
  { key: 'flow', label: '流しながら進む', dur: 9,
    result: '流している間は、隊の周りと前方が冷え続けた。「壁・天井・壁」と入れると、水の大部分は壁を伝い、前方によく行き渡る。' },
  { key: 'stop', label: '止めて進む', dur: 9,
    result: '止めると冷却がなくなり、主に隊の頭上で温度が戻った。10〜15秒以内に再び流せば、放水前の温度までは戻らなかった。防護服のため、隊員は温度が戻ったことを感じない。' },
];
const FLOW = { flow: [[0.6, 9]], stop: [[0.6, 2.8], [4.6, 6.2], [8, 9]] };   // 流している時間
const TS = {                                                                  // 頭上の温度(1 = 放水前。向きだけ)
  flow: [[0, 1], [0.6, 1], [2.6, 0.42], [5, 0.3], [9, 0.24]],
  stop: [[0, 1], [0.6, 1], [2.8, 0.4], [4.6, 0.76], [6.2, 0.36], [8, 0.72], [9, 0.42]],
};
const temp = (key, t) => {
  const p = TS[key];
  for (let i = 1; i < p.length; i++) if (t <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * smooth(p[i - 1][0], p[i][0], t);
  return p[p.length - 1][1];
};

const CX0 = 122, CX1 = 392, YC = 14, YF = 146;               // 廊下の断面
const IN = { x0: 8, x1: 104, y0: 34, y1: 122 };              // 隊員から前を見た図
const G = { x0: 96, x1: 390, y0: 172, y1: 226 };             // 温度の曲線

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'flow', t = 0, playing = false, acc = 0, r = rng(53);
  const cur = () => CASES.find(c => c.key === key);
  const isOn = () => t > 0 && FLOW[key].some(([a, b]) => t >= a && t < b);

  caseButtons(stage, '進み方', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 280',
    title: '廊下を進む放水と、頭上の温度の模式図',
    desc: '上の右は廊下の断面で、隊員が放水しながら右へ進む。上の左は隊員から前を見た図で、水を左の壁、天井、右の壁の順に動かす。下は隊の頭上の温度の曲線。流している間は下がったままで、止めると上がり、また流すと下がる。放水前の高さまでは戻らない。',
  });
  const ids = defs(root);
  const T = (attrs, text = '') => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, root); e.textContent = text; return e; };
  const W = { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 };
  // 廊下
  svg('rect', { x: CX0, y: YC, width: CX1 - CX0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  svg('rect', { x: CX0, y: YC, width: CX1 - CX0, height: 44, fill: `url(#${ids.smoke})` }, root);
  const hot = svg('rect', { x: CX0, y: YC, width: CX1 - CX0, height: 44, style: 'fill: var(--an-heat)' }, root);
  const drops = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 2);
  svg('path', { d: `M${CX0},${YC} H${CX1} M${CX0},${YF} H${CX1}`, ...W }, root);
  const crew = svg('g', {}, root), noz = crewKneeling(crew, 0, 0);
  T({ x: CX1 - 2, y: YF - 8, 'text-anchor': 'end' }, '火元の方へ →');
  // 前を見た図
  svg('rect', { x: IN.x0, y: IN.y0, width: IN.x1 - IN.x0, height: IN.y1 - IN.y0, style: 'fill: var(--an-room)' }, root);
  svg('rect', { x: IN.x0 + 26, y: IN.y0 + 22, width: 44, height: 44, style: 'fill: var(--an-smoke-bottom)', opacity: 0.35 }, root);
  svg('path', { d: `M${IN.x0},${IN.y0} l26,22 M${IN.x1},${IN.y0} l-26,22 M${IN.x0},${IN.y1} l26,-22 M${IN.x1},${IN.y1} l-26,-22`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.5 }, root);
  const ARCH = `M${IN.x0 + 7},${IN.y1 - 14} V${IN.y0 + 7} H${IN.x1 - 7} V${IN.y1 - 14}`, AL = 2 * (IN.y1 - IN.y0 - 21) + (IN.x1 - IN.x0 - 14);
  const wetArch = svg('path', { d: ARCH, fill: 'none', style: 'stroke: var(--an-water)', 'stroke-width': 7, 'stroke-linejoin': 'round', opacity: 0 }, root);
  svg('rect', { x: IN.x0, y: IN.y0, width: IN.x1 - IN.x0, height: IN.y1 - IN.y0, ...W }, root);
  const jet = svg('line', { x1: 56, y1: IN.y1 - 6, style: 'stroke: var(--an-water)', 'stroke-width': 3, opacity: 0 }, root);
  T({ x: 56, y: 26, 'text-anchor': 'middle' }, '前を見た図'); T({ x: 56, y: 140, 'text-anchor': 'middle' }, '壁・天井・壁');
  // 温度の曲線
  T({ x: 90, y: 190, 'text-anchor': 'end' }, '頭上の'); T({ x: 90, y: 207, 'text-anchor': 'end' }, '温度');
  svg('path', { d: `M${G.x0},${G.y0 - 6} V${G.y1} H${G.x1}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 2 }, root);
  const gx = v => G.x0 + (G.x1 - G.x0) * v / 9, gy = v => G.y1 - (G.y1 - G.y0) * v;
  svg('line', { x1: G.x0, x2: G.x1, y1: gy(1), y2: gy(1), style: 'stroke: var(--an-label)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, root);
  T({ x: G.x1, y: gy(1) - 5, 'text-anchor': 'end' }, '放水前');
  const strips = svg('g', {}, root);
  const curve = svg('path', { fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 3 }, root);
  const line1 = T({ x: 200, y: 254, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 273, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 隊員の進み方: 流しながら(ずっと少しずつ)、止めて(止めた間だけ)
  const crewX = () => 168 + (key === 'flow' ? 74 * smooth(1.4, 8.6, t) : 37 * smooth(3, 4.4, t) + 37 * smooth(6.4, 7.8, t));

  function draw() {
    const on = isOn(), x = crewX(), T1 = temp(key, t);
    crew.setAttribute('transform', `translate(${x.toFixed(1)} ${YF})`);
    hot.setAttribute('opacity', (0.5 * T1).toFixed(2));
    // 前を見た図: 左の壁 → 天井 → 右の壁 と動かす
    const u = (t * 0.7) % 1, s = u * AL, hL = IN.y1 - IN.y0 - 21, wL = IN.x1 - IN.x0 - 14;
    const [px, py] = s < hL ? [IN.x0 + 7, IN.y1 - 14 - s] : s < hL + wL ? [IN.x0 + 7 + s - hL, IN.y0 + 7] : [IN.x1 - 7, IN.y0 + 7 + s - hL - wL];
    jet.setAttribute('opacity', on && playing ? 0.8 : 0); jet.setAttribute('x2', px.toFixed(1)); jet.setAttribute('y2', py.toFixed(1));
    const wet = t <= 0 ? 0 : smooth(0.6, 2, t);
    wetArch.setAttribute('opacity', (0.55 * wet).toFixed(2));
    // 流している時間を帯で示す
    strips.replaceChildren();
    for (const [a, b] of FLOW[key]) if (t > a) svg('rect', { x: gx(a), y: G.y1 - 7, width: gx(Math.min(b, t)) - gx(a), height: 7, style: 'fill: var(--an-water)' }, strips);
    let d = '';
    for (let v = 0; v <= t + 1e-6; v += 0.1) d += `${d ? 'L' : 'M'}${gx(v).toFixed(1)},${gy(temp(key, v)).toFixed(1)} `;
    curve.setAttribute('d', t > 0 ? d : '');
    let a, b = '';
    if (t <= 0) { a = '火元へ、廊下を進む'; b = '青い帯は、水を流している時間'; }
    else if (key === 'flow') a = t < 0.6 ? '流し始める' : t < 4 ? '流すと、隊の周りと前方が冷える' : '流している間は、冷え続ける';
    else if (on) { a = t < 3 ? '流すと、冷える' : '再び流すと、また下がる'; if (t > 3) b = '放水前の温度までは戻っていない'; }
    else { a = t < 0.6 ? '流し始める' : '止めると、頭上で温度が戻る'; if (t > 0.6) b = '10〜15秒以内に再び流す'; }
    if (t >= cur().dur) { a = key === 'flow' ? '流している間は、冷え続ける' : '止めたら、10〜15秒以内に再び流す'; b = key === 'flow' ? '' : '隊員は、温度が戻ったことを感じない'; }
    line1.textContent = a; line2.textContent = b;
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); acc += dt;
    while (acc > 0.022) {
      acc -= 0.022;
      if (isOn()) { const a = (24 + r() * 14) * Math.PI / 180; drops.add({ x: crewX() + noz.x, y: YF + noz.y, vx: 330 * Math.cos(a), vy: -330 * Math.sin(a), life: 1.1 }); }
    }
    drops.step(dt, p => {
      if (p.y < YC + 5) { p.y = YC + 5; p.vy = 0; p.vx = 210; }   // 当たった天井に沿って前へ流れる
      if (p.x > CX1 - 4) p.life = 0;
    });
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; drops.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; acc = 0; r = rng(53); drops.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
