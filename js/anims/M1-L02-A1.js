// M1-L02 4-1「区画火災の段階」の動く図(D-066)
// 段階 [S-034 pp.11-12] を、部屋の断面と煙層の温度の経過(成長曲線)に並べた模式図。
// 閉じた部屋で酸素が尽きて換気支配に移る経過 [S-034 pp.13-14, 118] を、もう1本の曲線で並べる。
// 曲線の形は段階の順を示すだけで、時間と温度の目盛りは付けない。図に出す数値は SHOWS に書く。
import { svg, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, smooth } from './lib.js';

export const SHOWS = ['800〜900℃'];

const CASES = [
  { key: 'fo', label: 'フラッシュオーバーに至る経過',
    result: '成長期 → フラッシュオーバー → 最盛期 → 減衰期。最盛期は酸素の供給で発熱速度が決まり、煙層の温度は800〜900℃が普通。開口から火炎が出る。' },
  { key: 'closed', label: '閉じた部屋で酸素が尽きる経過',
    result: '閉じた部屋では、酸素を使い切ると換気支配に移り、温度と火勢が下がって、くん焼になるか自然に消える。フラッシュオーバーしない火災も多い。' },
];

// 部屋の断面(上)と成長曲線(下)の座標
const R = { x0: 40, x1: 300, yc: 10, yf: 136 };
const WIN = { y0: 34, y1: 86 };            // 右の壁の窓
const FUEL = { x0: 66, x1: 112, h: 14 };    // 燃えている物
const C = { x0: 40, x1: 350, y0: 296, h: 104 }; // 曲線の枠(左下が原点)
const DUR = 10;                              // 再生の長さ(秒)

// 煙層の温度の経過(0〜1。目盛りはない)
function tempFo(t) {
  if (t < 0.36) return 0.05 + 0.4 * (t / 0.36) ** 2;
  if (t < 0.44) return 0.45 + 0.47 * smooth(0.36, 0.44, t);
  if (t < 0.74) return 0.92;
  return 0.92 - 0.62 * smooth(0.74, 1, t);
}
function tempClosed(t) {
  if (t < 0.26) return tempFo(t);
  if (t < 0.31) return tempFo(0.26) + 0.04 * smooth(0.26, 0.31, t);
  return 0.3 - 0.18 * smooth(0.31, 0.46, t) - 0.04 * smooth(0.46, 1, t);
}
const cx = t => C.x0 + (C.x1 - C.x0) * t;
const cy = v => C.y0 - C.h * v;
const curveD = f => { let d = ''; for (let i = 0; i <= 100; i++) { const t = i / 100; d += `${i ? 'L' : 'M'}${cx(t).toFixed(1)},${cy(f(t)).toFixed(1)}`; } return d; };

// 段階の名前(曲線の下に並べる)と、いまの段階
const STAGES = {
  fo: [[0, 0.36, '成長期'], [0.36, 0.44, 'FO'], [0.44, 0.74, '最盛期'], [0.74, 1.01, '減衰期']],
  closed: [[0, 0.31, '成長期'], [0.31, 0.46, '換気支配へ'], [0.46, 1.01, 'くん焼・自然鎮火']],
};
const NOW = { FO: 'フラッシュオーバー' };

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'fo', t = 0, playing = false;

  caseButtons(stage, '火災の経過', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 322',
    title: '区画火災の段階の模式図',
    desc: '上に部屋の断面、下に煙層の温度の経過の曲線を描く。フラッシュオーバーに至る経過では、成長期、フラッシュオーバー、最盛期(800〜900℃が普通、開口から火炎が出る)、減衰期と進む。閉じた部屋の経過では、酸素が尽きて換気支配に移り、温度が下がってくん焼になる。',
  });
  const ids = defs(root);

  // 部屋
  svg('rect', { x: R.x0, y: R.yc, width: R.x1 - R.x0, height: R.yf - R.yc, style: 'fill: var(--an-room)' }, root);
  const smoke = svg('rect', { x: R.x0, y: R.yc, width: R.x1 - R.x0, height: 0, fill: `url(#${ids.smoke})` }, root);
  svg('rect', { x: FUEL.x0, y: R.yf - FUEL.h, width: FUEL.x1 - FUEL.x0, height: FUEL.h, rx: 3, style: 'fill: var(--an-fuel)' }, root);
  const flame = svg('path', { fill: `url(#${ids.flame})` }, root);
  const fill = svg('rect', { x: R.x0, y: R.yc, width: R.x1 - R.x0, height: R.yf - R.yc, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  const outFlame = svg('path', { d: `M${R.x1},${WIN.y1 - 6} C${R.x1 + 26},${WIN.y1 - 20} ${R.x1 + 14},${WIN.y0 - 6} ${R.x1 + 40},${WIN.y0 - 30} C${R.x1 + 30},${WIN.y0 + 4} ${R.x1 + 42},${WIN.y0 + 20} ${R.x1},${WIN.y0 + 10} Z`, fill: `url(#${ids.flame})`, opacity: 0 }, root);
  // 壁(窓のところは、開いていれば切れている)
  const wall = svg('path', { fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const glass = svg('line', { x1: R.x1, x2: R.x1, y1: WIN.y0, y2: WIN.y1, style: 'stroke: var(--an-steam-edge)', 'stroke-width': 3 }, root);
  const winLabel = svg('text', { x: R.x1 + 8, y: WIN.y1 + 22, 'font-size': 14, style: 'fill: var(--an-label)' }, root);
  const nowText = svg('text', { x: 170, y: 158, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);

  // 成長曲線
  const chart = svg('g', {}, root);
  svg('path', { d: `M${C.x0},${C.y0 - C.h - 8} V${C.y0} H${C.x1 + 4}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.6 }, chart);
  const axisText = svg('g', { 'font-size': 14, style: 'fill: var(--an-label)' }, chart);
  svg('text', { x: C.x0 + 6, y: C.y0 - C.h - 2 }, axisText).textContent = '煙層の温度';
  svg('text', { x: C.x1 + 8, y: C.y0 + 4 }, axisText).textContent = '時間';
  const curves = { fo: svg('path', { d: curveD(tempFo), fill: 'none' }, chart), closed: svg('path', { d: curveD(tempClosed), fill: 'none' }, chart) };
  const plateau = svg('text', { x: cx(0.59), y: cy(0.92) - 7, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, chart);
  plateau.textContent = '最盛期 800〜900℃ が普通';
  const stageLabels = svg('g', { 'font-size': 14, 'text-anchor': 'middle', style: 'fill: var(--an-label)' }, chart);
  const cursorLine = svg('line', { y1: C.y0 - C.h - 4, y2: C.y0, style: 'stroke: var(--an-label)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }, chart);
  const dot = svg('circle', { r: 5, style: 'fill: var(--an-heat)' }, chart);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);
  let ph = 0;

  function drawStatic() {
    const fo = key === 'fo';
    for (const [k, el] of Object.entries(curves)) {
      const on = k === key;
      el.setAttribute('style', `stroke: var(${on ? '--an-heat' : '--an-wall'})`);
      el.setAttribute('stroke-width', on ? 3 : 1.6);
      el.setAttribute('stroke-dasharray', on ? 'none' : '5 4');
      el.setAttribute('opacity', on ? 1 : 0.6);
    }
    plateau.setAttribute('opacity', fo ? 1 : 0.45);
    stageLabels.replaceChildren();
    for (const [a, b, name] of STAGES[key]) {
      svg('text', { x: cx((a + Math.min(b, 1)) / 2), y: C.y0 + 18 }, stageLabels).textContent = name;
      if (a > 0) svg('line', { x1: cx(a), x2: cx(a), y1: C.y0 - 4, y2: C.y0 + 4, style: 'stroke: var(--an-wall)', 'stroke-width': 1.6 }, stageLabels);
    }
    wall.setAttribute('d', fo
      ? `M${R.x1},${WIN.y0} V${R.yc} H${R.x0} V${R.yf} H${R.x1} V${WIN.y1}`
      : `M${R.x0},${R.yc} H${R.x1} V${R.yf} H${R.x0} Z`);
    glass.setAttribute('opacity', fo ? 0 : 1);
    winLabel.textContent = fo ? '窓(開)' : '窓(閉)';
  }

  function draw() {
    const fo = key === 'fo';
    const v = fo ? tempFo(t) : tempClosed(t);
    dot.setAttribute('cx', cx(t).toFixed(1)); dot.setAttribute('cy', cy(v).toFixed(1));
    cursorLine.setAttribute('x1', cx(t).toFixed(1)); cursorLine.setAttribute('x2', cx(t).toFixed(1));
    const st = STAGES[key].find(([a, b]) => t >= a && t < b) || STAGES[key][STAGES[key].length - 1];
    nowText.textContent = t <= 0 ? '着火' : `いまの段階: ${NOW[st[2]] || st[2]}`;

    // 煙層の厚さ(閉じた部屋では床の近くまで下がる)
    const H = R.yf - R.yc;
    const thick = fo ? H * (0.06 + 0.5 * smooth(0, 0.36, t) - 0.12 * smooth(0.8, 1, t)) : H * (0.06 + 0.84 * smooth(0, 0.42, t));
    smoke.setAttribute('height', thick.toFixed(1));

    // 物の上の炎
    let fh;
    if (fo) fh = t < 0.36 ? 14 + 100 * (t / 0.36) ** 1.6 : t < 0.74 ? 114 : 114 - 96 * smooth(0.74, 0.95, t);
    else fh = t < 0.28 ? 14 + 100 * (t / 0.36) ** 1.6 : (14 + 100 * (0.28 / 0.36) ** 1.6) * (1 - 0.86 * smooth(0.28, 0.46, t));
    const wob = playing ? 3 * Math.sin(ph * 2.3) : 0;
    flame.setAttribute('d', flameD(FUEL.x0 - 4, FUEL.x1 + 4, R.yf - FUEL.h, Math.max(R.yc + 2, R.yf - FUEL.h - fh + wob)));
    // フラッシュオーバー以後: 室内を火炎が満たす。最盛期は開口から火炎が出る
    fill.setAttribute('opacity', fo ? (0.8 * smooth(0.36, 0.44, t) * (1 - 0.85 * smooth(0.74, 0.97, t))).toFixed(2) : '0');
    outFlame.setAttribute('opacity', fo ? (smooth(0.43, 0.5, t) * (1 - smooth(0.72, 0.86, t))).toFixed(2) : '0');
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(1, t + dt / DUR); ph += dt * 6;
    draw();
    if (t >= 1) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = 1; draw();
    ctl.done(CASES.find(c => c.key === key).result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; ph = 0;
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
