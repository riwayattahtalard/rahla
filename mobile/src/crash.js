// Self-hosted crash reporting: errors go to our own API (/telemetry/crash),
// grouped server-side and listed in the admin panel. No third-party service.
import { Platform } from 'react-native';
import { appVersion as installedVersion } from './utils/appVersion';
import * as SecureStore from 'expo-secure-store';
import { BASE_URL } from './config';

const PENDING_KEY = 'pendingCrash';
const appVersion = installedVersion();

async function send(report) {
  const token = await SecureStore.getItemAsync('userToken').catch(() => null);
  const res = await fetch(`${BASE_URL}/telemetry/crash`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(BASE_URL.includes('ngrok') ? { 'ngrok-skip-browser-warning': 'true' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(report),
  });
  if (!res.ok && res.status !== 429) throw new Error(`crash report HTTP ${res.status}`);
}

function toReport(error, isFatal, context) {
  const err = error instanceof Error ? error : new Error(String(error));
  return {
    message: `${err.name || 'Error'}: ${err.message}`.slice(0, 1000),
    stack: (err.stack || '').slice(0, 8000),
    platform: Platform.OS,
    app_version: appVersion,
    is_fatal: !!isFatal,
    context: { os_version: String(Platform.Version), ...context },
  };
}

/** Reports an error; if it can't be sent (offline, app dying), it's kept for next launch. */
export async function reportError(error, { isFatal = false, context = {} } = {}) {
  if (__DEV__) return; // the red box already shows it
  const report = toReport(error, isFatal, context);
  try {
    await SecureStore.setItemAsync(PENDING_KEY, JSON.stringify(report));
    await send(report);
    await SecureStore.deleteItemAsync(PENDING_KEY);
  } catch (e) {
    // stays pending, sent on next launch
  }
}

/** Call once at startup: sends a crash left over from the previous run and installs handlers. */
export function initCrashReporting() {
  SecureStore.getItemAsync(PENDING_KEY)
    .then(raw => raw && send(JSON.parse(raw)).then(() => SecureStore.deleteItemAsync(PENDING_KEY)))
    .catch(() => {});

  const defaultHandler = global.ErrorUtils?.getGlobalHandler?.();
  global.ErrorUtils?.setGlobalHandler?.((error, isFatal) => {
    // Give the report a moment to be saved before the app is torn down.
    reportError(error, { isFatal }).finally(() => {});
    setTimeout(() => defaultHandler?.(error, isFatal), isFatal ? 400 : 0);
  });

  // Unhandled promise rejections (Hermes).
  global.HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (id, rejection) => reportError(rejection, { context: { kind: 'unhandled_promise' } }),
  });
}
