// On-phone storage for the offline cache (see offline.js): one JSON file per answer.
import * as FileSystem from 'expo-file-system/legacy';

const DIR = `${FileSystem.documentDirectory}api-cache/`;
let ready = null;
const ensureDir = () => ready || (ready = FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {}));

export const offlineStore = {
  read: async (key) => {
    try {
      return JSON.parse(await FileSystem.readAsStringAsync(`${DIR}${key}.json`));
    } catch (_e) {
      return undefined; // no copy (or unreadable): behave as if never cached
    }
  },
  write: async (key, value) => {
    await ensureDir();
    await FileSystem.writeAsStringAsync(`${DIR}${key}.json`, JSON.stringify(value));
  },
  remove: async (key) => {
    await FileSystem.deleteAsync(`${DIR}${key}.json`, { idempotent: true });
  },
  /** Removes every copy whose key starts with prefix (an account's own answers). */
  removePrefix: async (prefix) => {
    const files = await FileSystem.readDirectoryAsync(DIR).catch(() => []);
    await Promise.all(files.filter((f) => f.startsWith(prefix))
      .map((f) => FileSystem.deleteAsync(`${DIR}${f}`, { idempotent: true }).catch(() => {})));
  },
  clear: async () => {
    await FileSystem.deleteAsync(DIR, { idempotent: true });
    ready = null;
  },
};
