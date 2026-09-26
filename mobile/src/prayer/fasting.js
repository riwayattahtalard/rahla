// Days the user fasted, kept privately on the phone (keyed by Hijri date).
import * as SecureStore from 'expo-secure-store';

const KEY = 'fastingLog';
const id = (h) => `${h.year}-${h.month}-${h.day}`;

export async function getFasts() {
  try {
    return new Set(JSON.parse((await SecureStore.getItemAsync(KEY)) || '[]'));
  } catch (e) {
    return new Set();
  }
}

/** Toggles the fast for Hijri date h; returns the updated set. */
export async function toggleFast(h) {
  const set = await getFasts();
  const k = id(h);
  if (set.has(k)) set.delete(k); else set.add(k);
  // Keep the last ~3 years so the store stays small.
  const kept = [...set].filter(x => Number(x.split('-')[0]) >= h.year - 3);
  await SecureStore.setItemAsync(KEY, JSON.stringify(kept));
  return new Set(kept);
}

export const hasFasted = (set, h) => set.has(id(h));
export const countInMonth = (set, year, month) => [...set].filter(x => x.startsWith(`${year}-${month}-`)).length;
