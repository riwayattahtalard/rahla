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

/** Calendar days from one 'YYYY-MM-DD' to another. */
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

/**
 * The saved progress as it stands today: on a later day, today's XP starts at
 * zero, and the streak survives only if freezes cover the missed days (same
 * rule as EffectiveStreak in backend/internal/domain/progress.go).
 */
export function progressForDay(progress, now = new Date()) {
  const today = dayKey(now);
  if (!progress?.today || daysBetween(progress.today, today) <= 0) return progress;
  const streak = progress.streak || {};
  const week = streak.week || [];
  let lastGoalDay;
  if ((progress.today_xp || 0) >= (progress.daily_goal || 20)) lastGoalDay = progress.today;
  else lastGoalDay = week.filter((d) => d.met && d.day <= progress.today).map((d) => d.day).sort().pop();
  // Not this week: the answer doesn't say when, so count from the eve of the week.
  const missed = lastGoalDay
    ? daysBetween(lastGoalDay, today) - 1
    : daysBetween(week[0]?.day || progress.today, today);
  const alive = missed <= (streak.freezes || 0);
  return { ...progress, today, today_xp: 0, streak: { ...streak, current: alive ? streak.current || 0 : 0 } };
}

/** Streak widget: current streak and today's goal. null progress → a sign-in hint. */
export function streakModel(saved, lang = 'en', now = new Date()) {
  if (!saved) return { empty: true, title: tr(lang, 'widget_open_app') };
  const progress = progressForDay(saved, now);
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

/**
 * When the widgets' content changes over the next days: at each prayer (the
 * next one takes its place) and at midnight (new verse, new daily goal).
 */
export function refreshTimes(place, settings, now = new Date(), days = 10) {
  const out = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);
    out.push(...computePrayerTimes(place, settings, date).filter((p) => !p.nonFard).map((p) => p.at));
    out.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() + d + 1));
  }
  // A second later, so the moment has passed when the widget is computed.
  return out.map((at) => new Date(at.getTime() + 1000)).filter((at) => at > now).sort((a, b) => a - b);
}

/**
 * Prayer widget: the next prayer and today's five prayers. No countdown: a
 * widget is a still picture, "in 44 min" was wrong a minute later.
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
    time: next.t,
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

export const verseKey = ({ surah, ayah }) => `${surah}:${ayah}`;

/**
 * The verse to show today. `data.verses` holds every verse of the rotation in
 * the app's language, so the day's verse is there without the app or the
 * network; `data.verse` (the last one fetched) covers the time it's filling.
 */
export function verseForDay(data, now = new Date()) {
  return data.verses?.byKey?.[verseKey(verseRefForDay(now))] || data.verse;
}

/** The surahs still to fetch to complete the rotation in a language. */
export function missingSurahs(verses, lang) {
  const have = verses?.lang === lang ? verses.byKey || {} : {};
  return [...new Set(DAILY_VERSES.filter(([s, a]) => !have[`${s}:${a}`]).map(([s]) => s))];
}

/** Verse widget: the saved verse of the day (or a hint while none is saved). */
export function verseModel(verse, lang = 'en') {
  if (!verse?.text) return { empty: true, title: tr(lang, 'widget_verse_title'), hint: tr(lang, 'widget_open_app') };
  return {
    empty: false,
    title: tr(lang, 'widget_verse_title'),
    text: verse.text,
    ref: verse.ref,
    translation: verse.translation || '',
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
