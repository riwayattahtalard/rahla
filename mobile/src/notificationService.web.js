// Web twin of notificationService.js: a browser can't schedule notifications
// for later (prayer times, adhan, azkar…), so reminders stay in the phone app.
// Same exports; permission is never granted, so callers schedule nothing.
import * as SecureStore from 'expo-secure-store';
import { DEFAULT_PRAYER_PREFS } from './prayer/schedule';

export const remindersAvailable = false;

const PREFS_KEY = 'reminderPrefs';
const DEFAULT_PREFS = { morning: true, evening: true, adhan: true, sound: 'adhan', ...DEFAULT_PRAYER_PREFS };

export async function getReminderPrefs() {
  try {
    const raw = await SecureStore.getItemAsync(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch (e) {
    return DEFAULT_PREFS;
  }
}

export async function saveReminderPrefs(prefs) {
  await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify({ ...DEFAULT_PREFS, ...prefs }));
}

const none = async () => {};

export const NotificationService = {
  requestPermissions: async () => false,
  cancelPrayerNotifications: none,
  schedulePrayerNotifications: none,
  refreshPrayerReminders: none,
  cancelAll: none,
  scheduleCircleReminder: none,
  scheduleStreakGuard: none,
  scheduleKidsWeekly: none,
  scheduleKhatmReminder: none,
  scheduleHabitReminders: none,
  scheduleReviewReminder: none,
  notifyBadgeEarned: none,
};
