// M1-L03 4-2「成立条件と判定の目安」の動く図(D-066)
// 天井下(煙層)の温度と床面の放射受熱量の針を順に上げ、よく使われる目安(約600℃・約20 kW/m²、天井高2.5〜3.0 mの部屋)と、
// 実験でフラッシュオーバーと判定された値の範囲(450〜771℃、多くは600〜700℃ / 15〜33 kW/m²、多くは20超)を示す [S-034 p.90]。
// 2本の針は順に動かす。同じ時刻の値の組ではない(ある温度のときの受熱量を示すものではない)。
import { svg, ticker, reduceMotion, stageSvg, playControls, smooth } from './lib.js';

export const SHOWS = ['約600℃', '600〜700℃', '450', '771℃', '約20', 'kW/m²', '15', '33', '2.5〜3.0 m', '5〜10秒', '100℃'];

const RESULT = 'よく使われる目安は、天井下で約600℃、床面で約20 kW/m²(天井高2.5〜3.0 mの部屋の値)。実験でフラッシュオーバーと判定された値は、450〜771℃、15〜33 kW/m²に広がる。判定の時刻にも5〜10秒の幅があり、その間に室温は100℃ほど変わりうる。';

const BX0 = 24, BX1 = 376;   // 目盛りの帯の左右
// keys: [その針の再生の秒, 値, いまの文]。値は keys の間をなめらかにつなぐ
const GAUGES = [
  { title: '天井下(煙層)の温度', y: 22, max: 900, lo: 450, hi: 771, many: [600, 700], guide: 600,
    guideText: '目安 約600℃', loText: '450℃', hiText: '771℃',
    keys: [[0, 20, 'rise'], [1.4, 450, 'lo'], [2.6, 450, 'lo'], [3.2, 600, 'guide'], [4.4, 600, 'guide'], [5.0, 700, 'many'], [5.5, 771, 'hi'], [6.6, 771, 'hi']],
    text: {
      rise: ['天井下の温度が上がっていく', ''],
      lo: ['450℃: 実験で測られた範囲の下端', '600℃に届かずにフラッシュオーバーした実験もある'],
      guide: ['約600℃: よく使われる目安', '天井高2.5〜3.0 mの部屋の値'],
      many: ['600〜700℃: 多くの実験はこの間', ''],
      hi: ['771℃: 測られた範囲の上端', 'ばらつきは大きい'],
    } },
  { title: '床面の放射受熱量', y: 132, max: 40, lo: 15, hi: 33, many: [20, 33], guide: 20,
    guideText: '目安 約20 kW/m²', loText: '15', hiText: '33 kW/m²',
    keys: [[0, 0, 'rise'], [1.2, 15, 'lo'], [2.4, 15, 'lo'], [2.9, 20, 'guide'], [4.1, 20, 'guide'], [4.9, 31, 'many'], [5.2, 33, 'hi'], [6.4, 33, 'hi']],
    text: {
      rise: ['床面の放射受熱量が上がっていく', ''],
      lo: ['15 kW/m²: 実験で測られた範囲の下端', '20 kW/m²に届かずにフラッシュオーバーした実験もある'],
      guide: ['約20 kW/m²: よく使われる目安', '天井高2.5〜3.0 mの部屋の値'],
      many: ['多くの実験は20 kW/m²を超えていた', ''],
      hi: ['33 kW/m²: 測られた範囲の上端', 'ばらつきは大きい'],
    } },
];
const GAP = 0.3;                                         // 1本目と2本目の間(秒)
const START2 = GAUGES[0].keys.at(-1)[0] + GAP;
const DUR = START2 + GAUGES[1].keys.at(-1)[0];

/** その針の再生の秒 s での [値, いまの文の鍵]。動いている間は、出たところの文のまま(「多く」の帯へ入るときだけ先に変える) */
function valueAt(g, s) {
  const k = g.keys;
  if (s <= 0) return [k[0][1], k[0][2]];
  for (let i = 1; i < k.length; i++) {
    const [s0, v0, n0] = k[i - 1], [s1, v1, n1] = k[i];
    if (s < s1) return [v0 + (v1 - v0) * smooth(s0, s1, s), n1 === 'many' ? n1 : n0];
  }
  const last = k.at(-1);
  return [last[1], last[2]];
}

export function mount(stage) {
  const reduce = reduceMotion();
  let t = 0, playing = false;

  const root = stageSvg(stage, {
    viewBox: '0 0 400 280',
    title: 'フラッシュオーバーの判定の目安と、実験で測られた範囲の模式図',
    desc: '上の帯は天井下(煙層)の温度、下の帯は床面の放射受熱量。それぞれに、よく使われる目安(約600℃、約20 kW/m²)の線と、実験でフラッシュオーバーと判定された値の範囲(450〜771℃、15〜33 kW/m²)の帯、多くの実験が入る濃い帯がある。針が順に上がり、範囲の下端、目安、範囲の上端を通る。',
  });

  const parts = GAUGES.map(g => {
    const gx = v => BX0 + (BX1 - BX0) * (v / g.max);
    const grp = svg('g', {}, root);
    const y = g.y;
    svg('text', { x: BX0, y, 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-label)' }, grp).textContent = g.title;
    const guideLabel = svg('text', { x: gx(g.guide), y: y + 22, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, grp);
    guideLabel.textContent = g.guideText;
    svg('rect', { x: BX0, y: y + 30, width: BX1 - BX0, height: 20, rx: 4, style: 'fill: var(--an-room); stroke: var(--an-wall)', 'stroke-width': 1.2 }, grp);
    const band = svg('rect', { x: gx(g.lo), y: y + 30, width: gx(g.hi) - gx(g.lo), height: 20, style: 'fill: var(--an-heat)', opacity: 0.22 }, grp);
    svg('rect', { x: gx(g.many[0]), y: y + 30, width: gx(g.many[1]) - gx(g.many[0]), height: 20, style: 'fill: var(--an-heat)', opacity: 0.5 }, grp);
    const merc = svg('rect', { x: BX0 + 2, y: y + 37, height: 6, width: 0, rx: 3, style: 'fill: var(--an-crew)' }, grp);
    svg('line', { x1: gx(g.guide), x2: gx(g.guide), y1: y + 26, y2: y + 54, style: 'stroke: var(--an-label)', 'stroke-width': 2 }, grp);
    const needle = svg('line', { y1: y + 25, y2: y + 55, style: 'stroke: var(--an-crew)', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, grp);
    const below = svg('g', { 'font-size': 14, 'text-anchor': 'middle', style: 'fill: var(--an-label)' }, grp);
    svg('text', { x: gx(g.lo), y: y + 68 }, below).textContent = g.loText;
    svg('text', { x: (gx(g.many[0]) + gx(g.many[1])) / 2, y: y + 68 }, below).textContent = '多く';
    svg('text', { x: gx(g.hi), y: y + 68 }, below).textContent = g.hiText;
    svg('path', { d: `M${gx(g.lo)},${y + 73} V${y + 78} H${gx(g.hi)} V${y + 73}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.4 }, grp);
    svg('text', { x: (gx(g.lo) + gx(g.hi)) / 2, y: y + 95 }, below).textContent = '実験で測られた範囲';
    return { g, gx, grp, guideLabel, band, merc, needle };
  });
  const line1 = svg('text', { x: 200, y: 250, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, style: 'fill: var(--an-label)' }, root);
  const line2 = svg('text', { x: 200, y: 271, 'text-anchor': 'middle', 'font-size': 14, style: 'fill: var(--an-label)' }, root);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const which = t < START2 ? 0 : 1;
    const local = [t, t - START2];
    let now = null;
    parts.forEach((p, i) => {
      const s = i === 0 ? Math.min(local[0], p.g.keys.at(-1)[0]) : local[1];
      const [v, name] = valueAt(p.g, s);
      p.merc.setAttribute('width', Math.max(0, p.gx(v) - BX0 - 2).toFixed(1));
      p.needle.setAttribute('x1', p.gx(v).toFixed(1)); p.needle.setAttribute('x2', p.gx(v).toFixed(1));
      const active = t > 0 && t < DUR && i === which;
      p.grp.setAttribute('opacity', t > 0 && t < DUR && !active ? 0.5 : 1);
      p.band.setAttribute('opacity', active && (name === 'lo' || name === 'hi') ? 0.34 : 0.22);
      p.guideLabel.setAttribute('font-weight', active && name === 'guide' ? 700 : 400);
      if (active) now = p.g.text[name];
    });
    if (t <= 0) now = ['天井下の温度と床面の放射受熱量', 'それぞれの目安と、実験で測られた範囲'];
    if (t >= DUR) now = ['目安は1つの値、実験の値には幅がある', ''];
    line1.textContent = now[0]; line2.textContent = now[1];
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(DUR, t + dt);
    draw();
    if (t >= DUR) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = DUR; draw();
    ctl.done(RESULT);
  }

  function reset() {
    tk.stop(); playing = false; t = 0;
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
