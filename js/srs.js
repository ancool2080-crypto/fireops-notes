// 要点カードの間隔反復(SM-2 の簡易版、DESIGN §7.2)
// 評価: 0=もう一度 / 3=難しい / 4=普通 / 5=簡単

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

export function newState() {
  return { ef: 2.5, interval: 0, reps: 0, due: today(), lapses: 0, seen: false };
}

export function review(state, q) {
  const s = { ...state, seen: true };
  if (q < 3) {
    s.reps = 0; s.interval = 0; s.lapses = (s.lapses || 0) + 1;
    s.due = today(); // 同じ日のうちにもう一度
  } else {
    s.reps += 1;
    if (s.reps === 1) s.interval = q === 5 ? 3 : 1;
    else if (s.reps === 2) s.interval = q === 3 ? 3 : 6;
    else s.interval = Math.max(1, Math.round(s.interval * (q === 3 ? 1.2 : s.ef) * (q === 5 ? 1.3 : 1)));
    s.ef = Math.max(1.3, s.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
    s.due = addDays(today(), s.interval);
  }
  s.last = today();
  return s;
}

// 今日のキュー: 期限の来た復習カード(上限 maxReview)+未学習のカード(上限 maxNew から今日の消化分を引く)
export function buildQueue(cards, states, daily, limits) {
  const t = today();
  const due = []; const fresh = [];
  for (const c of cards) {
    const s = states[c.id];
    if (!s) continue;              // キューに入っていないカード(未学習のレッスン)
    if (!s.seen) fresh.push(c);
    else if (s.due <= t) due.push(c);
  }
  due.sort((a, b) => (states[a.id].due < states[b.id].due ? -1 : 1));
  const d = daily.date === t ? daily : { date: t, newDone: 0, reviewDone: 0 };
  const nNew = Math.max(0, limits.newPerDay - d.newDone);
  const nRev = Math.max(0, limits.reviewPerDay - d.reviewDone);
  return { review: due.slice(0, nRev), fresh: fresh.slice(0, nNew), daily: d };
}
