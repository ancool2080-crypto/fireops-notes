// M1-L07 4-3「熱画像カメラ」の動く図(D-067)
// 東京消防庁の実験 [S-202 pp.3-6] の見え方を、目で見た面と熱画像の画面を並べて切り替える模式図。
// 画面の明るさは、温かい・冷たいの向きだけを示す(目盛りは付けない)。色と温度の対応は機種で違う [S-041 p.13]。
// 根太・野縁の所が周りより低い温度で映ることは、報告の図7・図8・図9 [S-202 pp.4-5]、放水した面が床(合板なしのフローリング)であることは [S-202 pp.2, 5] で確かめた(2026-12-22)。
// 決めて描いたもの: 明るさの差の大きさ、水がかかった範囲、火の位置、時間。
import { svg, uid, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth } from './lib.js';

export const SHOWS = ['約25℃', '107℃', '28℃'];

// amp は画面に出る明るさの差(大きい・小さいの順番だけを本文に合わせた)
const CASES = [
  { key: 'ceil', label: '天井', dur: 7, amp: 0.95, bar: '野縁', space: '天井裏',
    result: '天井裏が加熱されると、床面より明確に温度の上昇が映った。天井材が厚いほど、上昇は小さい。目で見ても、白煙などの特徴はなかった。野縁が透けて見えることは、内部に熱源がある大きな根拠になる。' },
  { key: 'floor', label: 'フローリング', dur: 7, amp: 0.36, bar: '根太', space: '床下',
    result: '床が厚く、表面が約25℃で異常に見えない場合でも、根太の位置が透けて見えるほどの温度差が映った。根太が透けて見えることは、内部に熱源がある大きな根拠になる。' },
  { key: 'tatami', label: '畳', dur: 7, amp: 0.06, bar: '根太', space: '床下',
    result: '畳は断熱性があり厚いため、表面の温度がほとんど上がらず、床下の燃焼を察知するのは難しい。映らないことは、火がない証拠にはならない。' },
  { key: 'wet', label: '水がかかった後', dur: 9.4, amp: 0.95, bar: '根太', space: '床下',
    result: '水がかかった部分は107℃から28℃に下がり、察知しにくくなった。直接かかっていない部分の低下は小さく、放水をやめると徐々に戻った。放水した直後の面が暗く映っても、中の火が消えたとは限らない。' },
];

const SX = 8, SW = 384, NB = 5;                                 // 断面の左、幅、根太の数
const PY = 104, PH = 84, PW = 186, PL = 8, PR = 206;            // 2つの画面の上、高さ、幅、左の画面、右の画面
const barU = i => (i + 0.5) / NB;                               // 根太の位置(幅を1とした割合)
const FL = [0.2, 0.4, 0.6, 0.8];                                // 炎の位置
const T_WET = [1.4, 2.6], T_STOP = 4.6, T_BACK = [5, 9];        // 放水で冷える、放水をやめる、戻っていく

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'ceil', t = 0, playing = false, ph = 0, acc = 0, r = rng(43);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '見る面', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 258',
    title: '天井裏や床下が加熱されたとき、目で見た面と熱画像の画面がどう違うかの模式図',
    desc: '上は天井または床の断面、下は左が目で見た面、右が熱画像の画面。天井は、天井裏が加熱されると画面に野縁の並びがはっきり映る。フローリングは、表面が約25℃でも根太の並びが透けて見える。畳は、床下が燃えていてもほとんど映らない。水がかかった部分は107℃から28℃に下がって暗くなり、放水をやめると徐々に戻る。どの場合も、目で見た面には白煙などの特徴がない。',
  });
  const ids = defs(root), d = root.querySelector('defs'), flameFill = `url(#${ids.flame})`;
  const HALO = 'fill: #ffffff; paint-order: stroke; stroke: rgba(0,0,0,.7); stroke-width: 3';
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  const op = (el, v) => el.setAttribute('opacity', Math.max(0, Math.min(1, v)).toFixed(2)), show = (el, on) => el.setAttribute('display', on ? 'inline' : 'none');

  // ---- 断面 ----
  svg('rect', { x: SX, y: 6, width: SW, height: 76, style: 'fill: var(--an-room)' }, root);
  const flames = FL.map(() => svg('path', { fill: flameFill }, root));
  const bars = Array.from({ length: NB }, (_, i) => svg('rect', { x: SX + SW * barU(i) - 7, width: 14, style: 'fill: var(--an-fuel)' }, root));
  const board = svg('rect', { x: SX, width: SW, style: 'fill: var(--an-item)' }, root), mat = svg('rect', { x: SX, width: SW, fill: '#8f9a63' }, root);
  const wetS = svg('rect', { x: SX + SW * 0.4, width: SW * 0.6, height: 3.5, style: 'fill: var(--an-water)' }, root);
  const spaceT = T({ x: 14 }), roomT = T({ x: 14 }, '室内'), barT = T({ x: 392, 'text-anchor': 'end' });

  // ---- 目で見た面 ----
  T({ x: PL + PW / 2, y: 99, 'text-anchor': 'middle', 'font-weight': 700 }, '目で見た面'); T({ x: PR + PW / 2, y: 99, 'text-anchor': 'middle', 'font-weight': 700 }, '熱画像の画面');
  const eye = svg('g', {}, root);
  svg('rect', { x: PL, y: PY, width: PW, height: PH, rx: 5, style: 'fill: var(--an-room)' }, eye);
  const looks = {
    ceil: svg('path', { d: `M${PL + PW * 0.5},${PY} V${PY + PH} M${PL},${PY + PH * 0.5} H${PL + PW}`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.2, opacity: 0.7 }, eye),
    floor: svg('g', {}, eye), tatami: svg('g', {}, eye),
  };
  svg('rect', { x: PL, y: PY, width: PW, height: PH, rx: 5, style: 'fill: var(--an-item)', opacity: 0.45 }, looks.floor);
  svg('path', { d: [1, 2, 3, 4, 5].map(i => `M${PL},${PY + PH * i / 6} H${PL + PW}`).join(' ') + [0, 1, 2, 3, 4, 5].map(i => ` M${PL + PW * (0.22 + 0.13 * ((i * 3) % 5))},${PY + PH * i / 6} v${PH / 6}`).join(''), fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 1.2 }, looks.floor);
  svg('rect', { x: PL, y: PY, width: PW, height: PH, rx: 5, fill: '#8f9a63', opacity: 0.55 }, looks.tatami);
  svg('path', { d: `M${PL},${PY + 3} H${PL + PW} M${PL},${PY + PH - 3} H${PL + PW} M${PL},${PY + PH / 2} H${PL + PW}`, fill: 'none', stroke: '#4f5a35', 'stroke-width': 5 }, looks.tatami);
  // 水がかかった範囲(左の縁は波打たせる)。u は面の幅を1とした割合
  const wetD = x0 => `M${x0 + PW * 0.4},${PY} c-9,14 8,22 -3,36 c-9,14 10,24 2,${PH - 36} H${x0 + PW} V${PY} Z`;
  const wetL = svg('path', { d: wetD(PL), style: 'fill: var(--an-water)' }, eye), drops = particlePool(svg('g', {}, eye), 'fill: var(--an-water)', 2.4);
  const eyeT = T({ x: PL + PW / 2, y: 204, 'text-anchor': 'middle' });

  // ---- 熱画像の画面(明るいほど温かい。明るさは向きだけ) ----
  const clip = uid('an-clip'), heat = uid('an-ir');
  svg('rect', { x: PR + 4, y: PY + 4, width: PW - 8, height: PH - 8, rx: 3 }, svg('clipPath', { id: clip }, d));
  const g = svg('linearGradient', { id: heat, x1: 0, x2: 1, y1: 0, y2: 0 }, d);
  for (let i = 0; i < NB; i++) for (const [k, o] of [[-0.05, 0.9], [-0.022, 0.28], [0.022, 0.28], [0.05, 0.9]]) svg('stop', { offset: (barU(i) + k).toFixed(3), 'stop-color': '#ffffff', 'stop-opacity': o }, g);
  svg('rect', { x: PR, y: PY, width: PW, height: PH, rx: 6, fill: '#101010', style: 'stroke: var(--an-wall)', 'stroke-width': 1.5 }, root);
  const ir = svg('g', { 'clip-path': `url(#${clip})` }, root);
  svg('rect', { x: PR, y: PY, width: PW, height: PH, fill: '#383838' }, ir);
  const glow = svg('rect', { x: PR, y: PY, width: PW, height: PH, fill: `url(#${heat})` }, ir), cool = svg('path', { d: wetD(PR), fill: '#262626' }, ir);
  T({ x: PR + PW / 2, y: 204, 'text-anchor': 'middle' }, '白いほど温かい');
  const tag = T({ y: PY + PH / 2 + 5, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, style: HALO });

  const line1 = T({ x: 200, y: 232, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 250, 'text-anchor': 'middle' });
  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  function lines() {
    const pick = L => L.find(([u]) => t < u).slice(1);
    if (key === 'wet') return pick([[T_WET[0], '床下が加熱され、はっきり映っている', ''], [T_STOP, '水がかかった部分は、暗くなる', '察知しにくくなる'], [99, '放水をやめると、徐々に戻る', '暗くても、中の火が消えたとは限らない']]);
    const start = [0.01, `${cur().space}は、まだ加熱されていない`, ''], mid = [4.4, `${cur().space}が加熱されていく`, '目で見ても、白煙などの特徴はない'];
    return pick([start, mid, { ceil: [99, '温度の上昇が、はっきり映る', '野縁が透けて見えれば、熱源の大きな根拠'], floor: [99, '表面が約25℃でも、根太が透けて見える', '内部に熱源がある、大きな根拠になる'], tatami: [99, '畳は、床下が燃えていても映りにくい', '映らないことは、火がない証拠にならない'] }[key]]);
  }

  function draw() {
    const c = cur(), ceil = key === 'ceil', tatami = key === 'tatami', wet = key === 'wet', wob = playing ? Math.sin(ph * 1.6) : 0;
    [line1.textContent, line2.textContent] = lines();
    // 断面: 天井は上が天井裏、床は下が床下
    const by = ceil ? 50 : tatami ? 40 : 32, bh = 7, jy = ceil ? 36 : by + bh, jh = 14, base = ceil ? 50 : 82;
    board.setAttribute('y', by); board.setAttribute('height', bh); mat.setAttribute('y', 26); mat.setAttribute('height', 14); show(mat, tatami);
    for (const b of bars) { b.setAttribute('y', jy); b.setAttribute('height', jh); }
    spaceT.textContent = c.space; spaceT.setAttribute('y', ceil ? 24 : 76); roomT.setAttribute('y', ceil ? 76 : 21);
    barT.textContent = c.bar; barT.setAttribute('y', jy + 12);
    const lit = wet ? 1 : smooth(0.1, 1.6, t), h = wet ? 1 : smooth(0.8, 4.2, t);
    flames.forEach((f, i) => { const x = SX + SW * FL[i], top = base - (ceil ? 34 : 38) * (0.55 + 0.45 * h) - 2 * wob * (i % 2 ? 1 : -1); f.setAttribute('d', flameD(x - 17, x + 17, base, top)); op(f, lit); });
    // 目で見た面
    show(looks.ceil, ceil); show(looks.floor, key === 'floor' || wet); show(looks.tatami, tatami);
    const w = wet ? smooth(...T_WET, t) : 0, back = wet ? 0.6 * smooth(...T_BACK, t) : 0;
    op(wetL, 0.35 * w * (1 - 0.5 * smooth(...T_BACK, t))); op(wetS, w * (1 - 0.5 * smooth(...T_BACK, t))); wetS.setAttribute('y', by - 3.5);
    eyeT.textContent = !wet ? '白煙などは見えない' : t > T_WET[0] && t < T_STOP ? '放水している' : t >= T_STOP ? '放水をやめた' : '';
    // 熱画像の画面
    op(glow, c.amp * h); op(cool, 0.96 * w * (1 - back));
    const L = key === 'floor' && h > 0.9 ? ['約25℃', 0.5] : wet && t < T_WET[0] + 0.3 ? ['107℃', 0.7] : wet && w > 0.9 && t < T_BACK[0] ? ['28℃', 0.7] : null;
    tag.textContent = L ? L[0] : ''; if (L) tag.setAttribute('x', PR + PW * L[1]);
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    if (key === 'wet' && t > T_WET[0] - 0.2 && t < T_STOP) { acc += dt * 45; while (acc >= 1) { acc--; drops.add({ x: PL + PW * (0.46 + 0.52 * r()), y: PY + 4 + r() * (PH - 14), vx: 0, vy: 14, life: 0.5 }); } }
    drops.step(dt);
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; drops.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; r = rng(43); drops.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
