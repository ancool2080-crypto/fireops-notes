// 端末内の保存(IndexedDB。使えない環境では localStorage、それも使えなければメモリ)。外部へは送らない。
const DB = 'fireops-notes';
const STORE = 'kv';
let dbp = null;
const mem = new Map();

function openDB() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbp;
}

function lsGet(k) {
  try { const v = localStorage.getItem('fon:' + k); return v == null ? undefined : JSON.parse(v); } catch { return mem.get(k); }
}
function lsSet(k, v) {
  try { localStorage.setItem('fon:' + k, JSON.stringify(v)); } catch { mem.set(k, v); }
}

export async function get(key, fallback) {
  const db = await openDB();
  if (!db) { const v = lsGet(key); return v === undefined ? fallback : v; }
  return new Promise((resolve) => {
    try {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => resolve(r.result === undefined ? fallback : r.result);
      r.onerror = () => resolve(fallback);
    } catch { resolve(fallback); }
  });
}

export async function set(key, value) {
  const db = await openDB();
  if (!db) return lsSet(key, value);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
}

export async function del(key) {
  const db = await openDB();
  if (!db) { try { localStorage.removeItem('fon:' + key); } catch { mem.delete(key); } return; }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
}

export async function keys() {
  const db = await openDB();
  if (!db) {
    try { return Object.keys(localStorage).filter(k => k.startsWith('fon:')).map(k => k.slice(4)); } catch { return [...mem.keys()]; }
  }
  return new Promise((resolve) => {
    try {
      const r = db.transaction(STORE).objectStore(STORE).getAllKeys();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve([]);
    } catch { resolve([]); }
  });
}

// 学習記録をまとめて書き出す・読み込む(暗号鍵は含めない)
export async function exportAll() {
  const out = {};
  for (const k of await keys()) if (k !== 'personalKey') out[k] = await get(k);
  return out;
}
export async function importAll(obj) {
  for (const [k, v] of Object.entries(obj)) if (k !== 'personalKey') await set(k, v);
}
