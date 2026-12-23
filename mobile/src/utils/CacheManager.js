// Media kept on the phone for offline use: surah recitations, story
// narrations and pictures, lesson sounds. One file per URL in audio/ (the
// name predates pictures). The names on disk are kept in memory, so players
// can swap a URL for its local copy without waiting (resolve).
import * as FileSystem from 'expo-file-system/legacy';
import { devLog } from './devLog';

const AUDIO_DIR = `${FileSystem.documentDirectory}audio/`;

// Last two segments of the URL: reciter folder + file (001.mp3 exists for every reciter).
const nameFor = (url) => {
  const clean = String(url).split('?')[0];
  const segments = clean.split('/');
  return `${segments[segments.length - 2]}_${segments[segments.length - 1]}`;
};

let names = new Set();
let loading = null;
const load = () => loading || (loading = (async () => {
  await FileSystem.makeDirectoryAsync(AUDIO_DIR, { intermediates: true }).catch(() => {});
  names = new Set(await FileSystem.readDirectoryAsync(AUDIO_DIR).catch(() => []));
})());

export const CacheManager = {
  /** Reads what is on disk (once). Call early: resolve() knows nothing before. */
  init: load,

  getLocalPath: (url) => `${AUDIO_DIR}${nameFor(url)}`,

  /** The local copy of url when downloaded, else url itself. Synchronous. */
  resolve: (url) => (url && names.has(nameFor(url)) ? `${AUDIO_DIR}${nameFor(url)}` : url),

  isCached: async (url) => {
    await load();
    return names.has(nameFor(url));
  },

  /** Downloads url (no-op when already there). Resolves to the local uri, or null on failure. */
  download: async (url, onProgress) => {
    await load();
    const name = nameFor(url);
    const localUri = `${AUDIO_DIR}${name}`;
    if (names.has(name)) return localUri;
    // Written under a temporary name: an interrupted download never looks complete.
    const partial = `${localUri}.part`;
    const task = FileSystem.createDownloadResumable(url, partial, {}, (p) => {
      if (onProgress && p.totalBytesExpectedToWrite > 0) onProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite);
    });
    try {
      const res = await task.downloadAsync();
      if (!res || res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res?.status}`);
      await FileSystem.moveAsync({ from: partial, to: localUri });
      names.add(name);
      return localUri;
    } catch (e) {
      devLog('Download error:', url, e.message);
      FileSystem.deleteAsync(partial, { idempotent: true }).catch(() => {});
      return null;
    }
  },

  remove: async (url) => {
    await load();
    const name = nameFor(url);
    await FileSystem.deleteAsync(`${AUDIO_DIR}${name}`, { idempotent: true });
    names.delete(name);
  },

  /** Total bytes of the given URLs' local copies. */
  sizeOf: async (urls) => {
    await load();
    let total = 0;
    for (const url of urls) {
      if (!names.has(nameFor(url))) continue;
      const info = await FileSystem.getInfoAsync(`${AUDIO_DIR}${nameFor(url)}`).catch(() => null);
      total += info?.size || 0;
    }
    return total;
  },

  clearCache: async () => {
    await FileSystem.deleteAsync(AUDIO_DIR, { idempotent: true });
    loading = null;
    await load();
  },
};
