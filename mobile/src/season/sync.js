// Keeps the season data fresh: the country's calendar (a new month start
// shifts the Hijri dates, so the reminders and the prayer widget are rebuilt)
// and the announcements. Run when the app comes to the foreground and by the
// background task (backgroundTask.js). Never throws.
import * as SecureStore from 'expo-secure-store';
import { getPlace } from '../prayer/settings';
import { countryCodeOf } from '../prayer/methods';
import { getSeasonCalendar, refreshSeasonCalendar, calendarChanged } from '../prayer/seasonStore';
import { NotificationService } from '../notificationService';
import { updatePrayerWidget, redrawAllWidgets } from '../widgets';
import { checkAnnouncements } from './announcements';

// The background runs move the prayer reminders forward at most this often.
const RESCHEDULE_EVERY_MS = 6 * 60 * 60 * 1000;
const RESCHEDULED_KEY = 'remindersMovedAt';

export async function syncSeason(api, lang = 'en', { reschedule = false } = {}) {
  try {
    const place = await getPlace();
    const before = await getSeasonCalendar();
    const after = await refreshSeasonCalendar(api, place);
    // In the background, the prayer reminders also move forward (they cover
    // only the next days): without it they stop if the app isn't opened.
    const last = Number(await SecureStore.getItemAsync(RESCHEDULED_KEY).catch(() => 0)) || 0;
    const due = reschedule && Date.now() - last > RESCHEDULE_EVERY_MS;
    if (due || calendarChanged(before, after)) {
      await NotificationService.refreshPrayerReminders(lang);
      await updatePrayerWidget(lang);
      await SecureStore.setItemAsync(RESCHEDULED_KEY, String(Date.now())).catch(() => {});
    }
    await checkAnnouncements(api, { country: countryCodeOf(place) || '', lang });
    // In the background: a safety net for the widgets, in case Android delayed
    // their own refresh alarm (each widget re-fetches what is out of date).
    if (reschedule) await redrawAllWidgets();
  } catch (_e) { /* offline or no permission: next time */ }
}
