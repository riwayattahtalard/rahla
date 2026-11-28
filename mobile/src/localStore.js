// Small JSON documents kept on the phone (prayer log, daily deeds…): files
// in the app's documents, not the secure store (whose values must stay
// small) nor the offline cache (which "clear cache" empties).
import * as FileSystem from 'expo-file-system/legacy';

const DIR = `${FileSystem.documentDirectory}local/`;
let ready = null;
const ensureDir = () => ready || (ready = FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {}));

export async function readLocal(name, fallback) {
  try {
    return JSON.parse(await FileSystem.readAsStringAsync(`${DIR}${name}.json`));
  } catch (_e) {
    return fallback;
  }
}

export async function writeLocal(name, value) {
  await ensureDir();
  await FileSystem.writeAsStringAsync(`${DIR}${name}.json`, JSON.stringify(value));
}
