// The background task: every 15 minutes at best (Android's WorkManager, iOS
// when the system allows), refreshes the season data, shows new
// announcements and moves the prayer reminders forward. Defined at load
// time (index.js imports this file) so the OS can run it without the UI.
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as SecureStore from 'expo-secure-store';
import { api } from './api';
import { syncSeason } from './season/sync';

export const SEASON_TASK = 'rahla-season-sync';

TaskManager.defineTask(SEASON_TASK, async () => {
  try {
    const lang = (await SecureStore.getItemAsync('userLang').catch(() => null)) || 'en';
    await syncSeason(api, lang, { reschedule: true });
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (_e) {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Registers the task once (idempotent); a no-op where background tasks are unavailable. */
export async function registerSeasonTask() {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (await TaskManager.isTaskRegisteredAsync(SEASON_TASK)) return;
    await BackgroundTask.registerTaskAsync(SEASON_TASK, { minimumInterval: 15 });
  } catch (_e) { /* never block the app */ }
}
