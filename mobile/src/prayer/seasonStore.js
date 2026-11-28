// The country's calendar from our API (month starts, zakat al-fitr), kept on
// the phone so prayer times, reminders and widgets work offline. Refreshed
// when the app comes to the foreground and by the background task, at most
// once an hour.
import * as SecureStore from 'expo-secure-store';
import { countryCodeOf } from './methods';

const KEY = 'seasonCalendar';
const MAX_AGE_MS = 60 * 60 * 1000;

export async function getSeasonCalendar() {
  try {
    return JSON.parse((await SecureStore.getItemAsync(KEY)) || 'null');
  } catch (_e) {
    return null;
  }
}

/** Fetches the calendar for the place's country when the copy is old; returns the copy in use. */
export async function refreshSeasonCalendar(api, place, { force = false } = {}) {
  const country = countryCodeOf(place) || '';
  const cached = await getSeasonCalendar();
  const fresh = cached && cached.country === country && Date.now() - (cached.fetchedAt || 0) < MAX_AGE_MS;
  if (fresh && !force) return cached;
  const data = await api.getSeasonCalendar(country);
  if (!data || !Array.isArray(data.month_starts)) return cached; // offline: keep the last copy
  const next = { country, fetchedAt: Date.now(), month_starts: data.month_starts, zakat_fitr: data.zakat_fitr || null };
  await SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

/** Whether two calendars shift the Hijri dates differently (then reminders are rebuilt). */
export const calendarChanged = (a, b) =>
  JSON.stringify(a?.month_starts || []) !== JSON.stringify(b?.month_starts || []);
