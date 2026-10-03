// The prayer reminders to schedule: one dated notification per prayer for the
// next days, each computed for its own date (times move every day, and by an
// hour when the clocks change). Pure (unit-tested); notificationService.js
// hands the result to expo-notifications.
import { computePrayerTimes } from './times.js';

// iOS keeps at most 64 pending notifications: 10 days × 5 prayers leaves room
// for the other reminders. Opening the app (Home, Prayer times) refreshes them.
export const PRAYER_DAYS = 10;

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** [{ id, key, en, ar, at }] for the obligatory prayers still ahead, oldest first. */
export function prayerSchedule(place, settings, now = new Date(), days = PRAYER_DAYS) {
  const out = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);
    for (const p of computePrayerTimes(place, settings, date)) {
      if (p.nonFard || p.at <= now) continue;
      out.push({ id: `prayer-${p.key}-${dayKey(date)}`, key: p.key, en: p.en, ar: p.ar, at: p.at });
    }
  }
  return out;
}
