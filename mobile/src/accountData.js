// What belongs to the signed-in account on the phone, removed at sign-out so
// the next person using the phone (or account) doesn't see it.
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { offlineStore } from './offlineStore';
import { personalPrefix } from './offline';

// Reminders about the account's own data. Prayer and azkar reminders are
// settings of the phone and stay.
const PERSONAL_NOTIFICATIONS = ['streak-guard', 'smart-streak', 'smart-circle', 'learn-review', 'khatm-daily', 'kids-weekly'];
const PERSONAL_KEYS = ['seen_badges'];

/** owner: the account signing out (its offline copies go: offline.js personalKey). */
export async function clearAccountData(owner) {
  await Promise.all([
    ...PERSONAL_NOTIFICATIONS.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})),
    offlineStore.removePrefix(personalPrefix(owner)).catch(() => {}),
    ...PERSONAL_KEYS.map((key) => SecureStore.deleteItemAsync(key).catch(() => {})),
  ]);
}
