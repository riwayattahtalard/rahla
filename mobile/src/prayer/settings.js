// Where and how prayer times are computed. Everything stays on the phone:
// coordinates, chosen method and madhab, hijri adjustment.
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import { DEFAULT_SETTINGS, DEFAULT_PLACE } from './times';

const SETTINGS_KEY = 'prayerSettings';
const PLACE_KEY = 'prayerPlace';

async function readJSON(key, fallback) {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch (e) {
    return fallback;
  }
}

export const getPrayerSettings = () => readJSON(SETTINGS_KEY, DEFAULT_SETTINGS);
export const savePrayerSettings = (s) => SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify(s));

/** Saved place, or Tunis with `isDefault: true` if the user never set one. */
export const getPlace = () => readJSON(PLACE_KEY, { ...DEFAULT_PLACE, isDefault: true });
export const savePlace = (p) => SecureStore.setItemAsync(PLACE_KEY, JSON.stringify({ ...p, isDefault: false }));

/** Uses the GPS once, keeps coordinates + city/country names. Returns the place or null. */
export async function placeFromGPS() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
  let city = '', country = '';
  try {
    const [g] = await Location.reverseGeocodeAsync(pos.coords);
    city = g?.city || g?.subregion || g?.region || '';
    country = g?.country || '';
  } catch (e) { /* names are optional */ }
  const place = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, city, country };
  await savePlace(place);
  return place;
}

/** Turns a typed "city, country" into coordinates with the phone's geocoder. */
export async function placeFromCity(city, country) {
  const results = await Location.geocodeAsync(`${city}, ${country}`);
  if (!results?.length) return null;
  const place = { latitude: results[0].latitude, longitude: results[0].longitude, city, country };
  await savePlace(place);
  return place;
}
