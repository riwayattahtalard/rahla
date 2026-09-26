// Right-to-left layout for the Arabic interface (opt-in, applied after a restart
// because React Native reads the direction at startup).
import { I18nManager } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'rtlLayout';

// Keep explicit left/right styles literal (Arabic text stays right-aligned);
// only row layouts mirror.
I18nManager.swapLeftAndRightInRTL(false);

export async function getRTLPreference() {
  return (await SecureStore.getItemAsync(KEY).catch(() => null)) === 'on';
}

/**
 * Stores the preference and applies it for the next launch.
 * Returns true when the app must be restarted to see the change.
 */
export async function setRTLLayout(enabled, lang) {
  await SecureStore.setItemAsync(KEY, enabled ? 'on' : 'off');
  return applyRTL(enabled && lang === 'ar');
}

/** Makes the layout direction match `rtl`; true if a restart is needed. */
export function applyRTL(rtl) {
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return true;
}
