// The team's announcements, our own push: the app asks our API for new ones
// (in the background every 15 minutes or more — Android decides — and when
// it comes to the foreground) and shows each as a local notification. No
// Firebase, no device token: the server never learns who fetched what.
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { pickNew } from './pickNew';

const SEEN_KEY = 'announcementsSeen'; // the highest id already shown
const LATEST_KEY = 'announcementLatest'; // the last one, for the banner on Home

export async function getLatestAnnouncement() {
  try {
    return JSON.parse((await SecureStore.getItemAsync(LATEST_KEY)) || 'null');
  } catch (_e) {
    return null;
  }
}

export const dismissLatestAnnouncement = async (a) =>
  SecureStore.setItemAsync(LATEST_KEY, JSON.stringify({ ...a, dismissed: true })).catch(() => {});

/** Fetches and shows the new announcements; returns how many were shown. */
export async function checkAnnouncements(api, { country, lang }) {
  const raw = await SecureStore.getItemAsync(SEEN_KEY).catch(() => null);
  const seen = raw === null ? null : Number(raw) || 0;
  const list = await api.getAnnouncements(country, lang, seen || 0);
  const { show, lastId } = pickNew(list, seen);
  if (lastId === null) return 0;
  await SecureStore.setItemAsync(SEEN_KEY, String(lastId)).catch(() => {});
  if (!show.length) return 0;
  const latest = show[show.length - 1];
  await SecureStore.setItemAsync(LATEST_KEY, JSON.stringify({
    id: latest.id, title: latest.title, body: latest.body || '', ends_at: latest.ends_at || null,
  })).catch(() => {});
  if (!(await Notifications.getPermissionsAsync()).granted) return 0;
  for (const a of show) {
    await Notifications.scheduleNotificationAsync({
      identifier: `announcement-${a.id}`,
      content: { title: a.title, body: a.body || '', data: { type: 'announcement', id: a.id } },
      trigger: null,
    }).catch(() => {});
  }
  return show.length;
}
