// Data the app hands to the home-screen widgets (one small JSON file). The
// widget task runs in the background without the app's screens, so it reads
// everything from here (and the prayer settings from their own storage).
import * as FileSystem from 'expo-file-system/legacy';
import { createMergeQueue } from './mergeQueue';

const FILE = `${FileSystem.documentDirectory}widgets.json`;

export async function readWidgetData() {
  try {
    return JSON.parse(await FileSystem.readAsStringAsync(FILE));
  } catch (_e) {
    return {};
  }
}

/** Merges `patch` into the saved data (updates are applied one at a time). */
export const writeWidgetData = createMergeQueue(readWidgetData, (next) =>
  FileSystem.writeAsStringAsync(FILE, JSON.stringify(next)));
