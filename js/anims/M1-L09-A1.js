// M1-L09 4-2「木造・防火造の隠れた延焼経路」の動く図(D-066)
// 天井裏・床下 [S-202 p.1]、外壁の通気層と換気口 [S-192 p.1] を、2階建ての木造住宅の断面で切り替える模式図。
// 数値は出さない(SHOWS は空)。間取り、火の入り口、速さは決めて描いた。
import { svg, ticker, reduceMotion, stageSvg, caseButtons, playControls, defs, flameD, smooth } from './lib.js';

export const SHOWS = [];

const CASES = [
  { key: 'ceil', label: '天井裏', dur: 8.4,
    result: '在来工法の木造住宅は通気性を確保する構造で、天井裏に火が入ると、対流で平面的に速く広がることがある。下の部屋の見た目が穏やかでも、火が頭の上を回っていることがある。' },
  { key: 'floor', label: '床下', dur: 8.4,
    result: '床下に火が入ったときも、対流で平面的に速く広がることがある。床下の燃焼で弱った床は、踏み抜く危険がある(4-1)。' },
  { key: 'wall', label: '外壁の通気層', dur: 8.8,
    result: '通気層のある外壁を局所的に加熱した実験では、すべての実験で、反対側へ火が出るより先に外壁の上部から炎が噴き出し、小屋裏の野地板に着火した。外から見えにくい小屋裏への延焼経路である。外壁の防耐火性能の試験は、この延焼を想定していない。' },
  { key: 'vent', label: '外壁の換気口', dur: 6.6,
    result: '外壁の換気口を加熱した実験では、早い段階で室内側へ炎が噴き出した。' },
];

// 断面(SVG の座標)。左の外壁は、通気層が見えるように厚く描く
const HL = 92, GL = 96, GR = 109, IL = 113, HR = 336, PART = 200;   // 外壁の外面、通気層の左右、室内の面、右の壁、間仕切り
const YC2 = 70, YF2 = 116, YC1 = 136, YF1 = 192, YG = 214;          // 2階の天井、2階の床、1階の天井、1階の床、地面
const APEX = [214, 18], EAVE = [78, 64], EAVE_R = 350;
const roofY = x => (x <= APEX[0] ? EAVE[1] - (EAVE[1] - APEX[1]) * (x - EAVE[0]) / (APEX[0] - EAVE[0]) : APEX[1] + (EAVE[1] - APEX[1]) * (x - APEX[0]) / (EAVE_R - APEX[0]));
const VENT = [150, 164];                                            // 換気口の上下

const STATUS = {
  ceil: [
    [1.6, '壁と天井を透かして見る', ''],
    [3.0, '1階の火が天井裏に入る', ''],
    [6.2, '天井裏を、平面的に広がる', ''],
    [Infinity, '隣の部屋の頭の上まで火が回った', '隣の部屋からは見えない'],
  ],
  floor: [
    [1.6, '壁と床を透かして見る', ''],
    [3.0, '火が床下に入る', ''],
    [6.2, '床下を、平面的に広がる', ''],
    [Infinity, '隣の部屋の足の下まで火が回った', '隣の部屋からは見えない'],
  ],
  wall: [
    [1.6, '外壁を透かして見る', '外壁の一部が加熱される'],
    [4.6, '炎が通気層の中を立ち上がる', ''],
    [6.8, '外壁の上部から噴き出し', '小屋裏の野地板に着火する'],
    [Infinity, '室内側へ火が出るより先に', '小屋裏へ延焼する'],
  ],
  vent: [
    [1.6, '外壁を透かして見る', '外壁の換気口が加熱される'],
    [Infinity, '早い段階で、室内側へ炎が噴き出す', ''],
  ],
};

export function mount(stage) {
  const reduce = reduceMotion();
  let key = 'ceil', t = 0, playing = false, ph = 0;
  const cur = () => CASES.find(c => c.key === key);

  caseButtons(stage, '火が回る所', CASES, key, k => { key = k; reset(); });
  const root = stageSvg(stage, {
    viewBox: '0 0 400 270',
    title: '木造住宅の隠れた延焼経路の模式図',
    desc: '2階建ての木造住宅の断面。上から小屋裏、2階、天井裏、1階、床下があり、左の外壁の中に通気層がある。天井裏や床下に入った火は横へ広がって隣の部屋の上や下に回る。外壁を加熱すると、炎が通気層を上がって小屋裏の野地板に着火する。換気口を加熱すると、室内側へ早く炎が出る。',
  });
  const ids = defs(root), smokeFill = `url(#${ids.smoke})`, flameFill = `url(#${ids.flame})`;
  const E = (tag, attrs, parent = root) => svg(tag, attrs, parent);
  // 部屋と、隠れた空間
  E('path', { d: `M${HL},${roofY(HL)} L${APEX} L${HR},${roofY(HR)} V${YG} H${HL} Z`, style: 'fill: var(--an-room)' });
  const roomSmoke = E('rect', { x: IL, y: YC1, width: PART - IL, height: 16, fill: smokeFill });
  const hideSmoke = E('rect', { x: IL, width: 0, fill: smokeFill, opacity: 0.55 });
  const atticSmoke = E('path', { d: `M${GL},${YC2} L${GL},${roofY(GL)} L${APEX} L${HR},${roofY(HR)} V${YC2} Z`, fill: smokeFill, opacity: 0 });
  const hid = E('path', { fill: flameFill }), gapFlame = E('path', { fill: flameFill }), roofFlame = E('path', { fill: flameFill });
  // 透かす前の覆い(壁・天井・床の中身は見えない)
  const cover = E('g', { style: 'fill: var(--an-item)' });
  E('path', { d: `M${HL},${roofY(HL)} L${APEX} L${HR},${roofY(HR)} V${YC2} H${HL} Z` }, cover);
  E('rect', { x: GL, y: YC2, width: GR - GL, height: YG - YC2 }, cover);
  for (const [y0, y1] of [[YF2, YC1], [YF1, YG]]) E('rect', { x: IL, y: y0, width: HR - IL, height: y1 - y0 }, cover);
  // 壁・床・屋根
  const line = (d, w = 4) => E('path', { d, fill: 'none', style: 'stroke: var(--an-wall)', 'stroke-width': w, 'stroke-linejoin': 'round' });
  line(`M${EAVE} L${APEX} L${EAVE_R},${EAVE[1]}`, 5);
  line(`M20,${YG} H${HR + 14}`, 4);
  line(`M${HR},${roofY(HR)} V${YG} M${PART},${YC1} V${YF1} M${PART + 24},${YC2} V${YF2}`, 4);
  line(`M${IL},${YC2} H${HR} M${IL},${YF2} H${HR}`, 3);
  const ceil1 = line(`M${IL},${YC1} H${HR}`, 3), floor1 = line(`M${IL},${YF1} H${HR}`, 3);
  // 左の外壁: 外装材・通気層・室内側の壁
  const skinO = line('', 4), skinI = line('', 4);
  const hot = E('line', { x1: HL + 2, x2: HL + 2, y1: 158, y2: 206, style: 'stroke: var(--an-heat)', 'stroke-width': 5, opacity: 0 });
  // 燃えている物(部屋の中、または外壁の外)と炎
  const fuel = E('rect', { rx: 3, style: 'fill: var(--an-fuel)' }), flame = E('path', { fill: flameFill }), jet = E('path', { fill: flameFill, opacity: 0 });

  const label = (attrs, text = '') => { const e = E('text', { 'font-size': 14, style: 'fill: var(--an-label)', ...attrs }); e.textContent = text; return e; };
  label({ x: 398, y: 50, 'text-anchor': 'end' }, '小屋裏'); label({ x: 398, y: 98, 'text-anchor': 'end' }, '2階');
  label({ x: 398, y: 131, 'text-anchor': 'end' }, '天井裏'); label({ x: 398, y: 169, 'text-anchor': 'end' }, '1階'); label({ x: 398, y: 208, 'text-anchor': 'end' }, '床下');
  label({ x: 2, y: 100 }, '通気層');
  E('line', { x1: 47, x2: 100, y1: 95, y2: 95, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 });
  const ventText = label({ x: 2, y: 140 }, '換気口');
  const ventLine = E('line', { x1: 47, x2: 90, y1: 138, y2: 153, style: 'stroke: var(--an-label)', 'stroke-width': 1.5 });
  const roomText = label({ x: (PART + HR) / 2, y: 170, 'text-anchor': 'middle' });
  const line1 = label({ x: 200, y: 241, 'text-anchor': 'middle', 'font-weight': 700 }), line2 = label({ x: 200, y: 260, 'text-anchor': 'middle' });

  const ctl = playControls(stage, { onPlay: play, onReset: reset });
  const tk = ticker(stage, frame);

  /** 面の下をはう炎。上の縁は yf(x)、下の縁は波打つ */
  function band(xa, xb, yf, h) {
    if (xb - xa < 3) return '';
    const n = Math.max(4, Math.round((xb - xa) / 3)), top = [], bot = [];
    for (let i = 0; i <= n; i++) {
      const x = xa + (xb - xa) * i / n, k = Math.min(1, (x - xa) / 16, (xb - x) / 16);
      top.push(`${x.toFixed(1)},${yf(x).toFixed(1)}`);
      bot.unshift(`${x.toFixed(1)},${(yf(x) + h * Math.max(0, k) * (0.78 + 0.15 * Math.sin(x * 0.21 - ph * 1.3) + 0.07 * Math.sin(x * 0.47 + ph))).toFixed(1)}`);
    }
    return `M${top.join(' L')} L${bot.join(' L')} Z`;
  }

  function draw() {
    const wob = playing ? Math.sin(ph * 2.3) : 0, outside = key === 'wall' || key === 'vent', on = t > 0 ? 1 : 0;
    cover.setAttribute('opacity', (1 - 0.88 * smooth(0.3, 1.5, t)).toFixed(2));
    // 外壁(換気口は、その場合だけ描く)
    const wallD = x => (key === 'vent' ? `M${x},${YC2 - 6} V${VENT[0]} M${x},${VENT[1]} V${YG}` : `M${x},${YC2 - 6} V${YG}`);
    skinO.setAttribute('d', wallD(HL + 2).replace(`${YC2 - 6}`, roofY(HL + 2).toFixed(1))); skinI.setAttribute('d', wallD(GR + 2));
    ventText.setAttribute('opacity', key === 'vent' ? 1 : 0); ventLine.setAttribute('opacity', key === 'vent' ? 1 : 0);
    roomText.textContent = outside ? '室内' : '隣の部屋';
    // もとの火
    const fx = outside ? 56 : 138, base = (outside ? YG : YF1) - 11, top = outside ? 146 : key === 'ceil' ? YC1 + 6 - 14 * smooth(1.6, 2.2, t) : YF1 - 42;
    for (const [k, v] of Object.entries({ x: fx, y: base, width: 32, height: outside ? 9 : 10 })) fuel.setAttribute(k, v);
    flame.setAttribute('d', flameD(fx - 3, fx + 35, base, top - 2 * wob));
    roomSmoke.setAttribute('opacity', outside ? 0 : 1);
    hot.setAttribute('opacity', key === 'wall' ? (0.9 * smooth(0.6, 1.8, t)).toFixed(2) : 0);
    // 天井裏・床下: 入り口から左右へ
    const inHid = !outside, g = smooth(1.8, 7.4, t), y0 = key === 'floor' ? YF1 + 2 : YF2 + 2, x0 = 154;
    const e = inHid && t > 1.8 ? 1 : 0, xl = x0 - 38 * smooth(1.8, 4, t), xr = x0 + 10 + 164 * g;
    hid.setAttribute('d', e ? band(xl, xr, () => y0, 17) : '');
    for (const [k, v] of Object.entries({ x: IL, y: y0 - 1, width: e ? Math.min(HR - IL, xr + 14 - IL).toFixed(1) : 0, height: key === 'floor' ? YG - YF1 - 3 : YC1 - YF2 - 2 })) hideSmoke.setAttribute(k, v);
    // 天井・床の抜けた所
    const hole = (yy, open) => (open ? `M${IL},${yy} H${x0 - 9} M${x0 + 9},${yy} H${HR}` : `M${IL},${yy} H${HR}`);
    ceil1.setAttribute('d', hole(YC1, key === 'ceil' && t > 1.7)); floor1.setAttribute('d', hole(YF1, key === 'floor' && t > 1.7));
    // 通気層を立ち上がる炎 → 小屋裏の野地板
    const up = key === 'wall' ? smooth(1.6, 4.6, t) : 0, yTop = 196 - (196 - 62) * up, w = 1.2 * wob;
    gapFlame.setAttribute('d', up > 0.01 ? `M${GL},204 V${(yTop + 16).toFixed(1)} Q${GL + 2 + w},${(yTop + 6).toFixed(1)} ${(GL + GR) / 2 + w},${yTop.toFixed(1)} Q${GR - 2 + w},${(yTop + 8).toFixed(1)} ${GR},${(yTop + 20).toFixed(1)} V204 Z` : '');
    const rf = key === 'wall' ? smooth(4.6, 7.8, t) : 0;
    roofFlame.setAttribute('d', rf > 0.01 ? band(GL, GL + 14 + 118 * rf, x => roofY(x) + 2, 15) : '');
    atticSmoke.setAttribute('opacity', (0.6 * rf).toFixed(2));
    // 換気口から室内へ
    const j = key === 'vent' ? smooth(1.6, 3.2, t) : 0, L = 52 * j + 2 * wob * j;
    jet.setAttribute('d', `M${HL - 4},${VENT[0] + 1} H${IL} C${IL + L * 0.4},${VENT[0] - 6 * j} ${IL + L * 0.8},${VENT[0] - 12 * j + wob} ${IL + L},${VENT[0] - 9 * j} C${IL + L * 0.8},${VENT[1] - 4} ${IL + L * 0.4},${VENT[1] + 1} ${IL},${VENT[1] - 1} H${HL - 4} Z`);
    jet.setAttribute('opacity', smooth(0, 0.2, j).toFixed(2));
    const st = STATUS[key].find(([until]) => t < until);
    line1.textContent = on ? st[1] : '壁・天井・床の中は、外や部屋から見えない';
    line2.textContent = on ? st[2] : '';
  }

  function frame(dt) {
    if (!playing) return false;
    t = Math.min(cur().dur, t + dt); ph += dt * 6;
    draw();
    if (t >= cur().dur) { finish(); return false; }
    return true;
  }
  function finish() { playing = false; t = cur().dur; draw(); ctl.done(cur().result); }
  function reset() { tk.stop(); playing = false; t = 0; ph = 0; ctl.clear(); draw(); }
  function play() {
    reset();
    if (reduce) return finish(); // 動きを減らす設定では最後の状態を出す
    playing = true; ctl.setPlaying(true); tk.start();
  }
  reset();
  return { stop: () => tk.stop() };
}
