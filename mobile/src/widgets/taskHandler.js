// Runs in the background when Android asks a widget to draw (added, periodic
// update, our own refresh alarm, resize). It reads what the app saved,
// re-fetches what is out of date (verse of a past day, an old streak) and
// recomputes prayer times on the spot, so the widgets stay right without
// opening the app. Each draw sets the alarm for the next one.
import React from 'react';
import { getPlace, getPrayerSettings } from '../prayer/settings';
import { readWidgetData } from './store';
import { streakModel, prayerModel, verseModel, verseForDay, refreshTimes } from './model';
import { StreakWidget, PrayerWidget, VerseWidget } from './views';
import { scheduleWidgetRefresh } from '../../modules/background-work';

export const WIDGETS = { streak: 'QuranStreak', prayer: 'QuranPrayer', verse: 'QuranVerse' };

/** Re-fetches the part of the saved data this widget shows, if it is out of date. */
async function freshData(name) {
  const data = await readWidgetData();
  const lang = data.lang || 'en';
  const stale = staleParts(data);
  if (name === WIDGETS.verse && stale.verse) {
    const verse = await fetchVerseOfDay(api, lang);
    if (verse) {
      await writeWidgetData({ verse, verseLang: lang });
      return { ...data, verse, verseLang: lang };
    }
  }
  if (name === WIDGETS.streak && stale.progress) {
    const progress = await api.getProgress().catch(() => null);
    // Still signed in (the app may have cleared it meanwhile), and an answer.
    if (progress?.streak && (await readWidgetData()).progress) {
      await writeWidgetData({ progress, progressAt: Date.now() });
      return { ...data, progress, progressAt: Date.now() };
    }
  }
  return data;
}

/** The widget element for a widget name, built from the saved data. */
export async function renderWidgetByName(name) {
  const data = await freshData(name);
  const lang = data.lang || 'en';
  const place = await getPlace();
  const settings = await getPrayerSettings(place);
  // The next redraw: the next prayer, midnight, or a countdown tick.
  try {
    const next = nextWidgetRefresh(place, settings);
    scheduleWidgetRefresh(next.at, next.only);
  } catch (_e) { /* a build without the module: Android's own updates only */ }
  switch (name) {
    case WIDGETS.streak:
      return <StreakWidget model={streakModel(data.progress, lang)} />;
    case WIDGETS.prayer:
      return <PrayerWidget model={prayerModel(place, settings, lang)} />;
    case WIDGETS.verse:
      return <VerseWidget model={verseModel(verseForDay(data), lang)} />;
    default:
      return null;
  }
}

/** Sets the next redraws; each background redraw renews them, so they never run out. */
export async function planWidgetRefresh() {
  try {
    const [place, settings] = await Promise.all([getPlace(), getPrayerSettings()]);
    scheduleWidgetRefresh(refreshTimes(place, settings));
  } catch (_e) { /* Android's own periodic update remains */ }
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return; // clicks open the app natively
  const element = await renderWidgetByName(widgetInfo.widgetName);
  if (element) renderWidget(element);
  await planWidgetRefresh();
}
