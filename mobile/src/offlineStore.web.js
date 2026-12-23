// Web twin of offlineStore.js: the offline copies of API answers go to
// IndexedDB (the whole Quran text is too big for localStorage).
const DB = 'rahla-offline';
const STORE = 'api-cache';

let opening = null;
const db = () => opening || (opening = new Promise((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => { opening = null; reject(req.error); };
}));

const run = async (mode, fn) => {
  const tx = (await db()).transaction(STORE, mode);
  const req = fn(tx.objectStore(STORE));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const offlineStore = {
  read: (key) => run('readonly', (s) => s.get(key)).catch(() => undefined),
  write: (key, value) => run('readwrite', (s) => s.put(value, key)),
  remove: (key) => run('readwrite', (s) => s.delete(key)),
  removePrefix: (prefix) => run('readwrite', (s) => s.delete(IDBKeyRange.bound(prefix, `${prefix}\uffff`))),
  clear: () => run('readwrite', (s) => s.clear()),
};
