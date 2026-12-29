// M2-L04 4-1「何をする攻撃か」の動く図(D-066)
// 手順: 最初の水は天井に急な角度で、筒先を動かさない → 見る → 燃えている面へ → 屋内へ移る [S-008 pp.173-174]。
// 効果がないとき(開口の近くの障害物など)は屋内へ [S-008 pp.173-174]。面を冷やさなければ火は再び大きくなりうる [S-008 p.187]。
// 放水の時間に決まりはないので、秒数は出さない(SHOWS は空)。
import { svg, rng, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, particlePool, smooth } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'ok', label: '手順どおりに', dur: 11.4,
    result: '窓の天井へ急な角度で、筒先を動かさずに短く入れる。変化を見て、燃えている面にかけ、屋内へ移る。外からの放水で消し切ることは目指さない。' },
  { key: 'no', label: '効果がないとき', dur: 10.6,
    result: '効果がなければ、当てる場所を変える。最初の水で状況がよくならなければ、止めてすぐ屋内の攻撃をする。' },
  { key: 're', label: '面を冷やさないとき', dur: 8.8,
    result: 'ガスを冷やしたあと燃料の面を十分に冷やさなければ、火は再び大きくなりうる。' },
];
const STEPS = ['1 最初の水', '2 見る', '3 燃えている面へ', '4 屋内へ'];

const X0 = 112, XM = 282, X1 = 388, YC = 42, YF = 192;       // 外壁、間仕切り、奥の壁、天井、床
const WIN = [64, 110], DOOR = 92, SM = 94;                   // 窓の上下、扉の上端、煙層の下端(窓の下枠より上)
const FX = [204, 254], FT = YF - 18;                         // 燃えている物
const OB = [126, 146, 54];                                   // 障害物(x0, x1, 上端)
const AIM = { ceil: { tip: [90, 130], to: [138, YC + 5] }, face: { tip: [95, 92], to: [226, FT - 2] }, in: { tip: [294, 128], to: [244, FT - 2] }, up: { tip: [294, 128], to: [250, YC + 5] } };

/** 立った隊員。足元の中央を原点とし、右を向く */
function crewStand(parent) {
  const g = svg('g', { style: 'fill: var(--an-crew)' }, parent);
  svg('circle', { cx: 0, cy: -85, r: 9 }, g);
  svg('path', { d: 'M-10,-74 L9,-74 L11,-38 L-10,-38 Z M-10,-40 L11,-40 L16,0 L6,0 L1,-26 L-5,0 L-15,0 Z' }, g);
  return g;
}

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'ok', t = 0, playing = false, ph = 0, acc = 0, acs = 0, r = rng(83);
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '場合', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 262',
    title: '外からの攻撃から屋内へ移る手順の模式図',
    desc: '家の断面。左の窓から炎が出ている火災室に、隊員が外から水を入れる。はじめに天井へ急な角度で当てると、煙の中の炎が消える。次に放水を止めて見て、燃えている物に水をかけ、玄関から屋内へ移って消す。2つめは窓の近くに障害物があって効果がなく、すぐ屋内へ移る場合。3つめはガスだけを冷やして止め、火が再び大きくなりうる場合。',
  });
  const ids = defs(root);
  const T = (attrs, text = '', parent = root) => { const e = svg('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }, parent); e.textContent = text; return e; };
  // 手順の札
  const CW = [82, 56, 124, 70];
  let cx = 6;
  const chips = STEPS.map((s, i) => {
    const box = svg('rect', { x: cx, y: 6, width: CW[i], height: 23, rx: 6, style: 'fill: var(--an-water)' }, root), tx = T({ x: cx + CW[i] / 2, y: 22.5, 'text-anchor': 'middle' }, s);
    cx += CW[i] + 19;
    if (i < 3) T({ x: cx - 9.5, y: 22, 'text-anchor': 'middle' }, '›');
    return { box, tx };
  });
  // 家
  svg('rect', { x: X0, y: YC, width: X1 - X0, height: YF - YC, style: 'fill: var(--an-room)' }, root);
  svg('rect', { x: X0, y: YC, width: XM - X0, height: SM - YC, fill: `url(#${ids.smoke})` }, root);
  svg('rect', { x: XM, y: YC, width: X1 - XM, height: 38, fill: `url(#${ids.smoke})`, opacity: 0.7 }, root);
  const hot = svg('rect', { x: X0, y: YC, width: XM - X0, height: SM - YC, style: 'fill: var(--an-heat)' }, root);
  const gas = svg('path', { d: `M${X0 + 2},${YC + 2} H${XM - 3} V${YC + 22} Q264,${YC + 44} 252,${YC + 28} Q238,${YC + 50} 222,${YC + 30} Q204,${YC + 52} 188,${YC + 30} Q172,${YC + 50} 156,${YC + 28} Q140,${YC + 52} 126,${YC + 32} L${X0 + 2},${YC + 40} Z`, fill: `url(#${ids.flame})` }, root);
  const steam = particlePool(svg('g', {}, root), 'fill: var(--an-steam); stroke: var(--an-steam-edge)', 5);
  svg('rect', { x: FX[0], y: FT, width: FX[1] - FX[0], height: YF - FT, rx: 4, style: 'fill: var(--an-fuel)' }, root);
  const flame = svg('path', { d: flameD(FX[0], FX[1], FT, 84), fill: `url(#${ids.flame})` }, root);
  const drops = particlePool(svg('g', {}, root), 'fill: var(--an-water)', 2.1);
  const wf = svg('path', { d: `M${X0 + 4},${WIN[0] + 32} C92,${WIN[0] + 26} 76,66 88,34 C95,50 104,56 ${X0 + 4},${WIN[0] + 2} Z`, fill: `url(#${ids.flame})` }, root);
  svg('path', { d: `M${X0},${WIN[0]} V${YC} H${X1} V96 M${X0},${WIN[1]} V${YF} M${XM},${YC} V${DOOR} M8,${YF} H396`, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': 4 }, root);
  const front = svg('line', { x1: X1, x2: X1, y1: 96, y2: YF, style: 'stroke: var(--an-fuel)', 'stroke-width': 5 }, root);
  const ob = svg('g', {}, root);
  svg('rect', { x: OB[0], y: OB[2], width: OB[1] - OB[0], height: YF - OB[2], style: 'fill: var(--an-item)' }, ob);
  T({ x: OB[1] + 5, y: 140 }, '障害物', ob);
  T({ x: 44, y: YF + 17, 'text-anchor': 'middle' }, '外'); T({ x: 160, y: YF + 17, 'text-anchor': 'middle' }, '火災室'); T({ x: 338, y: YF + 17, 'text-anchor': 'middle' }, '屋内');
  // 外の隊員と、屋内の隊員(左向き)
  const mkCrew = flip => {
    const g = svg('g', {}, root), hose = svg('path', { fill: 'none', style: 'stroke: var(--an-hose)', 'stroke-width': 5, 'stroke-linecap': 'round' }, g), body = crewStand(g), arm = svg('line', { style: 'stroke: var(--an-crew)', 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
    const noz = svg('path', { d: 'M-20,-3.5 L0,-5.5 V5.5 L-20,3.5 Z', style: 'fill: var(--an-hose)' }, g);
    return { g, hose, noz, body, set(x, aim, dx = 0) {
      const [px, py] = [aim.tip[0] + dx, aim.tip[1]], a = Math.atan2(aim.to[1] - aim.tip[1], aim.to[0] - aim.tip[0]);
      const bx = px - 20 * Math.cos(a), by = py - 20 * Math.sin(a), back = flip ? 396 : 6;
      body.setAttribute('transform', `translate(${x} ${YF}) scale(${flip ? -1 : 1} 1)`);
      noz.setAttribute('transform', `translate(${px} ${py}) rotate(${(a * 180 / Math.PI).toFixed(1)})`);
      hose.setAttribute('d', `M${back},${YF - 5} C${x},${YF - 5} ${(bx - 34 * Math.cos(a)).toFixed(1)},${Math.min(YF - 12, by - 34 * Math.sin(a) + 14).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`);
      for (const [k, v] of Object.entries({ x1: x + (flip ? -3 : 3), y1: YF - 67, x2: bx, y2: by })) arm.setAttribute(k, v.toFixed(1));
    } };
  };
  const outer = mkCrew(false), inner = mkCrew(true);
  const line1 = T({ x: 200, y: 235, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = T({ x: 200, y: 254, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  // 時刻ごとの状態。step は手順の番号、spray は水の当て先、gas・fuel は炎の大きさ、move は屋内へ移る進み具合
  function state() {
    const s = (a, b) => smooth(a, b, t), pick = arr => arr.find(([until]) => t < until);
    if (key === 'ok') {
      const [, step, spray, a, b] = pick([[0.6, 0, null, '窓から炎が出ている', '中性帯は、窓の下枠より上'], [3.2, 0, 'ceil', '天井に急な角度で、筒先を動かさない', ''], [4.6, 1, null, '止めて見る。ガス層の炎が消えた', ''],
        [6.8, 2, 'face', '見える炎に、水をかける', ''], [8.8, 3, null, 'すぐ、屋内へ移る', ''], [10.8, 3, 'in', '屋内から、燃えている面に水をかける', ''], [Infinity, 3, null, '外からは消し切らず、屋内で消す', '']]);
      return { step, spray, a, b, gas: 1 - s(1.1, 3), fuel: 1 - 0.3 * s(1.2, 3) - 0.42 * s(4.9, 6.7) - 0.28 * s(9, 10.6), move: s(6.9, 8.7) };
    }
    if (key === 'no') {
      const [, step, spray, a, b] = pick([[0.6, 0, null, '窓の近くに、障害物がある', ''], [3.2, 0, 'ceil', '水が、奥まで届かない', ''], [4.4, 1, null, '見る。状況がよくならない', ''], [6.4, 3, null, '止めて、すぐ屋内へ移る', ''],
        [8.2, 3, 'up', '屋内から、ガスを冷やす', ''], [10, 3, 'in', '燃えている面に、水をかける', ''], [Infinity, 3, null, '効果がなければ、すぐ屋内の攻撃へ', '']]);
      return { step, spray, a, b, gas: 1 - s(6.6, 8.2), fuel: 1 - 0.25 * s(6.8, 8.2) - 0.75 * s(8.3, 9.9), move: s(4.5, 6.3) };
    }
    const [, step, spray, a, b] = pick([[0.6, 0, null, '窓から炎が出ている', ''], [3.2, 0, 'ceil', '天井に当てて、ガスを冷やす', ''], [4.8, 1, null, 'ガス層の炎は消えた', '燃えている面は、冷えていない'], [Infinity, 1, null, '面を冷やさなければ、再び大きくなりうる', '']]);
    return { step, spray, a, b, gas: 1 - s(1.1, 3) + s(5.6, 8.2), fuel: 1 - 0.3 * s(1.2, 3) + 0.3 * s(4.4, 6.8), move: 0 };
  }

  function draw() {
    const s = state(), used = key === 'ok' ? [0, 1, 2, 3] : key === 'no' ? [0, 1, 3] : [0, 1];
    chips.forEach((c, i) => {
      const on = i === s.step && t > 0;
      c.box.setAttribute('opacity', on ? 0.28 : 0); c.tx.setAttribute('font-weight', on ? 700 : 400); c.tx.setAttribute('opacity', used.includes(i) ? 1 : 0.35);
    });
    ob.setAttribute('display', key === 'no' ? 'inline' : 'none');
    hot.setAttribute('opacity', (0.1 + 0.42 * s.gas).toFixed(2));
    gas.setAttribute('opacity', (0.8 * s.gas).toFixed(2)); gas.setAttribute('transform', `translate(0 ${(1.5 * Math.sin(ph * 1.3)).toFixed(1)})`);
    wf.setAttribute('opacity', s.gas.toFixed(2)); wf.setAttribute('transform', `translate(${X0} 0) scale(${(0.6 + 0.4 * s.gas + 0.04 * Math.sin(ph)).toFixed(3)} 1) translate(${-X0} 0)`);
    const k = Math.max(0, s.fuel), mid = (FX[0] + FX[1]) / 2;
    flame.setAttribute('display', k > 0.03 ? 'inline' : 'none');
    flame.setAttribute('transform', `translate(${mid} ${FT}) scale(${(0.5 + 0.5 * k + 0.03 * Math.sin(ph)).toFixed(3)} ${(k * (1 + 0.06 * Math.sin(ph * 1.7))).toFixed(3)}) translate(${-mid} ${-FT})`);
    const face = s.step === 2, out = 1 - smooth(0, 0.45, s.move), inn = smooth(0.35, 0.6, s.move);
    outer.set(48, face ? AIM.face : AIM.ceil);
    outer.g.setAttribute('opacity', out.toFixed(2)); inner.g.setAttribute('opacity', inn.toFixed(2));
    const dx = 46 * (1 - smooth(0.4, 1, s.move));
    inner.set(332 + dx, s.spray === 'up' ? AIM.up : AIM.in, dx);
    front.setAttribute('display', s.move > 0.3 ? 'none' : 'inline');
    line1.textContent = t <= 0 ? (key === 'no' ? '窓の近くに、障害物がある' : '窓から炎が出ている') : s.a; line2.textContent = s.b;
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    const s = state();
    if (s.spray) {
      const m = AIM[s.spray], a = Math.atan2(m.to[1] - m.tip[1], m.to[0] - m.tip[0]);
      acc += dt * 60;
      while (acc >= 1) { acc--; const b = a + (r() - 0.5) * 0.06; drops.add({ x: m.tip[0], y: m.tip[1], vx: 300 * Math.cos(b), vy: 300 * Math.sin(b), life: 1.5, m: s.spray }); }
      if (!(key === 'no' && s.spray === 'ceil')) {
        acs += dt * 7;
        while (acs >= 1) { acs--; const g = s.spray === 'ceil' || s.spray === 'up'; steam.add({ x: g ? 150 + r() * 120 : FX[0] + 6 + r() * 38, y: g ? YC + 14 + r() * 26 : FT - 4 - r() * 8, vx: (r() - 0.5) * 16, vy: g ? 6 : -26, life: 1 }); }
      }
    }
    drops.step(dt, p => {
      if (p.m === 'ceil' && key === 'no' && p.x > OB[0] - 4) { p.x = OB[0] - 3; p.vx = 0; p.vy = 150; if (p.y > YF - 6) p.life = 0; return; }   // 障害物を伝って落ちる
      if ((p.m === 'ceil' || p.m === 'up') && p.y < YC + 6) { p.y = YC + 6; p.vy = 0; p.vx = p.m === 'up' ? -170 : 170; }   // 当たった天井に沿って流れる
      if (p.m === 'ceil' && p.x > XM - 7) { p.x = XM - 6; p.vx = 0; p.vy = 150; if (p.y > DOOR - 4) p.life = 0; }
      if (p.m === 'up' && p.x < X0 + 7) p.life = 0;
      if ((p.m === 'face' || p.m === 'in') && p.y > FT - 3) p.life = 0;
    });
    steam.step(dt);
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; drops.clear(); steam.clear(); draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; acc = 0; acs = 0; r = rng(83); drops.clear(); steam.clear(); ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
