// The Hijri calendar as each country actually follows it. The phone computes
// the calendar (hijri.js), which can be a day early or late against the
// moon sighting; our API publishes the day each month really began in a
// country (admin → Ramadan), and the shift (-2..+2) is derived from it here.
// Pure (unit-tested): the cached list is passed in.
import { toHijri } from './hijri.js';

const DAY = 86400000;
// An entry is "in force" for the month it starts (30 days at most), and an
// announced start up to 30 days ahead already shifts the countdown to it.
const MONTH_DAYS = 30;

const pad = (n) => String(n).padStart(2, '0');
export const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
const noon = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);

/**
 * The entries that apply to `country`: its own, and the "*" ones for the
 * months it has none. Sorted by date.
 */
export function monthStartsFor(list, country) {
  const byMonth = new Map();
  for (const e of list || []) {
    if (!e?.starts_on || (e.country_code !== '*' && e.country_code !== country)) continue;
    const k = `${e.hijri_year}-${e.hijri_month}`;
    const had = byMonth.get(k);
    if (!had || (had.country_code === '*' && e.country_code === country)) byMonth.set(k, e);
  }
  return [...byMonth.values()].sort((a, b) => (a.starts_on < b.starts_on ? -1 : a.starts_on > b.starts_on ? 1 : 0));
}

/** The shift that makes `entry.starts_on` the 1st of its month, or null if none in -2..+2 does. */
export function offsetForEntry(entry) {
  const on = fromIso(entry.starts_on);
  for (const o of [0, -1, 1, -2, 2]) {
    const h = toHijri(on, o);
    if (h.year === entry.hijri_year && h.month === entry.hijri_month && h.day === 1) return o;
  }
  return null;
}

/** The entry that rules `date`: the month in force, else one announced within 30 days. */
export function entryOn(starts, date) {
  const t = noon(date).getTime();
  let current = null;
  let upcoming = null;
  for (const e of starts || []) {
    const s = fromIso(e.starts_on).getTime();
    if (s <= t && t - s < MONTH_DAYS * DAY) current = e;
    else if (s > t && s - t <= MONTH_DAYS * DAY && !upcoming) upcoming = e;
  }
  return current || upcoming;
}

/**
 * The Hijri shift for `date`. The user's own shift wins when they chose one
 * (hijriSource 'user'); otherwise the announced start, else none.
 * `settings.hijriStarts`: monthStartsFor(cached list, country).
 */
export function hijriOffsetOn(settings, date = new Date()) {
  if (settings?.hijriSource === 'user') return settings.hijriAdjust || 0;
  const e = entryOn(settings?.hijriStarts, date);
  const o = e ? offsetForEntry(e) : null;
  return o ?? 0;
}

/** The Hijri date of `date` as the country follows it. */
export const hijriOn = (date, settings) => toHijri(date, hijriOffsetOn(settings, date));

/** Whether `date` is a day of Ramadan (a fasting day). */
export const isRamadanDay = (date, settings) => hijriOn(date, settings).month === 9;

/**
 * The 1st of the next Ramadan (or of the current one), as a Date at noon,
 * day by day so that each day uses its own shift. null if none within 400 days.
 */
export function ramadanStart(settings, from = new Date()) {
  const base = noon(from);
  const h0 = hijriOn(base, settings);
  if (h0.month === 9) return new Date(base.getTime() - (h0.day - 1) * DAY);
  for (let i = 1; i < 400; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12);
    const h = hijriOn(d, settings);
    if (h.month === 9 && h.day === 1) return d;
  }
  return null;
}

/** The days of the Ramadan containing (or following) `from`: [{ day, date }]. */
export function ramadanDays(settings, from = new Date()) {
  const start = ramadanStart(settings, from);
  if (!start) return [];
  const out = [];
  for (let i = 0; i < 31; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12);
    const h = hijriOn(d, settings);
    if (h.month !== 9) break;
    out.push({ day: h.day, date: d });
  }
  return out;
}

/** The odd nights of the last ten (21, 23 … 29): each begins at Maghrib of the day before. */
export const isOddLastNightEve = (hijriDay) => hijriDay >= 20 && hijriDay <= 28 && hijriDay % 2 === 0;
