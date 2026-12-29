// M1-L05 4-1「合成素材の家具はなぜ速いか」の動く図(D-066)
// UL の居室実験の3組 [S-002 pp.870-871, 887] を、2つの部屋を並べて同じ時計で進める模式図。
// 時計は実験の時刻どおりで、速さはずっと一定(100倍)。早送りや止める所は作らない(時間の差そのものを見せるため)。
// 3組目の天然素材の部屋は、着火から30分で消火された [S-002 p.878] ので、時計を30分で止める(D-081)。
// 消防隊の到着の見積もり(4-2、着火から約10分、米国)[S-002 pp.885-886] を破線で重ねる(D-067)。
// 途中の炎と煙の大きさは決めて描いた。フラッシュオーバーの後の燃え方は描かない(部屋を薄くする)。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth } from './lib.js';

export const SHOWS = ['3.7×3.7 m', '2.4 m', '4.0×5.5 m', '3分40秒', '29分30秒', '4分45秒', '34分15秒', '3分20秒', '100倍', '30分で消火', '約10分'];

const SPEED = 100;       // 再生の1秒 = 実験の100秒
const T_MAX = 35 * 60;   // 時間の軸の終わり(35分)
const ARRIVE = 10 * 60;  // 到着の見積もり(実験の値ではない)
const TAIL = 1.4;        // 時計が止まった後、最後の様子を見せる秒数
const NOTE = '米国の見積もりでは、消防隊の到着は着火から約10分後で、合成素材の部屋のフラッシュオーバーはそれより前に起きている。米国の家具と居室での値で、国内の家具での値は本ノートでは確認できていない。';

const CASES = [
  { key: 's1', label: '1組目', room: '3.7×3.7 m・天井高 2.4 m の部屋', syn: 220, nat: 1770,
    result: `合成素材の部屋は3分40秒、天然素材の部屋は29分30秒でフラッシュオーバーした。可燃物の量はほぼ同じか、天然素材の部屋のほうが重かった。${NOTE}` },
  { key: 's2', label: '2組目', room: '3.7×3.7 m・天井高 2.4 m の部屋', syn: 285, nat: 2055,
    result: `合成素材の部屋は4分45秒、天然素材の部屋は34分15秒でフラッシュオーバーした。可燃物の量はほぼ同じか、天然素材の部屋のほうが重かった。${NOTE}` },
  { key: 's3', label: '3組目(広い部屋)', room: '4.0×5.5 m の部屋', syn: 200, nat: null, end: 1800,
    result: `合成素材の部屋は3分20秒でフラッシュオーバーした。天然素材の部屋はフラッシュオーバーせず、着火から30分で消火された。フラッシュオーバーしなかったのは、同時に燃える燃料が少なく、煙層が離れた家具を着火させるほど熱くならなかったためである。${NOTE}` },
];

// 部屋の断面(SVG の座標)。右の壁に床からの開口、2部屋とも同じ形
const W = 156, YC = 48, YF = 149, LINTEL = 61;
const LEFT = 14, RIGHT = 210;
const SOFA = { x0: 10, x1: 54, h: 16 };
const ITEMS = [{ x0: 72, x1: 96, h: 12 }, { x0: 112, x1: 136, h: 22 }];
const BASE = YF - SOFA.h;
// 時間の棒
const B = { x0: 56, x1: 380, ySyn: 206, yNat: 230, h: 18, yAxis: 254 };
const bx = e => B.x0 + (B.x1 - B.x0) * (e / T_MAX);
const mmss = e => { const s = Math.round(e); return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`; };

/** 部屋を1つ作る。draw({ u, fo, spreads, wob }) で描き直す。u はフラッシュオーバーまでの進み具合(0〜1) */
function makeRoom(root, ox, ids) {
  const g = svg('g', {}, root), x1 = ox + W, flameFill = `url(#${ids.flame})`;
  svg('rect', { x: ox, y: YC, width: W, height: YF - YC, style: 'fill: var(--an-room)' }, g);
  const smoke = svg('rect', { x: ox, y: YC, width: W, height: 0, fill: `url(#${ids.smoke})` }, g);
  svg('rect', { x: ox + SOFA.x0, y: BASE, width: SOFA.x1 - SOFA.x0, height: SOFA.h, rx: 4, style: 'fill: var(--an-fuel)' }, g);
  for (const it of ITEMS) svg('rect', { x: ox + it.x0, y: YF - it.h, width: it.x1 - it.x0, height: it.h, rx: 2, style: 'fill: var(--an-item)' }, g);
  const flame = svg('path', { fill: flameFill }, g);
  const items = ITEMS.map(() => svg('path', { fill: flameFill, opacity: 0 }, g));
  const ceil = svg('path', { fill: flameFill, opacity: 0 }, g);
  const fill = svg('rect', { x: ox, y: YC, width: W, height: YF - YC, fill: flameFill, opacity: 0 }, g);
  const smokeP = particlePool(svg('g', {}, g), 'fill: var(--an-smoke-top)', 2.6);
  const out = svg('path', { fill: flameFill, opacity: 0 }, g);
  svg('path', { d: `M${x1},${LINTEL} V${YC} H${ox} V${YF} H${x1 + 20}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 3.5 }, g);
  let acc = 0;
  return {
    smokeP,
    draw({ u, fo, spreads, wob, dim }) {
      // 途中は、フラッシュオーバーまでの時間に合わせて同じ割合で育つ。広がらない部屋では、炎も煙層も途中で頭打ちにする
      const grow = spreads ? u ** 1.8 : 0.42 * smooth(0, 0.7, u);
      const top = BASE - 7 - (BASE - 7 - YC - 2) * grow;
      flame.setAttribute('d', flameD(ox + SOFA.x0 - 2, ox + SOFA.x1 + 2, BASE, Math.max(YC + 2, top + 1.8 * wob)));
      smoke.setAttribute('height', (6 + 50 * (spreads ? Math.min(1, u * 1.15) : 0.6 * smooth(0, 0.6, u))).toFixed(1));
      const c = spreads ? smooth(0.86, 1, u) : 0;
      const xl = ox + 2, w = 50 + (W - 56) * c, y = YC + 2, th = 9 + wob;
      ceil.setAttribute('d', `M${xl},${y} H${(xl + w).toFixed(1)} C${(xl + w * 0.94).toFixed(1)},${y + th * 0.6} ${(xl + w * 0.8).toFixed(1)},${y + th * 0.9} ${(xl + w * 0.6).toFixed(1)},${y + th * 0.8} S${(xl + w * 0.2).toFixed(1)},${y + th * 1.2} ${xl},${y + th * 1.4} Z`);
      ceil.setAttribute('opacity', smooth(0, 0.15, c).toFixed(2));
      ITEMS.forEach((it, i) => {
        items[i].setAttribute('d', flameD(ox + it.x0 - 2, ox + it.x1 + 2, YF - it.h, YF - it.h - 24 - 2 * wob));
        items[i].setAttribute('opacity', (spreads ? smooth(0.95, 1, u) : 0).toFixed(2));
      });
      fill.setAttribute('opacity', (0.78 * fo).toFixed(2));
      out.setAttribute('d', `M${x1},${LINTEL + 40} C${x1 + 12},${LINTEL + 34} ${x1 + 22 + wob},${LINTEL + 12} ${x1 + 23 + wob},${LINTEL - 14} C${x1 + 14},${LINTEL + 2} ${x1 + 7},${LINTEL} ${x1},${LINTEL + 1} Z`);
      out.setAttribute('opacity', fo.toFixed(2));
      g.setAttribute('opacity', (1 - 0.55 * dim).toFixed(2));
    },
    emit(dt, r, u, stop) {
      acc += stop ? 0 : dt * 9 * smooth(0.12, 0.4, u);
      while (acc >= 1) { acc--; smokeP.add({ x: x1 - 3, y: LINTEL + 3 + r() * 16, vx: 20, vy: -3, life: 0.9 }); }
      smokeP.step(dt, p => { if (p.x > x1 + 2) p.vy = -26; });
    },
    reset() { acc = 0; smokeP.clear(); },
  };
}

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 's1', t = 0, playing = false, ph = 0, r = rng(17);
  const cur = () => CASES.find(c => c.key === key);
  const endE = () => cur().nat ?? cur().end;            // 時計を止める時刻(実験の秒)
  const dur = () => endE() / SPEED + TAIL;

  caseButtons(stage, '実験の組', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 298',
    title: '合成素材と天然素材の家具の部屋の、フラッシュオーバーまでの時間の模式図',
    desc: '同じ大きさの2つの部屋の断面を並べ、同じ時計で進める。左は合成素材の家具、右は天然素材の家具。1組目は合成3分40秒と天然29分30秒、2組目は合成4分45秒と天然34分15秒、3組目は合成3分20秒で、天然素材の部屋はフラッシュオーバーせず、30分で消火された。下の2本の棒が、着火からフラッシュオーバーまでの時間の長さを示す。棒に重ねた破線は、消防隊の到着の見積もり(着火から約10分、米国)である。',
  });
  const ids = defs(root);
  const label = (attrs, parent = root) => svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent);
  const roomText = label({ x: 200, y: 16, 'text-anchor': 'middle' });
  label({ x: LEFT + W / 2, y: 38, 'text-anchor': 'middle', 'font-weight': 700 }).textContent = '合成素材の家具';
  label({ x: RIGHT + W / 2, y: 38, 'text-anchor': 'middle', 'font-weight': 700 }).textContent = '天然素材の家具';
  const syn = makeRoom(root, LEFT, ids), nat = makeRoom(root, RIGHT, ids);
  const synText = label({ x: LEFT + W / 2, y: 168, 'text-anchor': 'middle' });
  const natText = label({ x: RIGHT + W / 2, y: 168, 'text-anchor': 'middle' });
  const clock = label({ x: 200, y: 194, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700 });
  label({ x: 394, y: 194, 'text-anchor': 'end' }).textContent = '100倍の速さ';

  // 着火からの時間の棒
  for (let m = 0; m <= 30; m += 10) {
    svg('line', { x1: bx(m * 60), x2: bx(m * 60), y1: B.yNat - 2, y2: B.yAxis, style: 'stroke: var(--an-wall)', 'stroke-width': 1, opacity: 0.6 }, root);
    label({ x: bx(m * 60), y: B.yAxis + 16, 'text-anchor': 'middle' }).textContent = `${m}分`;
  }
  label({ x: 50, y: B.ySyn + 14, 'text-anchor': 'end' }).textContent = '合成';
  label({ x: 50, y: B.yNat + 14, 'text-anchor': 'end' }).textContent = '天然';
  const synBar = svg('rect', { x: B.x0, y: B.ySyn, height: B.h, rx: 3, style: 'fill: var(--an-heat)' }, root);
  const natBar = svg('rect', { x: B.x0, y: B.yNat, height: B.h, rx: 3, style: 'fill: var(--an-crew)' }, root);
  svg('line', { x1: bx(ARRIVE), x2: bx(ARRIVE), y1: B.ySyn - 5, y2: B.yAxis + 2, style: 'stroke: var(--an-edge)', 'stroke-width': 2.4, 'stroke-dasharray': '6 3' }, root);
  label({ x: bx(ARRIVE), y: B.yAxis + 35, 'text-anchor': 'middle', style: 'fill: var(--an-edge)' }).textContent = '消防隊の到着の見積もり(米国、約10分)';
  // 破線と重なっても読めるように、地の色で縁を取る
  const synTime = label({ y: B.ySyn + 14, 'font-weight': 700, style: 'fill: var(--an-label); paint-order: stroke; stroke: var(--surface2); stroke-width: 5' });
  const natTime = svg('text', { y: B.yNat + 14, 'text-anchor': 'end', 'font-size': 14, 'font-weight': 700, style: 'fill: var(--an-room)' }, root);

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function draw() {
    const c = cur(), e = Math.min(t * SPEED, endE());
    const since = f => t - f / SPEED;               // フラッシュオーバーからの再生の秒
    const wob = playing ? Math.sin(ph * 2.3) : 0;
    const started = t > 0;
    roomText.textContent = c.room;

    const synFo = started ? smooth(0, 0.3, since(c.syn)) : 0;
    const synDim = smooth(1.2, 1.9, since(c.syn));
    syn.draw({ u: Math.min(1, e / c.syn), fo: synFo, spreads: true, wob: synDim > 0 ? 0 : wob, dim: synDim });
    synText.textContent = !started ? '着火' : e < c.syn ? '火が育つ' : 'フラッシュオーバー';
    synText.setAttribute('font-weight', e >= c.syn ? 700 : 400);

    const natFo = c.nat && started ? smooth(0, 0.3, since(c.nat)) : 0;
    nat.draw({ u: Math.min(1, e / endE()), fo: natFo, spreads: c.nat != null, wob, dim: 0 });
    const natDone = started && e >= endE();
    natText.textContent = !started ? '着火' : c.nat ? (natDone ? 'フラッシュオーバー' : '火が育つ') : natDone ? '30分で消火' : '離れた家具は着火しない'; // いつ頭打ちになったかは本文にないので、途中の時刻では文を変えない
    natText.setAttribute('font-weight', natDone ? 700 : 400);

    clock.textContent = `着火から ${mmss(e)}`;
    const se = Math.min(e, c.syn);
    synBar.setAttribute('width', (bx(se) - B.x0).toFixed(1));
    synTime.setAttribute('x', (bx(c.syn) + 6).toFixed(1));
    synTime.textContent = started && e >= c.syn ? mmss(c.syn) : '';
    natBar.setAttribute('width', (bx(e) - B.x0).toFixed(1));
    natTime.setAttribute('x', (bx(endE()) - 6).toFixed(1));
    natTime.textContent = natDone ? (c.nat ? mmss(c.nat) : 'フラッシュオーバーせず') : '';
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(dur(), t + dt); ph += dt * 6;
    const c = cur(), e = Math.min(t * SPEED, endE());
    syn.emit(dt, r, e / c.syn, e >= c.syn);
    nat.emit(dt, r, e / endE(), c.nat != null && e >= c.nat);
    draw();
    if (t >= dur()) { finish(); return false; }
    return true;
  }

  function finish() {
    playing = false; t = dur(); syn.smokeP.clear(); nat.smokeP.clear(); draw();
    ctl.done(cur().result);
  }

  function reset() {
    tk.stop(); playing = false; t = 0; ph = 0; r = rng(17);
    syn.reset(); nat.reset();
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
