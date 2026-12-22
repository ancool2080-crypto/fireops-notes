// FireOps Notes — MVP(DESIGN §7.2: ホーム・学習経路・レッスン・理解度チェック・カード・シナリオ・設定)
import * as store from './store.js';
import * as srs from './srs.js';
import * as pcrypto from './crypto.js';

const S = {
  content: null, base: null, personal: null, bundle: null,
  settings: { theme: 'system', font: 'm', instructor: false, newPerDay: 10, reviewPerDay: 30 },
  progress: {}, quizStats: {}, cards: {}, daily: {}, activity: [], scenarioLog: {}, seen: {}, testLog: [],
};
const app = document.getElementById('app');
const sheet = document.getElementById('sheet');

// ---------- 共通 ----------
const MODULE_NAMES = { M1: '火災科学', M2: '消火技術', M3: 'FFS', M4: 'RIT', M5: 'CFBT', M6: 'サーチ', M7: '資機材', M8: '殉職事案', M9: '統合' };
const esc =s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function idLinks(s) {
  const c = S.content;
  return s.replace(/\b(M\d-(?:L\d{2}|C\d{3})(?:-[SQPC]\d+)?)\b/g, id => {
    if (c.scenarios.some(x => x.id === id)) return `<a class="idlink" href="#/scenario/${id}">${id}</a>`;
    if (c.quiz.some(x => x.id === id)) return `<a class="idlink" href="#/quiz/${id.replace(/-[SQPC]\d+$/, '')}?item=${id}">${id}</a>`;
    if (c.lessons[id]) return `<a class="idlink" href="#/lesson/${id}">${id}</a>`;
    return id;
  });
}
// プレーンテキスト(JSON の文)を、引用の印と ID のリンクつきの HTML にする
function rich(text) {
  const cites = [];
  let s = String(text ?? '').replace(/\[([^\[\]]*?(?:S-\d{3}|INC-\d{3}|事案DB)[^\[\]]*)\]/g, (_, inner) => {
    const sids = [...new Set(inner.match(/S-\d{3}/g) || [])].join(' ');
    const incs = [...new Set(inner.match(/INC-\d{3}/g) || [])].join(' ');
    cites.push(`<button type="button" class="cite" data-s="${sids}" data-i="${incs}"${inner.includes('事案DB') ? ' data-db="1"' : ''}>${esc(inner)}</button>`);
    return `\u0000${cites.length - 1}\u0000`;
  });
  s = idLinks(esc(s));
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => cites[+i]);
}
// 選択肢を表示する順(0..n-1 を毎回ランダムに並べ替える)。答え合わせはデータの番号で行う
function shuffledOrder(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}
async function save(key) { await store.set(key, S[key]); }
async function markActivity() {
  const t = srs.today();
  if (!S.activity.includes(t)) { S.activity.push(t); S.activity = S.activity.slice(-400); await save('activity'); }
}
function streak() {
  const set = new Set(S.activity); let n = 0; let d = srs.today();
  if (!set.has(d)) d = srs.addDays(d, -1);
  while (set.has(d)) { n++; d = srs.addDays(d, -1); }
  return n;
}
function applySettings() {
  const root = document.documentElement;
  root.dataset.theme = S.settings.theme;
  root.dataset.font = S.settings.font;
  document.body.classList.toggle('show-instructor', !!S.settings.instructor);
  try { localStorage.setItem('fon:theme-hint', JSON.stringify(S.settings.theme)); } catch {}
}
// 配布不可(dist: false)の内容は暗号化側にある(D-020)。解錠していれば、公開側の内容に重ねて元の並びに戻す
function mergeLocked() {
  const b = S.base, k = S.personal?.locked;
  if (!k) { S.content = b; return; }
  const put = key => {
    if (!k[key]?.length) return b[key];
    const pos = new Map((k.order?.[key] || []).map((id, i) => [id, i]));
    return [...b[key], ...k[key]].sort((x, y) => (pos.get(x.id) ?? 1e9) - (pos.get(y.id) ?? 1e9));
  };
  S.content = { ...b, lessons: { ...b.lessons, ...k.lessons }, quiz: put('quiz'), cards: put('cards'), scenarios: put('scenarios'),
    sources: { ...b.sources, ...k.sources }, incidents: { ...b.incidents, ...k.incidents } };
}
const lockedNote = () => S.content.hasPersonalBundle
  ? '配布の条件が決まっていない資料を使っているため、暗号化した側に入れています。<a href="#/settings">設定</a>で解錠すると表示します。'
  : '配布の条件が決まっていない資料を使っているため、このビルドには含まれていません。';
function viewLocked(L) {
  setTitle(L.title); nav('path');
  app.innerHTML = `<section class="card"><div class="muted small"><a href="#/path">学習</a> › ${esc(L.id)}</div>
    <h2>${esc(L.title)}</h2><p>${lockedNote()}</p><div class="actions"><a class="btn" href="#/path">学習に戻る</a></div></section>`;
}
function lessonList() { return S.content.modules.flatMap(m => m.lessons).map(id => S.content.lessons[id]); }

// ---------- 新着・改訂(D-062) ----------
// ビルドがレッスンごとに作る指紋(本文・クイズ・カード・シナリオ)を、この端末で前に見たものと比べる。
// 記録は端末の中だけ(学習記録の書き出しには入る)。レッスンを開くと、そのレッスンは「見た」になる。
const FP_PARTS = { body: '本文', quiz: 'クイズ', cards: 'カード', scenarios: 'シナリオ' };
const fpSnapshot = () => Object.fromEntries(lessonList().map(l => [l.id, l.fp || {}]));
async function ensureSeen() {
  // 記録のない端末(初めて・消去の後・記録のない書き出しの読み込み)は、比べる相手がないので今の版を「見た」とする
  if (!Object.keys(S.seen).length) { S.seen = fpSnapshot(); await save('seen'); }
}
function lessonChanges() {
  const out = [];
  for (const l of lessonList()) {
    const old = S.seen[l.id]; const fp = l.fp || {};
    if (!old) { out.push({ l, isNew: true, parts: [] }); continue; }
    const parts = Object.keys(FP_PARTS).filter(k => (old[k] || '') !== (fp[k] || ''));
    if (parts.length) out.push({ l, isNew: false, parts });
  }
  return out.sort((a, b) => b.isNew - a.isNew);
}
function lessonState(id) {
  const p = S.progress[id];
  if (!p) return { label: '未読', cls: 'st-new' };
  if (p.completed) return { label: '学習済み', cls: 'st-done' };
  return { label: `読書中 ${Math.min(p.chunk + 1, p.total)}/${p.total}`, cls: 'st-reading' };
}
function quizScore(lid, kind = 'check') {
  const items = S.content.quiz.filter(q => q.lesson === lid && q.kind === kind);
  const done = items.filter(q => S.quizStats[q.id]);
  if (!done.length) return null;
  return { correct: done.filter(q => S.quizStats[q.id].last).length, done: done.length, total: items.length };
}
function setTitle(t) { document.title = t ? `${t} | FireOps Notes` : 'FireOps Notes'; }
function nav(active) {
  document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === active));
}

// ---------- 引用のポップアップ ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('.cite');
  if (b) { e.preventDefault(); showCite(b); return; }
  if (e.target.closest('[data-close-sheet]') || e.target === sheet) closeSheet();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
function closeSheet() { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); }
function showCite(btn) {
  const sids = (btn.dataset.s || '').split(' ').filter(Boolean);
  const incs = (btn.dataset.i || '').split(' ').filter(Boolean);
  let h = `<div class="sheet-head"><strong>出典</strong><button type="button" class="btn ghost small" data-close-sheet>閉じる</button></div><div class="sheet-body">`;
  h += `<p class="muted small">${esc(btn.textContent)}</p>`;
  for (const id of sids) {
    const src = S.content.sources[id] || S.personal?.sources?.[id];
    if (!src) { h += `<div class="src"><span class="badge">${id}</span> 本人資料(設定で解錠すると表示)</div>`; continue; }
    const personal = !S.content.sources[id];
    const title = src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">${esc(src.title)}</a>` : esc(src.title);
    h += `<div class="src"><span class="badge">${id}</span>${personal ? '<span class="badge warn">本人資料</span>' : `<span class="badge tier">${esc(src.tier)}層</span>`}<div>${title}</div><div class="muted small">${esc(src.author)}${src.year ? '・' + esc(src.year) : ''}</div></div>`;
  }
  for (const id of incs) {
    const x = S.content.incidents[id];
    h += `<div class="src"><span class="badge inc">${id}</span>${x?.locked ? `<div class="small">この事案の要約は、${lockedNote()}</div>` : x ? `<span class="muted small">${esc(x.year)}・${esc(x.country)}・${esc(x.region)}</span><div class="small">${esc(x.summary)}</div>` : ''}</div>`;
  }
  if (btn.dataset.db) h += `<div class="src"><span class="badge inc">事案DB</span><div class="small">本ノートの殉職事案DBの集計。公開報告書のある事案の中の分布で、発生率ではない(M8-L01)。</div></div>`;
  h += `<p class="muted small">出典の頁は資料に印刷された頁(ない場合は PDF の頁)。</p></div>`;
  sheet.innerHTML = `<div class="sheet-card" role="dialog" aria-label="出典">${h}</div>`;
  sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
}

// ---------- ホーム ----------
async function viewHome() {
  setTitle(''); nav('home');
  await ensureSeen();
  const q = srs.buildQueue(S.content.cards, S.cards, S.daily, { newPerDay: S.settings.newPerDay, reviewPerDay: S.settings.reviewPerDay });
  const nDue = q.review.length + q.fresh.length;
  const list = lessonList();
  const reading = list.filter(l => S.progress[l.id] && !S.progress[l.id].completed)
    .sort((a, b) => (S.progress[b.id].updated || '').localeCompare(S.progress[a.id].updated || ''))[0];
  const next = list.find(l => !l.locked && !S.progress[l.id]?.completed);
  const done = list.filter(l => S.progress[l.id]?.completed).length;
  const answered = Object.values(S.quizStats); const correct = answered.filter(x => x.last).length;
  const changes = lessonChanges();
  const changeLi = c => `<li><a href="#/lesson/${c.l.id}">${esc(c.l.id)} ${esc(c.l.title)}</a> <span class="badge${c.isNew ? ' warn' : ''}">${c.isNew ? '新着' : '改訂: ' + c.parts.map(k => FP_PARTS[k]).join('・')}</span></li>`;
  // 変わったレッスンがないときは、前回確認日の新しい順(同じ日付は学習の順で後ろ=後から加わったものを先)に5本
  const recent = list.map((l, i) => [l, i])
    .sort((a, b) => (b[0].last_reviewed || '').localeCompare(a[0].last_reviewed || '') || b[1] - a[1]).slice(0, 5).map(x => x[0]);
  const news = changes.length
    ? `<p class="muted small">この端末で前に見た版から変わったレッスン(${changes.length}本)。開くと一覧から外れます。</p>
       <ul class="plain">${changes.slice(0, 5).map(changeLi).join('')}</ul>
       ${changes.length > 5 ? `<details><summary class="small">ほか ${changes.length - 5} 本</summary><ul class="plain">${changes.slice(5).map(changeLi).join('')}</ul></details>` : ''}
       <p><button type="button" class="btn" id="seen-all">すべて見たことにする</button></p>`
    : `<p class="muted small">前に見た版から変わったレッスンはありません。前回確認日の新しい順:</p>
       <ul class="plain">${recent.map(l => `<li><a href="#/lesson/${l.id}">${esc(l.id)} ${esc(l.title)}</a> <span class="muted small">確認 ${esc(l.last_reviewed || '')}</span></li>`).join('')}</ul>`;
  const pstate = !S.content.hasPersonalBundle ? 'このビルドには含まれていません' : S.personal ? '解錠済み' : '未解錠(設定から解錠)';
  app.innerHTML = `
  <section class="hero card">
    <div>
      <div class="muted small">今日の復習カード</div>
      <div class="big">${nDue}<span class="unit">枚</span></div>
      <div class="muted small">復習 ${q.review.length}・新規 ${q.fresh.length}(1日の上限: 新規 ${S.settings.newPerDay}・復習 ${S.settings.reviewPerDay})</div>
    </div>
    <a class="btn primary" href="#/cards">${nDue ? 'カードを復習する' : 'カードを開く'}</a>
  </section>
  <section class="grid2">
    <div class="card">
      <div class="muted small">${reading ? '続きから' : '次のレッスン'}</div>
      ${reading ? `<h3><a href="#/lesson/${reading.id}">${esc(reading.id)} ${esc(reading.title)}</a></h3><p class="muted small">${lessonState(reading.id).label}</p>`
        : next ? `<h3><a href="#/lesson/${next.id}">${esc(next.id)} ${esc(next.title)}</a></h3><p class="muted small">約${next.minutes}分</p>` : '<h3>すべて学習済み</h3>'}
      ${reading && next && next.id !== reading.id ? `<p class="small">次: <a href="#/lesson/${next.id}">${esc(next.id)} ${esc(next.title)}</a></p>` : ''}
    </div>
    <div class="card">
      <div class="muted small">進み具合</div>
      <div class="stats">
        <div><span class="num">${done}</span>/${list.length}<div class="muted small">学習済みレッスン</div></div>
        <div><span class="num">${answered.length ? Math.round(100 * correct / answered.length) : '–'}</span>${answered.length ? '%' : ''}<div class="muted small">直近の正答率(${answered.length}問)</div></div>
        <div><span class="num">${streak()}</span>日<div class="muted small">連続学習</div></div>
      </div>
    </div>
  </section>
  <section class="card">
    <div class="muted small">新着・改訂</div>
    ${news}
    <p class="muted small">コンテンツの版 ${esc(S.content.content_version)}・暗号化した内容(本人資料など): ${pstate}</p>
  </section>`;
  app.querySelector('#seen-all')?.addEventListener('click', async () => { S.seen = fpSnapshot(); await save('seen'); viewHome(); });
}

// ---------- 学習経路 ----------
function viewPath() {
  setTitle('学習'); nav('path');
  const row = l => {
    const st = l.locked ? { label: '要解錠', cls: 'st-new' } : lessonState(l.id); const sc = quizScore(l.id);
    const meta = [`約${l.minutes}分`, l.incident ? `事案 ${l.incident}` : '', l.after ? `${l.after} の後に推奨` : '',
      l.scenarios.length ? 'シナリオあり' : '', l.hasPersonal ? '本人資料あり' : ''].filter(Boolean).join('・');
    return `<li><a href="#/lesson/${l.id}" class="lesson-row">
      <span class="lid">${esc(l.id.slice(3))}</span>
      <span class="ltitle">${esc(l.title)}<span class="muted small"> ${esc(meta)}</span></span>
      <span class="badge ${st.cls}">${st.label}</span>
      ${sc ? `<span class="badge">理解度 ${sc.correct}/${sc.total}</span>` : ''}
    </a></li>`;
  };
  const mods = S.content.modules.map(m => {
    const all = m.lessons.map(id => S.content.lessons[id]);
    const ls = all.filter(l => l.kind !== 'case'); const cs = all.filter(l => l.kind === 'case');
    return `<section class="card"><h2>${esc(m.id)} ${esc(MODULE_NAMES[m.id] || '')}</h2>
      <p class="muted small">推奨順に並べています。前提のレッスンは目安で、どこからでも開けます。</p>
      ${ls.length ? `<ol class="lessons">${ls.map(row).join('')}</ol>` : '<p class="muted small">レッスンは制作中です。</p>'}
      ${cs.length ? `<h3 class="sub">ケーススタディ</h3>
        <p class="muted small">関連するレッスンの後に1本ずつ挟む想定です(DESIGN §3.1)。個人の責任ではなく、組織と手順の改善点を探します。</p>
        <ol class="lessons">${cs.map(row).join('')}</ol>` : ''}
    </section>`;
  }).join('');
  const test = `<section class="card"><h2>総括テスト</h2>
    <p class="muted small">理解度チェックの問題から、全モジュールで40問、またはモジュールを選んで10問を出します(DESIGN 3.3 の24〜26週)。答え合わせは最後にまとめて行います。</p>
    <div class="actions"><a class="btn" href="#/test">総括テストを開く</a></div></section>`;
  app.innerHTML = test + mods;
}

// ---------- レッスン ----------
function fillPersonal(root) {
  root.querySelectorAll('.personal-slot[data-lslot]').forEach(el => {
    const [lid, n] = el.dataset.lslot.split('#');
    const html = S.personal?.locked?.slots?.[lid]?.[+n];
    if (html) { el.innerHTML = `<div class="lv-tag personal">公開していない段落(配布の条件が決まっていない資料による)</div>${html}`; el.classList.add('unlocked'); }
    else el.innerHTML = `<div class="locked">ここにある段落は、${lockedNote()}</div>`;
  });
  root.querySelectorAll('.personal-slot[data-slot]').forEach(el => {
    const [lid, n] = el.dataset.slot.split('#');
    const html = S.personal?.slots?.[lid]?.[+n];
    if (html) { el.innerHTML = `<div class="lv-tag personal">本人資料による補足(配布版には入らない)</div>${html}`; el.classList.add('unlocked'); }
    else el.innerHTML = `<div class="locked">${S.content.hasPersonalBundle ? '本人資料に基づく補足があります。<a href="#/settings">設定</a>で解錠すると表示します。' : '本人資料に基づく補足があります(このビルドには含まれていません)。'}</div>`;
  });
}
// 動く図(D-066): 画面に入ったときに、その図のコードだけを読み込む
const ANIM_ID = /^M\d-(?:L\d{2}|C\d{3})-A\d+[a-z]?$/;
function mountAnims(root) {
  const figs = [...root.querySelectorAll('figure.anim[data-anim]')];
  if (!figs.length) return;
  const start = async fig => {
    const id = fig.dataset.anim, stage = fig.querySelector('.anim-stage');
    if (!ANIM_ID.test(id) || !stage || fig.dataset.mounted) return;
    fig.dataset.mounted = '1';
    try {
      const mod = await import(`./anims/${id}.js`);
      stage.textContent = '';
      mod.mount(stage);
    } catch (e) {
      stage.innerHTML = '<p class="muted small">図を読み込めませんでした。一度オンラインで開くと、以後はオフラインでも表示できます。</p>';
    }
  };
  if (!('IntersectionObserver' in window)) { figs.forEach(start); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } }), { rootMargin: '200px' });
  figs.forEach(f => io.observe(f));
}
async function viewLesson(id, params) {
  const L = S.content.lessons[id];
  if (!L) return notFound();
  if (L.locked) return viewLocked(L);
  setTitle(L.title); nav('path');
  const p = S.progress[id] || { chunk: 0, total: L.chunks.length, completed: false };
  let c = params.get('c') != null ? +params.get('c') : (p.last ?? p.chunk);
  c = Math.max(0, Math.min(L.chunks.length - 1, c || 0));
  S.progress[id] = { ...p, chunk: Math.max(p.chunk || 0, c), total: L.chunks.length, updated: new Date().toISOString(), last: c };
  await save('progress'); await markActivity();
  // 開いたレッスンは「新着・改訂」から外す(D-062)
  await ensureSeen();
  if (JSON.stringify(S.seen[id] || null) !== JSON.stringify(L.fp || {})) { S.seen[id] = L.fp || {}; await save('seen'); }
  const chunk = L.chunks[c];
  const secs = new Set((chunk.secs || []).map(String));
  let actions = '';
  if (secs.has('3')) actions += `<a class="btn primary" href="#/quiz/${id}?kind=prereq">前提チェックを解く</a>`;
  if (secs.has('7')) actions += `<a class="btn primary" href="#/quiz/${id}?kind=check">理解度チェックを解く</a>`;
  if (secs.has('8')) actions += L.scenarios.map(s => `<a class="btn primary" href="#/scenario/${s}">シナリオ ${s} を開く</a>`).join('');
  if (secs.has('10')) {
    const cs = S.content.cards.filter(x => x.lesson === id);
    actions += `<div class="cardlist">${cs.map(x => `<details class="mini"><summary>${esc(x.front)}</summary><div>${rich(x.back)}</div></details>`).join('')}</div>`;
  }
  const isLast = c === L.chunks.length - 1;
  const objectives = c === 0 ? '' : `<details class="objectives"><summary>学習目標</summary><ol>${L.objectives.map(o => `<li><span class="badge">${esc(o.bloom)}</span> ${esc(o.text)}</li>`).join('')}</ol></details>`;
  app.innerHTML = `
  <article class="lesson">
    <header class="lesson-head">
      <div class="muted small"><a href="#/path">学習</a> › ${esc(id)}${L.kind === 'case' ? '(ケーススタディ' + (L.incident ? '・' + esc(L.incident) : '') + ')' : ''}・約${L.minutes}分</div>
      <h1>${esc(L.title)}</h1>
      <div class="toolbar">
        <label class="switch"><input type="checkbox" id="inst" ${S.settings.instructor ? 'checked' : ''}> 指導者向けを表示</label>
        <select id="toc" aria-label="目次">${L.chunks.map((k, i) => `<option value="${i}" ${i === c ? 'selected' : ''}>${esc(k.title)}</option>`).join('')}</select>
      </div>
      <div class="pbar" aria-hidden="true">${L.chunks.map((_, i) => `<span class="${i < c ? 'past' : i === c ? 'now' : ''}"></span>`).join('')}</div>
      ${objectives}
    </header>
    <div class="prose" id="prose">${chunk.html}</div>
    ${actions ? `<div class="actions">${actions}</div>` : ''}
    <nav class="pager">
      ${c > 0 ? `<a class="btn" href="#/lesson/${id}?c=${c - 1}">← 前へ</a>` : '<span></span>'}
      <span class="muted small">${c + 1} / ${L.chunks.length}</span>
      ${!isLast ? `<a class="btn primary" href="#/lesson/${id}?c=${c + 1}">次へ →</a>`
        : `<button class="btn primary" id="complete" ${p.completed ? 'disabled' : ''}>${p.completed ? '学習済み' : L.kind === 'case' ? 'このケーススタディを学習済みにする' : 'このレッスンを学習済みにする'}</button>`}
    </nav>
  </article>`;
  fillPersonal(app);
  mountAnims(app);
  window.scrollTo(0, 0);
  app.querySelector('#inst').addEventListener('change', async (e) => { S.settings.instructor = e.target.checked; applySettings(); await save('settings'); });
  app.querySelector('#toc').addEventListener('change', (e) => { location.hash = `#/lesson/${id}?c=${e.target.value}`; });
  const done = app.querySelector('#complete');
  if (done) done.addEventListener('click', async () => {
    S.progress[id].completed = true; S.progress[id].completedAt = srs.today(); await save('progress');
    let added = 0;
    for (const x of S.content.cards.filter(k => k.lesson === id)) if (!S.cards[x.id]) { S.cards[x.id] = srs.newState(); added++; }
    await save('cards');
    toast(`学習済みにしました。カード ${added} 枚を復習キューに入れました`);
    viewLesson(id, new URLSearchParams(`c=${c}`));
  });
}

// ---------- 理解度チェック ----------
async function viewQuiz(lid, params) {
  const L = S.content.lessons[lid];
  if (!L) return notFound();
  if (L.locked) return viewLocked(L);
  const kind = params.get('kind');
  let items = S.content.quiz.filter(q => q.lesson === lid && (!kind || q.kind === kind));
  const start = params.get('item');
  if (start && !kind) { const it = S.content.quiz.find(q => q.id === start); if (it) items = S.content.quiz.filter(q => q.lesson === lid && q.kind === it.kind); }
  if (!items.length) return notFound();
  let i = Math.max(0, items.findIndex(q => q.id === start)); if (i < 0) i = 0;
  const results = [];
  setTitle(`${kind === 'prereq' ? '前提チェック' : '理解度チェック'} ${lid}`); nav('path');
  const label = items[0].kind === 'prereq' ? '前提チェック' : '理解度チェック';
  const objText = Object.fromEntries(L.objectives.map(o => [o.id, o]));

  const render = () => {
    const q = items[i];
    const multi = q.type === 'multi';
    const order = shuffledOrder(q.choices.length);
    app.innerHTML = `
    <article class="quiz">
      <div class="muted small"><a href="#/lesson/${lid}">${esc(lid)}</a> › ${label} ${i + 1}/${items.length}${q.level ? ' <span class="badge">指導者</span>' : ''} <span class="badge">${esc(q.bloom)}</span></div>
      <h2 class="stem">${rich(q.stem)}</h2>
      <p class="muted small">${multi ? '当てはまるものをすべて選ぶ' : '1つ選ぶ'}</p>
      <form id="qf" class="choices">${order.map(k => `
        <label class="choice"><input type="${multi ? 'checkbox' : 'radio'}" name="a" value="${k}"><span>${rich(q.choices[k])}</span></label>`).join('')}
        <button class="btn primary" type="submit">答え合わせ</button>
      </form>
      <div id="fb"></div>
    </article>`;
    app.querySelector('#qf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const picked = [...app.querySelectorAll('input[name=a]:checked')].map(x => +x.value).sort();
      if (!picked.length) { toast('選択肢を選んでください'); return; }
      const ans = (Array.isArray(q.answer) ? q.answer : [q.answer]).slice().sort();
      const ok = JSON.stringify(picked) === JSON.stringify(ans);
      results.push({ q, ok });
      const st = S.quizStats[q.id] || { attempts: 0, history: [] };
      st.attempts++; st.last = ok; st.at = new Date().toISOString(); st.history = [...(st.history || []), ok ? 1 : 0].slice(-5);
      S.quizStats[q.id] = st; await save('quizStats'); await markActivity();
      app.querySelectorAll('.choice').forEach(el => {
        const k = +el.querySelector('input').value;
        el.classList.add(ans.includes(k) ? 'correct' : picked.includes(k) ? 'wrong' : 'other');
        el.querySelector('input').disabled = true;
      });
      app.querySelector('#qf button').remove();
      app.querySelector('#fb').innerHTML = `
        <div class="feedback ${ok ? 'ok' : 'ng'}"><strong>${ok ? '正解' : '不正解'}</strong>
          <p>${rich(q.explanation)}</p>
          ${q.objective && objText[q.objective] ? `<p class="muted small">学習目標: ${esc(objText[q.objective].text)}</p>` : ''}
        </div>
        <div class="pager">${i + 1 < items.length ? '<button class="btn primary" id="nx">次の問題 →</button>' : '<button class="btn primary" id="nx">結果を見る</button>'}</div>`;
      app.querySelector('#nx').addEventListener('click', () => { i++; i < items.length ? render() : summary(); });
    });
  };
  const summary = () => {
    const ok = results.filter(r => r.ok).length;
    const byObj = {};
    for (const r of results) if (r.q.objective) { (byObj[r.q.objective] ||= []).push(r.ok); }
    app.innerHTML = `
    <article class="card">
      <h2>${label}の結果</h2>
      <p class="big">${ok}<span class="unit">/ ${results.length}</span></p>
      ${Object.keys(byObj).length ? `<ul class="plain">${Object.entries(byObj).map(([o, v]) => `<li><span class="badge">${v.filter(Boolean).length}/${v.length}</span> ${esc(objText[o]?.text || o)}</li>`).join('')}</ul>` : ''}
      ${items[0].kind === 'prereq' && results.length - ok >= 2 ? `<p class="note">2問以上間違えたので、前のレッスンの要点カードを先に見直しましょう。</p>` : ''}
      <div class="actions"><a class="btn" href="#/lesson/${lid}">レッスンに戻る</a><a class="btn" href="#/quiz/${lid}?kind=${items[0].kind}">もう一度解く</a></div>
    </article>`;
  };
  render();
}

// ---------- 総括テスト(D-065、analysis/SUMMATIVE_TEST_PLAN.md) ----------
// 理解度チェックから選んで出し、答え合わせは最後にまとめて行う。モジュールを1つ選ぶと、そのモジュールの「モジュール末テスト」になる。
// 進行中のテストは端末に保存しない(画面を離れても、アプリを開いている間は続きから解ける)。
// 画面はアドレスで切り替える: #/test(トップ)・#/test?go=1(解いている問題)・#/test?result=1(直前の結果)
let T = null, T_RESULT = null;
const TEST_N_MODULE = 10;
const modOf = q => q.lesson.slice(0, 2);
function testPool() { return S.content.quiz.filter(q => q.kind === 'check' && !q.level); }
// 間違えたままの問題 → まだ解いていない問題 → 正解した問題(前に解いた日が古い順)の順に、学習目標が重ならないように n 問を選ぶ
function pickItems(pool, n) {
  const key = q => {
    const st = S.quizStats[q.id];
    if (!st) return [1, '', Math.random()];
    return st.last ? [2, st.at || '', Math.random()] : [0, '', Math.random()];
  };
  const ranked = pool.map(q => [key(q), q]).sort((a, b) => a[0][0] - b[0][0] || a[0][1].localeCompare(b[0][1]) || a[0][2] - b[0][2]).map(x => x[1]);
  const out = []; const objs = new Set();
  for (const q of ranked) { if (out.length >= n) break; if (!objs.has(q.objective)) { out.push(q); objs.add(q.objective); } }
  for (const q of ranked) { if (out.length >= n) break; if (!out.includes(q)) out.push(q); }
  return out;
}
function shuffle(a) { return shuffledOrder(a.length).map(i => a[i]); }
function buildTest(mode) {
  const pool = testPool();
  let items = [];
  if (mode === 'all') {
    // M1〜M7・M9 は各4問、M8 は本文4・ケース4
    for (const m of S.content.modules) {
      const mp = pool.filter(q => modOf(q) === m.id);
      if (m.id === 'M8') items.push(...pickItems(mp.filter(q => q.lesson.startsWith('M8-L')), 4), ...pickItems(mp.filter(q => q.lesson.startsWith('M8-C')), 4));
      else items.push(...pickItems(mp, 4));
    }
  } else {
    items = pickItems(pool.filter(q => modOf(q) === mode), TEST_N_MODULE);
  }
  return { mode, items: shuffle(items), picked: {}, orders: {}, i: 0 };
}
const testModeName = mode => mode === 'all' ? '全モジュール' : mode === 'retry' ? '間違えた問題' : `${mode} ${MODULE_NAMES[mode] || ''}(モジュール末テスト)`;

function viewTest(params) {
  setTitle('総括テスト'); nav('path');
  if (params.get('go') === '1' && T) { window.scrollTo(0, 0); return renderTestItem(); }
  if (params.get('result') === '1' && T_RESULT) return viewTestResult(T_RESULT.mode, T_RESULT.res);
  const log = (S.testLog || []).slice(-5).reverse();
  app.innerHTML = `
  <section class="card">
    <h2>総括テスト</h2>
    <p>理解度チェックの問題から選んで出します。答え合わせは最後にまとめて行います。間違えたままの問題と、長く解いていない問題を先に選びます。合格点はありません。モジュールごとの正答数と、間違えた問題を見直すのに使います。</p>
    ${T ? `<p class="note">解いている途中のテストがあります(${esc(testModeName(T.mode))}、${Object.keys(T.picked).length}/${T.items.length} 問に回答)。 <a class="btn small" href="#/test?go=1">続きから</a> <button type="button" class="btn small ghost" id="t-drop">やめる</button></p>` : ''}
    <div class="actions"><button type="button" class="btn primary" data-start="all">全モジュールから40問</button></div>
    <h3 class="sub">モジュールを選ぶ(各${TEST_N_MODULE}問)</h3>
    <div class="actions">${S.content.modules.map(m => `<button type="button" class="btn small" data-start="${m.id}">${esc(m.id)} ${esc(MODULE_NAMES[m.id] || '')}</button>`).join('')}</div>
    ${log.length ? `<h3 class="sub">これまでの結果(新しい順に5回)</h3><ul class="plain">${log.map(r => `<li><span class="badge">${r.correct}/${r.n}</span> ${esc(testModeName(r.mode))} <span class="muted small">${esc(r.at.slice(0, 10))}</span></li>`).join('')}</ul>` : ''}
    <p class="muted small">40問で約40分が目安です。学習用の確認で、所属の試験や評価に代わるものではありません。</p>
  </section>`;
  app.querySelectorAll('[data-start]').forEach(b => b.addEventListener('click', () => {
    if (T && Object.keys(T.picked).length && !confirm('解いている途中のテストをやめて、新しく始めます。よろしいですか?')) return;
    T = buildTest(b.dataset.start);
    if (!T.items.length) { T = null; toast('出せる問題がありません'); return; }
    location.hash = '#/test?go=1';
  }));
  app.querySelector('#t-drop')?.addEventListener('click', () => { if (confirm('解いている途中のテストをやめます。よろしいですか?')) { T = null; viewTest(new URLSearchParams()); } });
}

function renderTestItem() {
  const q = T.items[T.i]; const multi = q.type === 'multi';
  const order = T.orders[q.id] ||= shuffledOrder(q.choices.length);
  const picked = T.picked[q.id] || [];
  const last = T.i === T.items.length - 1;
  app.innerHTML = `
  <article class="quiz">
    <div class="muted small"><a href="#/test">総括テスト</a> › ${T.i + 1}/${T.items.length} <span class="badge">${esc(modOf(q))} ${esc(MODULE_NAMES[modOf(q)] || '')}</span> <span class="badge">${esc(q.bloom)}</span></div>
    <h2 class="stem">${rich(q.stem)}</h2>
    <p class="muted small">${multi ? '当てはまるものをすべて選ぶ' : '1つ選ぶ'}(答え合わせは最後にまとめて行います)</p>
    <form id="tf" class="choices">${order.map(k => `
      <label class="choice"><input type="${multi ? 'checkbox' : 'radio'}" name="a" value="${k}"${picked.includes(k) ? ' checked' : ''}><span>${rich(q.choices[k])}</span></label>`).join('')}
    </form>
    <div class="pager">
      ${T.i > 0 ? '<button type="button" class="btn" id="t-prev">← 前へ</button>' : '<span></span>'}
      <button type="button" class="btn primary" id="t-next">${last ? '答え合わせ' : '次へ →'}</button>
    </div>
    <p class="muted small" id="t-count">回答済み ${Object.keys(T.picked).length}/${T.items.length}</p>
  </article>`;
  app.querySelector('#tf').addEventListener('change', () => {
    const v = [...app.querySelectorAll('input[name=a]:checked')].map(x => +x.value).sort((a, b) => a - b);
    if (v.length) T.picked[q.id] = v; else delete T.picked[q.id];
    app.querySelector('#t-count').textContent = `回答済み ${Object.keys(T.picked).length}/${T.items.length}`;
  });
  app.querySelector('#t-prev')?.addEventListener('click', () => { T.i--; renderTestItem(); window.scrollTo(0, 0); });
  app.querySelector('#t-next').addEventListener('click', async () => {
    if (!last) { T.i++; renderTestItem(); window.scrollTo(0, 0); return; }
    const left = T.items.length - Object.keys(T.picked).length;
    if (left && !confirm(`まだ答えていない問題が ${left} 問あります(不正解として数えます)。答え合わせをしますか?`)) return;
    await finishTest();
  });
}

async function finishTest() {
  const t = T; T = null;
  const now = new Date().toISOString();
  const res = t.items.map(q => {
    const ans = (Array.isArray(q.answer) ? q.answer : [q.answer]).slice().sort((a, b) => a - b);
    const p = t.picked[q.id];
    const ok = p ? JSON.stringify(p) === JSON.stringify(ans) : false;
    if (p) {  // 答えた問題は、理解度チェックの記録にも入れる
      const st = S.quizStats[q.id] || { attempts: 0, history: [] };
      st.attempts++; st.last = ok; st.at = now; st.history = [...(st.history || []), ok ? 1 : 0].slice(-5);
      S.quizStats[q.id] = st;
    }
    return { q, ok, picked: p || null, ans };
  });
  await save('quizStats');
  const correct = res.filter(r => r.ok).length;
  S.testLog = [...(S.testLog || []), { at: now, mode: t.mode, n: res.length, correct, items: res.map(r => [r.q.id, r.picked ? (r.ok ? 1 : 0) : null]) }].slice(-50);
  await save('testLog'); await markActivity();
  T_RESULT = { mode: t.mode, res };
  location.hash = '#/test?result=1';
}

function viewTestResult(mode, res) {
  setTitle('総括テストの結果'); nav('path');
  const correct = res.filter(r => r.ok).length;
  const byMod = {};
  for (const r of res) { const m = modOf(r.q); (byMod[m] ||= [0, 0]); byMod[m][1]++; if (r.ok) byMod[m][0]++; }
  const wrong = res.filter(r => !r.ok);
  const ch = (q, ks) => ks.map(k => esc(q.choices[k])).join(' / ');
  app.innerHTML = `
  <article class="card">
    <h2>総括テストの結果</h2>
    <p class="muted small">${esc(testModeName(mode))}</p>
    <p class="big">${correct}<span class="unit">/ ${res.length}</span></p>
    <div class="tablewrap"><table><thead><tr><th>モジュール</th><th>正答</th></tr></thead><tbody>
      ${Object.entries(byMod).sort().map(([m, [a, n]]) => `<tr><td>${esc(m)} ${esc(MODULE_NAMES[m] || '')}</td><td><span class="badge ${a === n ? 'rate-ok' : a * 2 < n ? 'rate-ng' : 'rate-mid'}">${a}/${n}</span></td></tr>`).join('')}
    </tbody></table></div>
    <div class="actions">
      ${wrong.length ? '<button type="button" class="btn primary" id="t-retry">間違えた問題だけもう一度</button>' : ''}
      <a class="btn" href="#/test">総括テストのトップへ</a>
    </div>
  </article>
  ${wrong.length ? `<section class="card"><h2>間違えた問題(${wrong.length})</h2>
    ${wrong.map(r => `<div class="feedback ng">
      <p class="muted small"><a href="#/lesson/${r.q.lesson}">${esc(r.q.lesson)} ${esc(S.content.lessons[r.q.lesson]?.title || '')}</a> <span class="badge">${esc(r.q.bloom)}</span></p>
      <p><strong>${rich(r.q.stem)}</strong></p>
      <p class="small">あなたの答え: ${r.picked ? ch(r.q, r.picked) : '(未回答)'}</p>
      <p class="small">正解: ${ch(r.q, r.ans)}</p>
      <p>${rich(r.q.explanation)}</p>
    </div>`).join('')}</section>` : '<section class="card"><p>全問正解でした。</p></section>'}`;
  app.querySelector('#t-retry')?.addEventListener('click', () => {
    T = { mode: 'retry', items: shuffle(wrong.map(r => r.q)), picked: {}, orders: {}, i: 0 };
    location.hash = '#/test?go=1';
  });
}

// ---------- カード ----------
async function viewCards() {
  setTitle('カード'); nav('cards');
  const limits = { newPerDay: S.settings.newPerDay, reviewPerDay: S.settings.reviewPerDay };
  let { review, fresh, daily } = srs.buildQueue(S.content.cards, S.cards, S.daily, limits);
  S.daily = daily;
  const queue = [...review.map(c => ({ c, isNew: false })), ...fresh.map(c => ({ c, isNew: true }))];
  const inQueue = Object.keys(S.cards).length;
  if (!queue.length) {
    app.innerHTML = `<section class="card"><h2>カード</h2>
      <p>${inQueue ? '今日の復習は終わりました。' : 'まだ復習キューにカードがありません。レッスンの最後で「学習済みにする」を押すと、そのレッスンのカードが入ります。'}</p>
      <p class="muted small">キューのカード ${inQueue} 枚・全 ${S.content.cards.length} 枚</p>
      <div class="actions"><a class="btn" href="#/path">レッスンを選ぶ</a></div></section>`;
    return;
  }
  let shown = false;
  const render = () => {
    if (!queue.length) { toast('今日の分が終わりました'); return viewCards(); }
    const { c, isNew } = queue[0];
    app.innerHTML = `
    <article class="flash">
      <div class="muted small">残り ${queue.length} 枚 ${isNew ? '<span class="badge">新規</span>' : ''} <a href="#/lesson/${c.lesson}">${esc(c.lesson)}</a></div>
      <div class="face front">${rich(c.front)}</div>
      ${shown ? `<div class="face back">${rich(c.back)}${c.sources?.length ? `<div class="muted small">出典: ${c.sources.map(s => `<button type="button" class="cite" data-s="${s}" data-i="">${s}</button>`).join(' ')}</div>` : ''}</div>
        <div class="rate">
          <button class="btn r0" data-q="0">もう一度</button><button class="btn r3" data-q="3">難しい</button>
          <button class="btn r4 primary" data-q="4">普通</button><button class="btn r5" data-q="5">簡単</button>
        </div>`
        : '<button class="btn primary wide" id="flip">裏を見る</button>'}
    </article>`;
    if (!shown) app.querySelector('#flip').addEventListener('click', () => { shown = true; render(); });
    else app.querySelectorAll('.rate button').forEach(b => b.addEventListener('click', async () => {
      const qv = +b.dataset.q;
      const before = S.cards[c.id] || srs.newState();
      S.cards[c.id] = srs.review(before, qv);
      if (isNew && !before.seen) S.daily.newDone++; else S.daily.reviewDone++;
      queue.shift();
      if (qv < 3) queue.push({ c, isNew: false });
      shown = false;
      await save('cards'); await save('daily'); await markActivity();
      render();
    }));
  };
  render();
}

// ---------- シナリオ ----------
function viewScenario(id) {
  const sc = S.content.scenarios.find(s => s.id === id);
  if (!sc) return notFound();
  setTitle(sc.title); nav('path');
  let nodeId = sc.start; const path = []; const notes = [];
  let order = null, orderNode = null; // 場面ごとの表示順(選ぶ前と後で同じ順を使う)
  const rate = r => r ? `<span class="badge rate-${r === '妥当' ? 'ok' : r === '不適' ? 'ng' : 'mid'}">${esc(r)}</span>` : '';
  const render = (picked) => {
    const n = sc.nodes[nodeId];
    if (n.end) {
      app.innerHTML = `
      <article class="scenario">
        <div class="muted small"><a href="#/lesson/${sc.lesson}">${esc(sc.lesson)}</a> › シナリオ ${esc(sc.id)}</div>
        <h1>${esc(sc.title)}</h1>
        <div class="feedback">${rich(n.feedback)}</div>
        <h3>自己採点</h3>
        <div class="rubric">${sc.rubric.map(r => `<button class="btn" data-g="${r.grade}"><strong>${r.grade}</strong> ${esc(r.text)}</button>`).join('')}</div>
        <div class="actions"><a class="btn" href="#/scenario/${sc.id}" id="again">最初からやり直す</a><a class="btn" href="#/lesson/${sc.lesson}">レッスンに戻る</a></div>
      </article>`;
      app.querySelectorAll('.rubric button').forEach(b => b.addEventListener('click', async () => {
        (S.scenarioLog[sc.id] ||= []).push({ at: new Date().toISOString(), path, notes, grade: b.dataset.g });
        await save('scenarioLog'); await markActivity();
        app.querySelectorAll('.rubric button').forEach(x => x.classList.toggle('primary', x === b));
        toast(`自己採点 ${b.dataset.g} を記録しました`);
      }));
      return;
    }
    const decision = n.choices.some(ch => ch.rating);
    if (orderNode !== nodeId || !order || order.length !== n.choices.length) { order = shuffledOrder(n.choices.length); orderNode = nodeId; }
    app.innerHTML = `
    <article class="scenario">
      <div class="muted small"><a href="#/lesson/${sc.lesson}">${esc(sc.lesson)}</a> › シナリオ ${esc(sc.id)}</div>
      <h1>${esc(sc.title)}</h1>
      ${nodeId === sc.start ? `<p class="note small">${rich(sc.note)}</p>` : ''}
      <div class="situation">${rich(n.situation)}</div>
      <p class="prompt"><strong>${rich(n.prompt)}</strong></p>
      ${decision && picked == null ? `<label class="small" for="why">選ぶ前に、根拠を書く</label>
        <textarea id="why" rows="4" placeholder="観察したこと → 仕組み → 推定 → 行動の理由">${esc(notes[path.length] || '')}</textarea>
        <p class="muted small">書いてから選ぶと、模範の根拠と比べやすくなります。</p>` : ''}
      <div class="schoices">${order.map(k => {
        const ch = n.choices[k];
        const chosen = picked === k;
        const reveal = picked != null;
        return `<div class="schoice ${chosen ? 'chosen' : ''} ${reveal && !chosen ? 'dim' : ''}">
          ${picked == null ? `<button class="btn wide" data-k="${k}">${esc(ch.label)}</button>` : `<div class="lbl">${chosen ? '▶ ' : ''}${esc(ch.label)} ${rate(ch.rating)}</div>`}
          ${reveal && (chosen || !decision) ? `<div class="rationale">${rich(ch.rationale)}</div>` : ''}
          ${reveal && !chosen && decision ? `<details class="mini"><summary>この選択肢の評価</summary><div>${rate(ch.rating)} ${rich(ch.rationale)}</div></details>` : ''}
        </div>`;
      }).join('')}</div>
      ${picked != null ? `<div class="pager"><span></span><button class="btn primary" id="nx">次へ →</button></div>` : ''}
    </article>`;
    if (picked == null) app.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
      const t = app.querySelector('#why');
      if (t) notes[path.length] = t.value;
      if (t && !t.value.trim() && !confirm('根拠を書かずに選びますか?')) return;
      render(+b.dataset.k);
    }));
    else app.querySelector('#nx').addEventListener('click', () => {
      path.push({ node: nodeId, choice: picked });
      nodeId = n.choices[picked].next; render(null);
    });
    window.scrollTo(0, 0);
  };
  render(null);
}

// ---------- 設定 ----------
function lockedCount() {
  const n = S.base.locked || {};
  const t = [['レッスン', n.lessons], ['段落のまとまり', n.slots], ['クイズ', n.quiz], ['カード', n.cards], ['シナリオ', n.scenarios], ['事案の要約', n.incidents]].filter(x => x[1]).map(x => x[0] + x[1]);
  return t.length ? `(${t.join('・')})` : '';
}
function viewSettings() {
  setTitle('設定'); nav('settings');
  const s = S.settings;
  app.innerHTML = `
  <section class="card">
    <h2>表示</h2>
    <div class="form">
      <label>テーマ <select id="theme"><option value="system">端末に合わせる</option><option value="light">ライト</option><option value="dark">ダーク</option></select></label>
      <label>文字の大きさ <select id="font"><option value="s">小</option><option value="m">中</option><option value="l">大</option></select></label>
      <label class="switch"><input type="checkbox" id="instructor" ${s.instructor ? 'checked' : ''}> 指導者向けの内容を表示する</label>
    </div>
  </section>
  <section class="card">
    <h2>カード</h2>
    <div class="form">
      <label>1日の新規カードの上限 <input type="number" id="np" min="0" max="100" value="${s.newPerDay}"></label>
      <label>1日の復習カードの上限 <input type="number" id="rp" min="0" max="500" value="${s.reviewPerDay}"></label>
    </div>
  </section>
  <section class="card">
    <h2>暗号化した内容</h2>
    <p class="muted small">本人資料に基づく補足と、配布の条件が決まっていない資料を使った内容${lockedCount()}です。</p>
    ${!S.content.hasPersonalBundle ? '<p>このビルドには、暗号化した内容が含まれていません。</p>'
      : S.personal ? `<p>解錠済みです。レッスンの中に表示しています。</p><button class="btn" id="lock">施錠する(この端末の鍵を消す)</button>`
      : `<form id="unlock" class="form"><label>パスフレーズ <input type="password" id="pp" autocomplete="current-password" required></label>
         <button class="btn primary" type="submit">解錠する</button>
         <p class="muted small">パスフレーズは保存しません。解錠に成功すると、取り出しできない形の鍵をこの端末の中にだけ保存します。アプリを更新しても、入れ直しは要りません(パスフレーズを変えたときを除く)。</p></form>`}
  </section>
  <section class="card">
    <h2>学習記録</h2>
    <p class="muted small">学習記録はこの端末の中だけに保存しています。外部には送りません。</p>
    <div class="actions">
      <button class="btn" id="export">書き出す(JSON)</button>
      <label class="btn">読み込む<input type="file" id="import" accept="application/json" hidden></label>
      <button class="btn danger" id="reset">すべて消す</button>
    </div>
  </section>
  <section class="card muted small">
    <p>コンテンツの版 ${esc(S.content.content_version)}(ビルド ${esc(S.content.built_at.slice(0, 16).replace('T', ' '))})</p>
    <p>出典の頁は資料に印刷された頁(ない場合は PDF の頁)です。</p>
  </section>`;
  app.querySelector('#theme').value = s.theme; app.querySelector('#font').value = s.font;
  const upd = async () => {
    s.theme = app.querySelector('#theme').value; s.font = app.querySelector('#font').value;
    s.instructor = app.querySelector('#instructor').checked;
    s.newPerDay = Math.max(0, +app.querySelector('#np').value || 0); s.reviewPerDay = Math.max(0, +app.querySelector('#rp').value || 0);
    applySettings(); await save('settings');
  };
  ['#theme', '#font', '#instructor', '#np', '#rp'].forEach(sel => app.querySelector(sel).addEventListener('change', upd));
  const uf = app.querySelector('#unlock');
  if (uf) uf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = uf.querySelector('button'); btn.disabled = true; btn.textContent = '確認中…';
    try {
      const data = await pcrypto.unlock(app.querySelector('#pp').value, S.bundle);
      if (data) { S.personal = data; mergeLocked(); toast('解錠しました'); viewSettings(); }
      else { toast('パスフレーズが違います'); btn.disabled = false; btn.textContent = '解錠する'; }
    } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = '解錠する'; }
  });
  const lk = app.querySelector('#lock');
  if (lk) lk.addEventListener('click', async () => { await pcrypto.lock(); S.personal = null; mergeLocked(); toast('施錠しました'); viewSettings(); });
  app.querySelector('#export').addEventListener('click', async () => {
    const data = { app: 'FireOps Notes', exported_at: new Date().toISOString(), content_version: S.content.content_version, data: await store.exportAll() };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = `fireops-notes-${srs.today()}.json`; a.click(); URL.revokeObjectURL(a.href);
  });
  app.querySelector('#import').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!obj.data || obj.app !== 'FireOps Notes') throw new Error();
      if (!confirm('いまの学習記録を、読み込んだ記録で上書きします。よろしいですか?')) return;
      await store.importAll(obj.data); await loadState(); applySettings(); toast('読み込みました'); viewSettings();
    } catch { toast('読み込めませんでした(FireOps Notes の書き出しファイルを選んでください)'); }
  });
  app.querySelector('#reset').addEventListener('click', async () => {
    if (!confirm('この端末の学習記録をすべて消します。元に戻せません。よろしいですか?')) return;
    for (const k of await store.keys()) await store.del(k);
    S.personal = null; mergeLocked(); await loadState(); applySettings(); toast('消しました'); viewSettings();
  });
}

function notFound() { setTitle('見つかりません'); app.innerHTML = `<section class="card"><h2>ページが見つかりません</h2><a class="btn" href="#/">ホームへ</a></section>`; }

// ---------- 起動 ----------
async function loadState() {
  S.settings = { ...S.settings, ...(await store.get('settings', {})) };
  for (const k of ['progress', 'quizStats', 'cards', 'daily', 'scenarioLog', 'seen']) S[k] = await store.get(k, {});
  S.activity = await store.get('activity', []);
  S.testLog = await store.get('testLog', []);
}
function route() {
  closeSheet();
  const h = location.hash.replace(/^#/, '') || '/';
  const [p, qs] = h.split('?');
  const params = new URLSearchParams(qs || '');
  const seg = p.split('/').filter(Boolean);
  if (!seg.length) return viewHome();
  if (seg[0] === 'path') return viewPath();
  if (seg[0] === 'lesson') return viewLesson(seg[1], params);
  if (seg[0] === 'quiz') return viewQuiz(seg[1], params);
  if (seg[0] === 'test') return viewTest(params);
  if (seg[0] === 'cards') return viewCards();
  if (seg[0] === 'scenario') return viewScenario(seg[1]);
  if (seg[0] === 'settings') return viewSettings();
  return notFound();
}
async function boot() {
  await loadState(); applySettings();
  try {
    const r = await fetch('./data/content.json', { cache: 'no-cache' });
    S.base = S.content = await r.json();
  } catch {
    app.innerHTML = '<section class="card"><h2>コンテンツを読み込めませんでした</h2><p>一度オンラインで開くと、以後はオフラインでも使えます。</p></section>';
    return;
  }
  if (S.content.hasPersonalBundle) {
    S.bundle = await pcrypto.fetchBundle();
    if (S.bundle) S.personal = await pcrypto.restore(S.bundle);
    mergeLocked();
  }
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) document.getElementById('update').hidden = false;
        });
      });
    }).catch(() => {});
  }
}
document.getElementById('reload')?.addEventListener('click', () => location.reload());
boot();
