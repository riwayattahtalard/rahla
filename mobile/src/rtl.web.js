// Web twin of rtl.js. In the browser the direction is the `dir` attribute of
// <html>: rows mirror, explicit left/right styles stay literal (as on the
// phone), and it applies at once, with no restart.
import * as SecureStore from 'expo-secure-store';

const KEY = 'rtlLayout';

export async function getRTLPreference() {
  return (await SecureStore.getItemAsync(KEY).catch(() => null)) === 'on';
}

/** Stores the preference and applies it. Never needs a restart on the web. */
export async function setRTLLayout(enabled, lang) {
  await SecureStore.setItemAsync(KEY, enabled ? 'on' : 'off');
  return applyRTL(enabled && lang === 'ar');
}

/** Makes the layout direction match `rtl`; false: no restart needed. */
export function applyRTL(rtl) {
  document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  return false;
}

// At startup, the direction chosen on a previous visit.
Promise.all([SecureStore.getItemAsync('userLang'), getRTLPreference()])
  .then(([lang, pref]) => applyRTL(lang === 'ar' && pref))
  .catch(() => {});
