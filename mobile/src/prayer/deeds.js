// What the user did each day: the five prayers, tarawih and the Ramadan
// checklist. Kept only on the phone, one small number per day (a bit per
// deed). Pure (unit-tested); the store is deedsStore.js.

export const PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
// Order matters: a deed's bit is its position. Append new deeds at the end.
export const DEEDS = [...PRAYER_KEYS, 'tarawih', 'quran', 'dhikr', 'sadaqa', 'dua', 'excused'];
// "excused": a day without prayers (menstruation, post-natal bleeding): the
// streak is paused, not broken, and nothing is asked that day.
const bit = (key) => 1 << DEEDS.indexOf(key);

// About four months: enough for the week and Ramadan views, small on disk.
const KEEP_DAYS = 130;

const pad = (n) => String(n).padStart(2, '0');
export const dayId = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

export const hasDeed = (log, date, key) => ((log?.[dayId(date)] || 0) & bit(key)) !== 0;

/** A new log with `key` switched for `date` (older days dropped). */
export function toggleDeed(log, date, key, now = date) {
  const id = dayId(date);
  const next = { ...(log || {}) };
  const v = (next[id] || 0) ^ bit(key);
  if (v) next[id] = v; else delete next[id];
  const oldest = dayId(addDays(now, -KEEP_DAYS));
  for (const k of Object.keys(next)) if (k < oldest) delete next[k];
  return next;
}

export const prayedCount = (log, date) => PRAYER_KEYS.filter((k) => hasDeed(log, date, k)).length;

/**
 * Days in a row, up to `today`, with all five prayers logged. Excused days
 * neither count nor break it; today only counts once complete.
 */
export function prayerStreak(log, today = new Date()) {
  let n = 0;
  for (let i = 0; i < KEEP_DAYS; i++) {
    const d = addDays(today, -i);
    if (hasDeed(log, d, 'excused')) continue;
    if (prayedCount(log, d) === 5) n++;
    else if (i > 0) break;
  }
  return n;
}

/** The last 7 days, oldest first: [{ date, prayed, excused }]. */
export const lastWeek = (log, today = new Date()) =>
  Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, prayed: prayedCount(log, date), excused: hasDeed(log, date, 'excused') };
  });
