// Offline reading: read-only API answers (Quran text, azkar, the Path, the
// kids curriculum…) are kept on the phone; when the network or the server is
// unavailable, the last copy is served instead of an error.
// Pure core (the store is injected) so it is unit-tested; see offlineStore.js.

// Only data that is safe to show slightly stale. Personal counters (XP,
// progress, goals) are never served from cache.
const CACHEABLE = [
  /^\/quran\/(surahs|juz|pages|words|tajweed|tafsir)/,
  /^\/audio\/surah\//,
  /^\/learn\/courses/,
  /^\/alphabet\/lessons/,
  /^\/hadiths\/(collections|today)/,
  /^\/azkar(\/|\?|$)/,
  /^\/learn\/path$/,
  /^\/kids\/curriculum$/,
  /^\/audio\/reciters$/,
  /^\/transcendence\/tafsir\//,
  /^\/stories(\/|\?|$)/,
];

export const isCacheable = (path) => CACHEABLE.some((re) => re.test(path));

/**
 * The commentary of one ayah from a downloaded surah ({ source, lang, ayahs }),
 * or null. An empty ayah belongs to the group commented with the one before.
 */
export function tafsirFromSurah(surahTafsir, ayah) {
  const list = surahTafsir?.ayahs;
  if (!Array.isArray(list) || ayah < 1 || ayah > list.length) return null;
  for (let i = ayah - 1; i >= 0; i--) {
    if (list[i]) return { insight: list[i], source: surahTafsir.source, lang: surahTafsir.lang, ayah_number: ayah };
  }
  return null;
}

/** A file-name-safe key for a path (djb2 hash + a readable prefix). */
export function cacheKey(path) {
  let h = 5381;
  for (let i = 0; i < path.length; i++) h = ((h << 5) + h + path.charCodeAt(i)) >>> 0;
  const readable = path.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40);
  return `${readable}_${h.toString(36)}`;
}

// A server that answered (4xx: not found, forbidden…) is not "offline": its
// answer stands. Network failures have no status; 5xx/408 mean the server is down.
const isOfflineError = (e) => !e?.status || e.status >= 500 || e.status === 408;

/**
 * fetchFn() performs the request. store: { read(key) → value | undefined, write(key, value) }.
 * Returns { data, fromCache }.
 */
export async function readThrough(path, fetchFn, store) {
  if (!isCacheable(path)) return { data: await fetchFn(), fromCache: false };
  const key = cacheKey(path);
  try {
    const data = await fetchFn();
    Promise.resolve(store.write(key, data)).catch(() => {}); // never slows or breaks the answer
    return { data, fromCache: false };
  } catch (e) {
    if (!isOfflineError(e)) throw e;
    const cached = await Promise.resolve(store.read(key)).catch(() => undefined);
    if (cached === undefined) throw e;
    return { data: cached, fromCache: true };
  }
}
