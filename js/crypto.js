// 暗号化バンドル(本人資料と、配布不可〔dist: false〕の内容)の復号(DESIGN §7.4 案A、D-020)
// パスフレーズから PBKDF2 で鍵を作り、AES-GCM で復号する。
// 復号に成功した鍵は「取り出し不可」の CryptoKey として端末内に保存し、パスフレーズ自体は保存しない。
import * as store from './store.js';

const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function fetchBundle() {
  try {
    const r = await fetch('./data/personal.enc.json', { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

async function deriveKey(passphrase, bundle) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64(bundle.salt), iterations: bundle.iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
}

async function decryptWith(key, bundle) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(bundle.iv) }, key, b64(bundle.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

// パスフレーズで解錠。成功したら鍵を保存して中身を返す。失敗したら null。
export async function unlock(passphrase, bundle) {
  if (!crypto?.subtle) throw new Error('この環境では暗号機能を使えません(https か localhost で開いてください)');
  try {
    const key = await deriveKey(passphrase, bundle);
    const data = await decryptWith(key, bundle);
    await store.set('personalKey', { key, salt: bundle.salt });
    return data;
  } catch { return null; }
}

// 保存済みの鍵で復号。ソルトはビルドをまたいで同じなので(D-069)、更新のあとも入れ直さずに開ける。
// パスフレーズを変えたときはソルトも変わり、保存済みの鍵は使えないので null(もう一度入れてもらう)
export async function restore(bundle) {
  const saved = await store.get('personalKey');
  if (!saved || !bundle || saved.salt !== bundle.salt || !crypto?.subtle) return null;
  try { return await decryptWith(saved.key, bundle); } catch { return null; }
}

export async function lock() { await store.del('personalKey'); }
