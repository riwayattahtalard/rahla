// expo-secure-store for the web build (aliased in metro.config.js). Browsers
// have no keychain: values live in localStorage, under a prefix of their own.
const PREFIX = 'rahla.';

const storage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // blocked site data
  }
};

export const AFTER_FIRST_UNLOCK = 0;
export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1;
export const ALWAYS = 2;
export const WHEN_PASSCODE_SET_THIS_DEVICE_ONLY = 3;
export const ALWAYS_THIS_DEVICE_ONLY = 4;
export const WHEN_UNLOCKED = 5;
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 6;

export async function isAvailableAsync() {
  return !!storage();
}

export async function getItemAsync(key) {
  return storage()?.getItem(PREFIX + key) ?? null;
}

export async function setItemAsync(key, value) {
  if (typeof value !== 'string') throw new Error('SecureStore values must be strings');
  storage()?.setItem(PREFIX + key, value);
}

export async function deleteItemAsync(key) {
  storage()?.removeItem(PREFIX + key);
}

export const getItem = (key) => storage()?.getItem(PREFIX + key) ?? null;
export const setItem = (key, value) => storage()?.setItem(PREFIX + key, value);
export const canUseBiometricAuthentication = () => false;
