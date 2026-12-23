import { Platform } from 'react-native';
import Constants from 'expo-constants';

// How this device appears in the list of signed-in devices ("Pixel 7 ·
// Android"). The phone's own name when the system gives it.
const SYSTEM = { android: 'Android', ios: 'iOS', web: 'Web' };

export function deviceName() {
  const system = SYSTEM[Platform.OS] || Platform.OS;
  const name = Platform.OS === 'web' ? null : Constants.deviceName;
  return name ? `${name} · ${system}` : system;
}
