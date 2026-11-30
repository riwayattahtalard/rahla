// What the home-screen widgets show, as plain data (no React, no native code):
// unit-tested, and shared by the app (to save data) and the widget task handler.
import { translations } from '../locales.js';
import { computePrayerTimes, nextPrayer } from '../prayer/times.js';
import { hijriOn } from '../prayer/season.js';

const tr = (lang, key, vars = {}) => {
  const text = translations[lang]?.[key] ?? translations.en[key] ?? key;
  return Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, String(v)), text);
};

// Short, well-known verses for "verse of the day" (surah, ayah). The text and
// translation come from our own API, so the widget always shows the mushaf text.
export const DAILY_VERSES = [
  [94, 5], [94, 6], [13, 28], [2, 152], [2, 153], [2, 186], [3, 139], [8, 46],
  [20, 114], [29, 69], [49, 10], [55, 13], [65, 3], [93, 3], [93, 5], [99, 7],
  [112, 1], [39, 53], [40, 60], [50, 16], [57, 4], [3, 8], [2, 201], [14, 7],
  [16, 128], [25, 74], [21, 87], [28, 24], [33, 41], [11, 88], [12, 87], [18, 10],
  [20, 25], [42, 19], [51, 56], [64, 16], [87, 1], [1, 5], [6, 162], [2, 255],
];

/** The verse of a calendar day: the same all day, a different one each day. */
export function verseRefForDay(date = new Date()) {
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const [surah, ayah] = DAILY_VERSES[dayNumber % DAILY_VERSES.length];
  return { surah, ayah };
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Streak widget: current streak and today's goal. null progress → a sign-in hint. */
export function streakModel(progress, lang = 'en') {
  if (!progress) return { empty: true, title: tr(lang, 'widget_open_app') };
  const goal = progress.daily_goal || 20;
  const xp = progress.today_xp || 0;
  const met = xp >= goal;
  return {
    empty: false,
    streak: progress.streak?.current || 0,
    daysLabel: tr(lang, 'streak_days'),
    progress: Math.min(1, xp / goal),
    met,
    goalLabel: met ? tr(lang, 'widget_goal_done') : tr(lang, 'widget_goal_left', { xp: goal - xp }),
  };
}

/** "in 1 h 20" style countdown. */
export function inText(ms, lang = 'en') {
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 60) return tr(lang, 'widget_in_m', { m: minutes });
  return tr(lang, 'widget_in_h_m', { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, '0') });
}

/**
 * Prayer widget: the next prayer, the countdown and today's five prayers. In
 * Ramadan (the country's calendar) the big line is the iftar while fasting,
 * else the end of the suhoor.
 */
export function prayerModel(place, settings, lang = 'en', now = new Date()) {
  const next = nextPrayer(place, settings, now);
  const today = computePrayerTimes(place, settings, now).filter((p) => !p.nonFard);
  const h = hijriOn(now, settings);
  const fajr = today.find((p) => p.key === 'fajr');
  const maghrib = today.find((p) => p.key === 'maghrib');
  let head = { title: tr(lang, 'widget_next_prayer'), name: lang === 'ar' ? next.ar : next.en, time: next.t, at: next.at };
  if (h.month === 9 && fajr && maghrib && now < maghrib.at) {
    const fasting = now >= fajr.at;
    const p = fasting ? maghrib : fajr;
    head = { title: tr(lang, 'ramadan_day', { n: h.day }), name: tr(lang, fasting ? 'iftar' : 'widget_suhoor_ends'), time: p.t, at: p.at };
  } else if (h.month === 9 || (h.month === 8 && h.day >= 29)) {
    // After iftar: tomorrow's suhoor ends at the next Fajr (if tomorrow is a fasting day).
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
    if (hijriOn(tomorrow, settings).month === 9 && next.key === 'fajr') {
      head = { title: tr(lang, 'widget_next_prayer'), name: tr(lang, 'widget_suhoor_ends'), time: next.t, at: next.at };
    }
  }
  return {
    title: head.title,
    name: head.name,
    nameAr: next.ar,
    time: head.time,
    in: inText(head.at - now, lang),
    city: place.city || '',
    // After Isha the next prayer is tomorrow's Fajr: its row shows tomorrow's
    // time, highlighted, instead of every row greyed out.
    day: today.map((p) => {
      const tomorrowFajr = p.key === 'fajr' && next.key === 'fajr' && next.at > p.at && p.at <= now;
      return {
        key: p.key, name: lang === 'ar' ? p.ar : p.en,
        time: tomorrowFajr ? next.t : p.t,
        passed: tomorrowFajr ? false : p.at <= now,
        next: tomorrowFajr || (p.key === next.key && p.at > now),
      };
    }),
  };
}

/** Verse widget: the saved verse of the day (or a hint while none is saved). */
export function verseModel(verse, lang = 'en', now = new Date()) {
  if (!verse?.text) return { empty: true, title: tr(lang, 'widget_verse_title'), hint: tr(lang, 'widget_open_app') };
  return {
    empty: false,
    title: tr(lang, 'widget_verse_title'),
    text: verse.text,
    ref: verse.ref,
    translation: verse.translation || '',
    stale: verse.day !== dayKey(now),
  };
}

// Between two prayers the countdown is redrawn every few minutes (only while
// the screen is on: the alarm never wakes the phone).
const TICK_FAR_MS = 15 * 60000;
const TICK_NEAR_MS = 5 * 60000;

/**
 * When the widgets must be redrawn next, and which: the next prayer time
 * (prayer widget), midnight (all: new day, new verse, streak goal reset), or
 * a countdown tick (prayer widget), whichever comes first.
 * Returns { at: Date, only: 'QuranPrayer' | null }.
 */
export function nextWidgetRefresh(place, settings, now = new Date()) {
  const next = nextPrayer(place, settings, now);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
  const left = next.at - now;
  const tick = new Date(now.getTime() + (left <= 60 * 60000 ? TICK_NEAR_MS : TICK_FAR_MS));
  // A few seconds after the prayer time, so it is drawn as passed.
  const boundary = new Date(next.at.getTime() + 5000);
  if (midnight <= boundary && midnight <= tick) return { at: midnight, only: null };
  return { at: boundary < tick ? boundary : tick, only: 'QuranPrayer' };
}
