// App side of the widgets: save fresh data and ask Android to redraw.
// A no-op on iOS (widgets are Android-only for now) and never throws.
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { writeWidgetData } from './store';
import { verseRefForDay, dayKey } from './model';
import { WIDGETS, renderWidgetByName } from './taskHandler';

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
    await writeWidgetData({ progress, lang });
    await redraw([WIDGETS.streak]);
  } catch (_e) { /* widgets are a bonus: never disturb the app */ }
}

/** After prayer settings or the place change, or when Home opens. */
export async function updatePrayerWidget(lang) {
  if (!isAndroid) return;
  try {
    await writeWidgetData({ lang });
    await redraw([WIDGETS.prayer]);
  } catch (_e) { /* ignore */ }
}

/**
 * Verse of the day: fetched through the API (so it is also cached offline),
 * saved once per day and language.
 */
export async function updateVerseWidget(api, lang) {
  if (!isAndroid) return;
  try {
    const { surah, ayah } = verseRefForDay();
    const [ayahs, surahs] = await Promise.all([api.getAyahs(surah, lang), api.getSurahs()]);
    const v = ayahs.find((a) => a.number_in_surah === ayah);
    if (!v) return;
    const name = surahs.find((x) => x.number === surah)?.name_en || '';
    await writeWidgetData({
      lang,
      verse: {
        text: v.text_ar, translation: lang === 'ar' ? '' : v.translation || v.text_en || '',
        ref: `${name ? `${name} ` : ''}${surah}:${ayah}`, day: dayKey(),
      },
    });
    await redraw([WIDGETS.verse]);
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
      return undefined;
    }
    const refresh = async () => {
      const progress = await api.getProgress();
      await updateStreakWidget(progress, lang);
      await updatePrayerWidget(lang);
      await updateVerseWidget(api, lang);
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [api, lang, isAuthed]);
}
