// Prayer times computed on the device with adhan-js (MIT): no network, no
// third-party API. Location and preferences are kept on the phone.
import { Coordinates, CalculationMethod, PrayerTimes, Madhab, HighLatitudeRule } from 'adhan';
import { CUSTOM_ANGLES } from './methods.js';

export const METHODS = {
  Tunisia: 'Tunisia (Ministry of Religious Affairs, 18°/18°)',
  Algeria: 'Algeria (Ministry of Religious Affairs, 18°/17°)',
  Morocco: 'Morocco (Ministry of Habous, 19°/17°)',
  France: 'France (UOIF, 12°/12°)',
  MuslimWorldLeague: 'Muslim World League',
  Egyptian: 'Egyptian General Authority',
  Karachi: 'University of Islamic Sciences, Karachi',
  UmmAlQura: 'Umm al-Qura, Makkah',
  Dubai: 'Dubai',
  Qatar: 'Qatar',
  Kuwait: 'Kuwait',
  MoonsightingCommittee: 'Moonsighting Committee',
  Singapore: 'Singapore',
  Turkey: 'Diyanet, Turkey',
  Tehran: 'Tehran',
  NorthAmerica: 'ISNA, North America',
};

export const DEFAULT_SETTINGS = {
  method: 'MuslimWorldLeague',
  madhab: 'shafi',          // 'shafi' (standard Asr) or 'hanafi' (later Asr)
  // 'auto': follow the country of the place (prayer/methods.js); 'user': chosen by hand.
  methodSource: 'auto',
  madhabSource: 'auto',
  hijriAdjust: 0,           // -2..+2 days (derived from the country's calendar unless hijriSource is 'user')
  // Minutes added to each time, to match the local mosque (-30..+30).
  adjustments: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
};

/** adhan parameters for a method key (built-in, or one of CUSTOM_ANGLES). */
function methodParams(method) {
  const custom = CUSTOM_ANGLES[method];
  if (custom) {
    const params = CalculationMethod.Other();
    params.fajrAngle = custom.fajr;
    params.ishaAngle = custom.isha;
    return params;
  }
  return (CalculationMethod[method] || CalculationMethod.MuslimWorldLeague)();
}

// Fallback when the user never shared a location: Tunis.
export const DEFAULT_PLACE = { latitude: 36.8065, longitude: 10.1815, city: 'Tunis', country: 'Tunisia' };

export const PRAYERS = [
  { key: 'fajr', en: 'Fajr', ar: 'الفجر', icon: 'sunny-outline' },
  { key: 'sunrise', en: 'Sunrise', ar: 'الشروق', icon: 'sunny', nonFard: true },
  { key: 'dhuhr', en: 'Dhuhr', ar: 'الظهر', icon: 'sunny' },
  { key: 'asr', en: 'Asr', ar: 'العصر', icon: 'sunny' },
  { key: 'maghrib', en: 'Maghrib', ar: 'المغرب', icon: 'sunny' },
  { key: 'isha', en: 'Isha', ar: 'العشاء', icon: 'moon' },
];

const pad = (n) => String(n).padStart(2, '0');
export const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * Times for one day at a place. Returns rows { en, ar, icon, nonFard, t: 'HH:mm', at: Date }.
 * `at` is in the device time zone; far-away places are shown in phone time.
 */
export function computePrayerTimes(place, settings = DEFAULT_SETTINGS, date = new Date()) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const params = methodParams(s.method);
  params.madhab = s.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const adj = s.adjustments || {};
  for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    params.adjustments[k] = (params.adjustments[k] || 0) + (Number(adj[k]) || 0);
  }
  // Keeps Fajr/Isha sensible in high latitudes (summer in northern Europe).
  params.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(place.latitude, place.longitude));
  const pt = new PrayerTimes(new Coordinates(place.latitude, place.longitude), date, params);
  return PRAYERS.map(p => ({ ...p, t: hhmm(pt[p.key]), at: pt[p.key] }));
}

/** Next obligatory prayer after `now` (today, or tomorrow's Fajr). */
export function nextPrayer(place, settings, now = new Date()) {
  const today = computePrayerTimes(place, settings, now).filter(p => !p.nonFard);
  const next = today.find(p => p.at > now);
  if (next) return next;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  return computePrayerTimes(place, settings, tomorrow).find(p => p.key === 'fajr');
}
