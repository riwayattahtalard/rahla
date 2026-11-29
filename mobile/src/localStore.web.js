// Web twin of localStore.js: the small JSON documents (prayer log, daily
// deeds…) live in the browser's localStorage.
const PREFIX = 'rahla.local.';

export async function readLocal(name, fallback) {
  try {
    const raw = globalThis.localStorage.getItem(PREFIX + name);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (_e) {
    return fallback;
  }
}

export async function writeLocal(name, value) {
  globalThis.localStorage.setItem(PREFIX + name, JSON.stringify(value));
}
