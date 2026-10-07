// Store review prompt: rules.js decides, expo-store-review shows the OS sheet.
import * as SecureStore from 'expo-secure-store';
import * as StoreReview from 'expo-store-review';
import { emptyState, recordDay, recordAsked, shouldAsk } from './rules';

const KEY = 'reviewPrompt';

async function load() {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? { ...emptyState(), ...JSON.parse(raw) } : emptyState();
  } catch (_e) {
    return emptyState();
  }
}
const save = (state) => SecureStore.setItemAsync(KEY, JSON.stringify(state)).catch(() => {});

/** Called when the app opens: counts the days the app is used. */
export async function noteAppOpened() {
  const state = await load();
  const next = recordDay(state);
  if (next !== state) await save(next);
}

/** Called after a good moment; asks for a review when the rules allow it. */
export async function maybeAskForReview() {
  try {
    const state = await load();
    if (!shouldAsk(state)) return;
    if (!(await StoreReview.isAvailableAsync()) || !(await StoreReview.hasAction())) return;
    await save(recordAsked(state));
    // A short pause: the success animation first.
    setTimeout(() => { StoreReview.requestReview().catch(() => {}); }, 1500);
  } catch (_e) { /* never in the way */ }
}
