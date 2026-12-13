// App side of the widgets: save fresh data and ask Android to redraw.
// A no-op on iOS (widgets are Android-only for now) and never throws.
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { readWidgetData, writeWidgetData } from './store';
import { DAILY_VERSES, dayKey, verseRefForDay, verseKey, missingSurahs } from './model';
import { WIDGETS, renderWidgetByName, planWidgetRefresh } from './taskHandler';

const isAndroid = Platform.OS === 'android';

async function redraw(names) {
  const { requestWidgetUpdate } = require('react-native-android-widget');
  await Promise.all(names.map((widgetName) =>
    requestWidgetUpdate({ widgetName, renderWidget: () => renderWidgetByName(widgetName) }).catch(() => {})));
}

/** After progress is loaded (Home, Path, end of a session). */
export async function updateStreakWidget(progress, lang) {
  if (!isAndroid || !progress) return;
  try {
    await writeWidgetData({ progress, progressAt: Date.now(), lang });
    await redraw([WIDGETS.streak]);
  } catch (_e) { /* widgets are a bonus: never disturb the app */ }
}

/** After prayer settings or the place change, or when Home opens. */
export async function updatePrayerWidget(lang) {
  if (!isAndroid) return;
  try {
    await writeWidgetData({ lang });
    await redraw([WIDGETS.prayer]);
    await planWidgetRefresh();
  } catch (_e) { /* ignore */ }
}

const toVerse = (v, surahs, surah, lang) => {
  const name = surahs.find((x) => x.number === surah)?.name_en || '';
  return {
    text: v.text_ar, translation: lang === 'ar' ? '' : v.translation || v.text_en || '',
    ref: `${name ? `${name} ` : ''}${surah}:${v.number_in_surah}`,
  };
};

// One fill at a time per language: Home and the foreground refresh both ask.
// A change of language (the saved one loads just after start-up) takes over,
// and the fill in the old language stops without writing.
let filling = null;

/**
 * Verse of the day: today's verse first, then (once per language) every other
 * verse of the rotation, so the widget changes each day without the app.
 * The text always comes from our API.
 */
export async function updateVerseWidget(api, lang) {
  if (!isAndroid || filling === lang) return;
  filling = lang;
  try {
    const today = verseRefForDay();
    const { verses } = await readWidgetData();
    const byKey = verses?.lang === lang ? { ...verses.byKey } : {};
    const surahs = await api.getSurahs();
    if (filling !== lang) return;
    const others = missingSurahs(verses, lang).filter((s) => s !== today.surah);
    for (const surah of [today.surah, ...others]) {
      const ayahs = await api.getAyahs(surah, lang);
      if (filling !== lang) return;
      if (!ayahs.length) break; // offline: the rest next time
      for (const [s, a] of DAILY_VERSES) {
        const v = s === surah && ayahs.find((x) => x.number_in_surah === a);
        if (v) byKey[verseKey({ surah: s, ayah: a })] = toVerse(v, surahs, surah, lang);
      }
      if (surah === today.surah) {
        await writeWidgetData({ lang, verse: { ...byKey[verseKey(today)], day: dayKey() }, verseLang: lang, verses: { lang, byKey: { ...byKey } } });
        await redraw([WIDGETS.verse]);
      }
    }
    if (others.length) await writeWidgetData({ verses: { lang, byKey } });
  } catch (_e) { /* ignore */ } finally {
    if (filling === lang) filling = null;
  }
}

/** Redraws every widget (each one re-fetches what is out of date): the background task's safety net. */
export async function redrawAllWidgets() {
  if (!isAndroid) return;
  try {
    await redraw(Object.values(WIDGETS));
  } catch (_e) { /* ignore */ }
}

/**
 * Keeps the widgets current: refreshes them whenever the app comes back to the
 * foreground, and clears personal data from them when the user signs out.
 */
export function useWidgetSync(api, lang, isAuthed) {
  useEffect(() => {
    if (!isAndroid) return undefined;
    if (!isAuthed) {
      writeWidgetData({ progress: null }).then(() => redraw([WIDGETS.streak])).catch(() => {});
    }
    const refresh = async () => {
      if (isAuthed) await updateStreakWidget(await api.getProgress(), lang);
      await updatePrayerWidget(lang);
      await updateVerseWidget(api, lang);
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [api, lang, isAuthed]);
}
