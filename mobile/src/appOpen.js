// One "app_open" event a day for signed-in users: what the admin panel's
// retention (day 1 / 7 / 30) counts as "came back". Days are UTC, like the server's.
import * as SecureStore from 'expo-secure-store';
import { api } from './api';

const KEY = 'lastAppOpenDay';
let lastDay = null;

export async function logAppOpenOnce() {
  const today = new Date().toISOString().slice(0, 10);
  if (lastDay === today) return;
  lastDay = today;
  const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
  if (saved === today) return;
  SecureStore.setItemAsync(KEY, today).catch(() => {});
  api.logEvent('app_open', 'app', 'rahla');
}
