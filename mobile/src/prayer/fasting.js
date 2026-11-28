// Days the user fasted, kept privately on the phone (keyed by Hijri date),
// the Ramadan days missed with an excuse and the fasts made up since (qada.js).
import * as SecureStore from 'expo-secure-store';

const KEY = 'fastingLog';
const MISSED_KEY = 'fastingMissed';
const MADE_UP_KEY = 'fastingMadeUp';
const id = (h) => `${h.year}-${h.month}-${h.day}`;

async function readJSON(key, fallback) {
  try {
    return JSON.parse((await SecureStore.getItemAsync(key)) || 'null') ?? fallback;
  } catch (e) {
    return fallback;
  }
}

export async function getFasts() {
  return new Set(await readJSON(KEY, []));
}

/** Toggles the fast for Hijri date h; returns the updated set. Fasting clears a "missed" mark. */
export async function toggleFast(h) {
  const set = await getFasts();
  const k = id(h);
  if (set.has(k)) set.delete(k); else set.add(k);
  // Keep the last ~3 years so the store stays small.
  const kept = [...set].filter(x => Number(x.split('-')[0]) >= h.year - 3);
  await SecureStore.setItemAsync(KEY, JSON.stringify(kept));
  if (set.has(k)) await setMissed(h, null);
  return new Set(kept);
}

export const hasFasted = (set, h) => set.has(id(h));
export const countInMonth = (set, year, month) => [...set].filter(x => x.startsWith(`${year}-${month}-`)).length;

/** { 'y-m-d': reason } */
export const getMissed = () => readJSON(MISSED_KEY, {});

/** Marks Hijri day h as missed for `reason`, or clears it (reason null). Returns the map. */
export async function setMissed(h, reason) {
  const missed = await getMissed();
  const k = id(h);
  if (reason) missed[k] = reason; else delete missed[k];
  for (const x of Object.keys(missed)) if (Number(x.split('-')[0]) < h.year - 3) delete missed[x];
  await SecureStore.setItemAsync(MISSED_KEY, JSON.stringify(missed));
  if (reason) {
    const set = await getFasts();
    if (set.delete(k)) await SecureStore.setItemAsync(KEY, JSON.stringify([...set]));
  }
  return missed;
}

export const missedReason = (missed, h) => missed?.[id(h)] || null;

/** ['YYYY-MM-DD'] */
export const getMadeUp = () => readJSON(MADE_UP_KEY, []);

/** One more (or one fewer) made-up fast; returns the list. */
export async function changeMadeUp(dayIso, add = true) {
  const list = await getMadeUp();
  if (add) list.push(dayIso);
  else {
    const i = list.lastIndexOf(dayIso) >= 0 ? list.lastIndexOf(dayIso) : list.length - 1;
    if (i >= 0) list.splice(i, 1);
  }
  const kept = list.slice(-120);
  await SecureStore.setItemAsync(MADE_UP_KEY, JSON.stringify(kept));
  return kept;
}
