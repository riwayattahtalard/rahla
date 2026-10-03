// What belongs to the signed-in account on the phone, removed at sign-out so
// the next person using the phone (or account) doesn't see it.
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { offlineStore } from './offlineStore';
import { cacheKey } from './offline';

// Reminders about the account's own data. Prayer and azkar reminders are
// settings of the phone and stay.
const PERSONAL_NOTIFICATIONS = ['streak-guard', 'smart-streak', 'smart-circle', 'learn-review', 'khatm-daily', 'kids-weekly'];
// Cached API answers that are personal (offline.js caches only content otherwise).
const PERSONAL_CACHE = ['/learn/path'];
const PERSONAL_KEYS = ['seen_badges'];

export async function clearAccountData() {
  await Promise.all([
    ...PERSONAL_NOTIFICATIONS.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})),
    ...PERSONAL_CACHE.map((path) => offlineStore.remove(cacheKey(path)).catch(() => {})),
    ...PERSONAL_KEYS.map((key) => SecureStore.deleteItemAsync(key).catch(() => {})),
  ]);
}
