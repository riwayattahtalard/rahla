// When the outbox is sent: as soon as the server answers again, when the app
// comes back to the foreground, and every minute while something waits (or
// while the server is unreachable, to notice its return). Started once (App.js).
import { AppState } from 'react-native';
import { flushOutbox, pendingCount, checkServer } from '../api';
import { isOffline, onOfflineChange } from './status';

let started = false;

export function startSync() {
  if (started) return;
  started = true;
  const flush = () => flushOutbox().catch(() => {});
  onOfflineChange((offline) => { if (!offline) flush(); });
  AppState.addEventListener('change', (state) => { if (state === 'active') flush(); });
  setInterval(async () => {
    if (isOffline()) await checkServer();
    if (!isOffline() && (await pendingCount()) > 0) flush();
  }, 60000);
  flush();
}
