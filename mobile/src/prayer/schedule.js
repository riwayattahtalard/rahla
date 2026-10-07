// The prayer reminders to schedule: one dated notification per prayer for the
// next days, each computed for its own date (times move every day, and by an
// hour when the clocks change). Pure (unit-tested); notificationService.js
// hands the result to expo-notifications.
import { computePrayerTimes } from './times.js';

// iOS keeps at most 64 pending notifications: 10 days × 5 prayers leaves room
// for the other reminders. Opening the app (Home, Prayer times) refreshes them.
export const PRAYER_DAYS = 10;
// With a reminder before each prayer there are twice as many: fewer days.
export const PRAYER_DAYS_WITH_BEFORE = 5;

export const OBLIGATORY = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const BEFORE_CHOICES = [0, 5, 10, 15, 30];

// Friday (getDay() === 5): a reminder an hour before Jumu'a, and one in the
// morning to read Surat Al-Kahf.
const FRIDAY = 5;
const JUMUAH_BEFORE_MIN = 60;
const KAHF_AT = [10, 0];

/**
 * Which reminders the user wants: `prayers` (key → false to silence one
 * prayer), `before` (minutes, 0 = none), `jumuah`, `kahf`.
 */
export const DEFAULT_PRAYER_PREFS = { prayers: {}, before: 0, jumuah: true, kahf: true };

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const minutesBefore = (at, min) => new Date(at.getTime() - min * 60000);

/**
 * [{ id, kind, key, en, ar, at, minutes? }] still ahead, in time order.
 * kind: 'adhan' (the prayer time), 'before' (`minutes` before it),
 * 'jumuah' (Friday, before Dhuhr), 'kahf' (Friday morning).
 */
export function prayerSchedule(place, settings, now = new Date(), days, prefs = DEFAULT_PRAYER_PREFS) {
  const p = { ...DEFAULT_PRAYER_PREFS, ...prefs };
  const before = BEFORE_CHOICES.includes(p.before) ? p.before : 0;
  const count = days ?? (before ? PRAYER_DAYS_WITH_BEFORE : PRAYER_DAYS);
  const out = [];
  for (let d = 0; d < count; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);
    const day = dayKey(date);
    const friday = date.getDay() === FRIDAY;
    for (const t of computePrayerTimes(place, settings, date)) {
      if (t.nonFard) continue;
      // On Friday, Dhuhr is Jumu'a.
      const names = friday && t.key === 'dhuhr' ? { en: "Jumu'ah", ar: 'الجمعة' } : { en: t.en, ar: t.ar };
      if (friday && t.key === 'dhuhr' && p.jumuah) {
        out.push({ id: `prayer-jumuah-${day}`, kind: 'jumuah', key: t.key, ...names, at: minutesBefore(t.at, JUMUAH_BEFORE_MIN) });
      }
      if (p.prayers[t.key] === false) continue;
      out.push({ id: `prayer-${t.key}-${day}`, kind: 'adhan', key: t.key, ...names, at: t.at });
      if (before) {
        out.push({ id: `prayer-before-${t.key}-${day}`, kind: 'before', key: t.key, ...names, at: minutesBefore(t.at, before), minutes: before });
      }
    }
    if (friday && p.kahf) {
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), ...KAHF_AT);
      out.push({ id: `prayer-kahf-${day}`, kind: 'kahf', key: 'kahf', en: 'Al-Kahf', ar: 'الكهف', at });
    }
  }
  return out.filter((x) => x.at > now).sort((a, b) => a.at - b.at);
}
