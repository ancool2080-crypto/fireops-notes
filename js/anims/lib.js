// FireOps Notes — 動く図の共通部品(D-066)
// 図は1本ずつ app/js/anims/<ID>.js に置き、mount(stage) で描く。外部ライブラリは使わない。
// 決まり: 自動では再生しない / 動きを減らす設定では最後の状態を出す / 画面から外れたら止める / 音は出さない。
// 色は app.css の .anim の変数(--an-*)を使い、ライト・ダーク表示に合わせる。

const SVG_NS = 'http://www.w3.org/2000/svg';
let uidCount = 0;

/** 同じ画面に図が複数あっても重ならない id を作る */
export const uid = prefix => `${prefix}-${++uidCount}`;

export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** SVG の要素を作る。style はそのまま文字列で渡す(CSS 変数を使うため) */
export function svg(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** HTML の要素を作る */
export function html(tag, attrs = {}, parent = null, text = null) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, String(v));
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

/** 毎回同じ並びになる乱数(再生のたびに同じ動きにする) */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * 描画の繰り返し。onFrame(dt秒) が false を返すと止まる。
 * 図が画面から外れている間は止め、画面から消えたら(別のページへ移ったら)終える。
 */
export function ticker(stage, onFrame) {
  let raf = 0, last = 0, running = false, visible = true;
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible && running && !raf) kick(); })
    : null;
  io?.observe(stage);
  const frame = now => {
    raf = 0;
    if (!stage.isConnected) { running = false; io?.disconnect(); return; }
    // 描画のこまの時刻は、再生ボタンを押した時刻より少し前になることがあるので、負にならないようにする
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (onFrame(dt) === false) { running = false; return; }
    if (running && visible) raf = requestAnimationFrame(frame);
  };
  const kick = () => { last = performance.now(); raf = requestAnimationFrame(frame); };
  return {
    start() { if (running) return; running = true; if (visible) kick(); },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    get running() { return running; },
  };
}

/** 図の土台: 題と説明つきの SVG */
export function stageSvg(stage, { viewBox, title, desc }) {
  const root = svg('svg', { viewBox, role: 'img' });
  const tid = uid('an-t'), did = uid('an-d');
  root.setAttribute('aria-labelledby', `${tid} ${did}`);
  svg('title', { id: tid }, root).textContent = title;
  svg('desc', { id: did }, root).textContent = desc;
  stage.appendChild(root);
  return root;
}

/** 場合の切り替えボタン(押されているものを aria-pressed で示す) */
export function caseButtons(stage, label, cases, current, onPick) {
  const box = html('div', { class: 'anim-cases', role: 'group', 'aria-label': label }, stage);
  const btns = cases.map(c => {
    const b = html('button', { type: 'button', class: 'btn small', 'aria-pressed': String(c.key === current) }, box, c.label);
    b.addEventListener('click', () => { btns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); onPick(c.key); });
    return b;
  });
  return btns;
}

/** 再生・最初に戻すのボタンと、終わったときの1文 */
export function playControls(stage, { onPlay, onReset }) {
  const box = html('div', { class: 'anim-ctrl' }, stage);
  const play = html('button', { type: 'button', class: 'btn small primary' }, box, '▶ 再生');
  const reset = html('button', { type: 'button', class: 'btn small' }, box, '最初に戻す');
  const result = html('p', { class: 'anim-result', 'aria-live': 'polite' }, stage);
  play.addEventListener('click', onPlay);
  reset.addEventListener('click', onReset);
  return {
    setPlaying(p) { play.textContent = p ? '再生中…' : '▶ 再生'; play.disabled = p; },
    done(text) { play.textContent = '▶ もう一度'; play.disabled = false; result.textContent = text; },
    clear() { play.textContent = '▶ 再生'; play.disabled = false; result.textContent = ''; },
  };
}

/**
 * 量の目盛り。途中の値は数値で出さず、marks の位置にだけ印と文字を付ける。
 * marks は [{ v, text }](v は max と同じ単位)。既定は、はじめを1とした「はじめ」の印
 */
export function meter(stage, label, max, marks = [{ v: 1, text: 'はじめ' }]) {
  const box = html('div', { class: 'anim-meter', 'aria-hidden': 'true' }, stage);
  html('span', { class: 'anim-meter-label' }, box, label);
  const bar = html('div', { class: 'anim-bar' }, box);
  const fill = html('i', {}, bar);
  const pos = v => `left:${((100 * v) / max).toFixed(1)}%`;
  for (const m of marks) { html('b', { style: pos(m.v) }, bar); html('small', { style: pos(m.v) }, bar, m.text); }
  return { set(v) { fill.style.width = `${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(1)}%`; } };
}

// ---------- 区画の断面で使う部品 ----------

/** 煙層・炎のグラデーションと矢印。返す id を fill="url(#...)" で使う */
export function defs(root) {
  const d = svg('defs', {}, root);
  const smoke = uid('an-smoke'), flameId = uid('an-flame'), arrow = uid('an-arrow');
  const g1 = svg('linearGradient', { id: smoke, x1: 0, y1: 0, x2: 0, y2: 1 }, d);
  svg('stop', { offset: 0, style: 'stop-color: var(--an-smoke-top); stop-opacity: .94' }, g1);
  svg('stop', { offset: 1, style: 'stop-color: var(--an-smoke-bottom); stop-opacity: .82' }, g1);
  const g2 = svg('linearGradient', { id: flameId, x1: 0, y1: 1, x2: 0, y2: 0 }, d);
  svg('stop', { offset: 0, 'stop-color': '#d9480f' }, g2);
  svg('stop', { offset: 0.55, 'stop-color': '#f08c00' }, g2);
  svg('stop', { offset: 1, 'stop-color': '#ffd43b', 'stop-opacity': 0.9 }, g2);
  const m = svg('marker', { id: arrow, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, d);
  svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#ffffff' }, m);
  const heat = uid('an-heat');
  const mh = svg('marker', { id: heat, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, d);
  svg('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill: var(--an-heat)' }, mh);
  return { smoke, flame: flameId, arrow, heat };
}

/**
 * 放射を表す波線の矢印(y0 から y1 へ、上から下)。markerId は defs() の heat。
 * 返す path の stroke-dashoffset を減らしていくと、矢印の向きに流れて見える
 */
export function heatArrow(parent, x, y0, y1, markerId) {
  const n = Math.max(1, Math.round((y1 - y0 - 6) / 16)), h = (y1 - y0 - 6) / n;
  let d = `M${x},${y0} q5,${(h / 2).toFixed(1)} 0,${h.toFixed(1)}`;
  for (let i = 1; i < n; i++) d += ` t0,${h.toFixed(1)}`;
  d += ' l0,6';
  return svg('path', { d, fill: 'none', style: 'stroke: var(--an-heat)', 'stroke-width': 2.2, 'stroke-dasharray': '7 4', 'stroke-linecap': 'round', 'marker-end': `url(#${markerId})` }, parent);
}

/** 膝をついて筒先を構えた隊員。(x, floorY) は膝の下の床の位置。筒先の先の座標を返す */
export function crewKneeling(parent, x, floorY) {
  const g = svg('g', { style: 'fill: var(--an-crew)' }, parent);
  const y = floorY;
  svg('path', { d: `M${x - 44},${y - 4} C${x - 20},${y - 4} ${x - 18},${y - 52} ${x + 2},${y - 74}`, fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, parent);
  svg('circle', { cx: x - 8, cy: y - 108, r: 9.5 }, g);
  svg('path', { d: `M${x - 17},${y - 98} L${x + 2},${y - 98} L${x + 5},${y - 56} L${x - 17},${y - 54} Z` }, g);
  svg('path', { d: `M${x - 15},${y - 56} L${x + 7},${y - 58} L${x + 28},${y - 36} L${x + 28},${y} L${x + 18},${y} L${x + 16},${y - 28} L${x - 2},${y - 34} L${x - 12},${y} L${x - 22},${y} Z` }, g);
  svg('line', { x1: x + 2, y1: y - 74, x2: x + 26, y2: y - 81, style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, parent);
  return { x: x + 27, y: y - 81 };
}

/** 炎の形の path。x0〜x1 の幅で、base(根元)から top(先)まで */
export function flameD(x0, x1, base, top) {
  const w = x1 - x0, h = base - top;
  return `M${x0 + w * 0.08},${base} C${x0 + w * 0.17},${base - h * 0.55} ${x0 + w * 0.37},${base - h * 0.4} ${x0 + w * 0.42},${base - h * 0.8}`
    + ` C${x0 + w * 0.5},${base - h * 0.5} ${x0 + w * 0.62},${base - h * 0.7} ${x0 + w * 0.68},${top}`
    + ` C${x0 + w * 0.75},${base - h * 0.55} ${x0 + w * 0.95},${base - h * 0.4} ${x0 + w * 0.92},${base} Z`;
}

/** 燃えている物と炎。flicker(dt) で炎をゆらす。flame は炎の要素(はじめは隠しておく、などに使う) */
export function fuelAndFlame(parent, { x0, x1, floorY, height, flameTop, gradId }) {
  svg('rect', { x: x0, y: floorY - height, width: x1 - x0, height, rx: 5, style: 'fill: var(--an-fuel)' }, parent);
  const base = floorY - height, cx = (x0 + x1) / 2;
  const f = svg('path', { d: flameD(x0, x1, base, flameTop), fill: `url(#${gradId})` }, parent);
  let ph = 0, acc = 0;
  return {
    flame: f,
    flicker(dt) {
      acc += dt; if (acc < 0.09) return; acc = 0; ph += 0.5;
      f.setAttribute('transform', `translate(${cx} ${base}) scale(${(1 + 0.04 * Math.sin(ph)).toFixed(3)} ${(1 + 0.08 * Math.sin(ph * 1.7)).toFixed(3)}) translate(${-cx} ${-base})`);
    },
  };
}

/**
 * 流れの粒(煙・空気など)。add({ x, y, vx, vy, life }) で足し、step(dt, field) で動かす。
 * field(p, dt) で粒の速さを場所に合わせて変えられる。粒は life 秒で消える
 */
export function particlePool(parent, style, r = 2.4) {
  const ps = [];
  return {
    add(p) { p.age = 0; p.el = svg('circle', { r: p.r || r, style }, parent); ps.push(p); },
    step(dt, field) {
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.age += dt;
        if (field) field(p, dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.age >= p.life) { p.el.remove(); ps.splice(i, 1); continue; }
        p.el.setAttribute('cx', p.x.toFixed(1)); p.el.setAttribute('cy', p.y.toFixed(1));
        p.el.setAttribute('opacity', Math.max(0, Math.min(1, p.age / 0.25, (p.life - p.age) / 0.4)).toFixed(2));
      }
    },
    clear() { for (const p of ps) p.el.remove(); ps.length = 0; },
    get count() { return ps.length; },
  };
}

/** 0〜1 をなめらかにつなぐ(a から b の間で 0 → 1) */
export const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** 色を指定した矢印の先。marker-end に url(#id) で使う(style は 'fill: var(--an-air)' など) */
export function arrowMarker(root, style, size = 4) {
  const id = uid('an-mk');
  const m = svg('marker', { id, viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: size, markerHeight: size, orient: 'auto-start-reverse' }, root.querySelector('defs'));
  svg('path', { d: 'M0,0 L10,5 L0,10 z', style }, m);
  return id;
}

/**
 * 決まった通り道に沿って流れる粒。points は [[x, y], ...] で、なめらかな曲線でつなぐ。
 * d は同じ曲線の path(矢印を描くときに使う)。emit(dt, 毎秒の数, rand) で足し、step(dt, 速さ) で進める
 */
export function pathFlow(parent, style, points, { r = 2.6, spread = 8 } = {}) {
  const P = [points[0], ...points, points[points.length - 1]], line = [];
  const cr = (a, b, c, e, k) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - e) * k * k + (3 * b - a - 3 * c + e) * k * k * k);
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 12; k++) line.push([0, 1].map(j => cr(P[i - 1][j], P[i][j], P[i + 1][j], P[i + 2][j], k / 12)));
  line.push(points[points.length - 1]);
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const len = cum[cum.length - 1], ps = [];
  let acc = 0;
  return {
    len,
    d: line.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' '),
    emit(dt, rate, rand) { acc += dt * rate; while (acc >= 1) { acc--; ps.push({ s: 0, i: 1, o: (rand() - 0.5) * 2 * spread, v: 0.85 + 0.3 * rand(), el: svg('circle', { r, style, opacity: 0 }, parent) }); } },
    step(dt, speed) {
      for (let n = ps.length - 1; n >= 0; n--) {
        const p = ps[n];
        p.s += speed * p.v * dt;
        if (p.s >= len) { p.el.remove(); ps.splice(n, 1); continue; }
        while (cum[p.i] < p.s) p.i++;
        const a = line[p.i - 1], b = line[p.i], L = cum[p.i] - cum[p.i - 1] || 1, k = (p.s - cum[p.i - 1]) / L;
        p.el.setAttribute('cx', (a[0] + (b[0] - a[0]) * k - ((b[1] - a[1]) / L) * p.o).toFixed(1));
        p.el.setAttribute('cy', (a[1] + (b[1] - a[1]) * k + ((b[0] - a[0]) / L) * p.o).toFixed(1));
        p.el.setAttribute('opacity', Math.max(0, Math.min(1, p.s / 14, (len - p.s) / 14)).toFixed(2));
      }
    },
    clear() { acc = 0; for (const p of ps) p.el.remove(); ps.length = 0; },
    get count() { return ps.length; },
  };
}
