// Where and how prayer times are computed. Everything stays on the phone:
// coordinates, chosen method and madhab, hijri adjustment (the country's
// announced month starts come from seasonStore.js).
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import { DEFAULT_SETTINGS, DEFAULT_PLACE } from './times';
import { resolveSettings } from './methods';
import { getSeasonCalendar } from './seasonStore';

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

/** What the user chose (method/madhab sources, adjustments, hijri offset). */
export const getSavedPrayerSettings = () => readJSON(SETTINGS_KEY, DEFAULT_SETTINGS);
/** The settings to compute with: the method follows the place's country until the user picks one. */
export const getPrayerSettings = async (place) =>
  resolveSettings(await getSavedPrayerSettings(), place || await getPlace(), DEFAULT_SETTINGS, await getSeasonCalendar());
/** Saves the user's choices (not what resolveSettings derives from the country's calendar). */
export const savePrayerSettings = ({ hijriStarts: _derived, ...s }) => SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify(s));

/** Saved place, or Tunis with `isDefault: true` if the user never set one. */
export const getPlace = () => readJSON(PLACE_KEY, { ...DEFAULT_PLACE, isDefault: true });
export const savePlace = (p) => SecureStore.setItemAsync(PLACE_KEY, JSON.stringify({ ...p, isDefault: false }));

/** Uses the GPS once, keeps coordinates + city/country names. Returns the place or null. */
export async function placeFromGPS() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
  let city = '', country = '', countryCode = '';
  try {
    const [g] = await Location.reverseGeocodeAsync(pos.coords);
    city = g?.city || g?.subregion || g?.region || '';
    country = g?.country || '';
    countryCode = g?.isoCountryCode || '';
  } catch (e) { /* names are optional */ }
  const place = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, city, country, countryCode };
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
