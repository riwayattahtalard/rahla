// Runs in the background when Android asks a widget to draw (added, periodic
// update, resize). It reads what the app saved and recomputes prayer times on
// the spot, so the prayer widget is right even if the app wasn't opened.
import React from 'react';
import { getPlace, getPrayerSettings } from '../prayer/settings';
import { readWidgetData } from './store';
import { streakModel, prayerModel, verseModel } from './model';
import { StreakWidget, PrayerWidget, VerseWidget } from './views';

export const WIDGETS = { streak: 'QuranStreak', prayer: 'QuranPrayer', verse: 'QuranVerse' };

/** The widget element for a widget name, built from the saved data. */
export async function renderWidgetByName(name) {
  const data = await readWidgetData();
  const lang = data.lang || 'en';
  switch (name) {
    case WIDGETS.streak:
      return <StreakWidget model={streakModel(data.progress, lang)} />;
    case WIDGETS.prayer: {
      const [place, settings] = await Promise.all([getPlace(), getPrayerSettings()]);
      return <PrayerWidget model={prayerModel(place, settings, lang)} />;
    }
    case WIDGETS.verse:
      return <VerseWidget model={verseModel(data.verse, lang)} />;
    default:
      return null;
  }
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return; // clicks open the app natively
  const element = await renderWidgetByName(widgetInfo.widgetName);
  if (element) renderWidget(element);
}
