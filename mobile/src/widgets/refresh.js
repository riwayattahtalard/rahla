// Fresh data for the widgets, fetched by the app or by the widget task itself
// (in the background, without the app open): the verse of the day and the
// streak. Never throws: on failure the widget keeps its last copy.
import { verseRefForDay, verseKey, dayKey } from './model.js';

// The streak and today's XP change as the user practises (maybe on another
// device): re-read them when the copy is older than this.
export const PROGRESS_MAX_AGE_MS = 30 * 60 * 1000;

/** The verse of the day as the verse widget shows it, or null. */
export async function fetchVerseOfDay(api, lang) {
  try {
    const { surah, ayah } = verseRefForDay();
    const [ayahs, surahs] = await Promise.all([api.getAyahs(surah, lang), api.getSurahs()]);
    const v = (ayahs || []).find((a) => a.number_in_surah === ayah);
    if (!v) return null;
    const name = (surahs || []).find((x) => x.number === surah)?.name_en || '';
    return {
      text: v.text_ar, translation: lang === 'ar' ? '' : v.translation || v.text_en || '',
      ref: `${name ? `${name} ` : ''}${surah}:${ayah}`, day: dayKey(),
    };
  } catch (_e) {
    return null;
  }
}

/** What needs re-reading in the saved widget data, now. */
export function staleParts(data, now = new Date()) {
  const lang = data.lang || 'en';
  // The saved rotation holds today's verse: nothing to fetch.
  const saved = data.verses?.lang === lang && !!data.verses.byKey?.[verseKey(verseRefForDay(now))];
  return {
    verse: !saved && (!data.verse || data.verse.day !== dayKey(now) || (!!data.verseLang && data.verseLang !== lang)),
    // No progress = signed out (or never loaded): nothing to refresh.
    progress: !!data.progress && (!data.progressAt || now - data.progressAt > PROGRESS_MAX_AGE_MS
      || dayKey(new Date(data.progressAt)) !== dayKey(now)),
  };
}
