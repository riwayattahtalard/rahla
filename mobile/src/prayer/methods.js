// Which calculation method and Asr school a place uses by default, from its
// country. Pure (unit-tested). The user can always pick another method; the
// automatic choice only applies until they do (settings.methodSource).
import { monthStartsFor, hijriOffsetOn } from './season.js';

// Countries whose official times use a standard of their own (angles from the
// authorities' published methods, as also used by Aladhan): built on adhan's
// "Other" method, see times.js.
export const CUSTOM_ANGLES = {
  Tunisia: { fajr: 18, isha: 18 },
  Algeria: { fajr: 18, isha: 17 },
  Morocco: { fajr: 19, isha: 17 },
  France: { fajr: 12, isha: 12 }, // UOIF
};

const METHOD_BY_COUNTRY = {
  TN: 'Tunisia', DZ: 'Algeria', MA: 'Morocco', FR: 'France',
  EG: 'Egyptian', LY: 'Egyptian', SD: 'Egyptian',
  SA: 'UmmAlQura', YE: 'UmmAlQura',
  AE: 'Dubai', QA: 'Qatar', KW: 'Kuwait',
  TR: 'Turkey', IR: 'Tehran',
  PK: 'Karachi', IN: 'Karachi', BD: 'Karachi', AF: 'Karachi',
  US: 'NorthAmerica', CA: 'NorthAmerica',
  SG: 'Singapore', MY: 'Singapore', ID: 'Singapore', BN: 'Singapore',
  GB: 'MoonsightingCommittee',
};

// The Hanafi Asr (later) is the norm in South Asia.
const HANAFI_COUNTRIES = new Set(['PK', 'IN', 'BD', 'AF']);

export const DEFAULT_METHOD = 'MuslimWorldLeague';

// Country names as places store them (our English lists, or typed in
// French/Arabic) for the countries above, when the place has no ISO code.
const CODE_BY_NAME = {
  tunisia: 'TN', tunisie: 'TN', 'تونس': 'TN',
  algeria: 'DZ', 'algérie': 'DZ', algerie: 'DZ', 'الجزائر': 'DZ',
  morocco: 'MA', maroc: 'MA', 'المغرب': 'MA',
  france: 'FR', 'فرنسا': 'FR',
  egypt: 'EG', 'égypte': 'EG', egypte: 'EG', 'مصر': 'EG',
  libya: 'LY', libye: 'LY', 'ليبيا': 'LY',
  sudan: 'SD', soudan: 'SD', 'السودان': 'SD',
  'saudi arabia': 'SA', 'arabie saoudite': 'SA', 'السعودية': 'SA',
  yemen: 'YE', 'yémen': 'YE', 'اليمن': 'YE',
  'united arab emirates': 'AE', 'émirats arabes unis': 'AE', 'الإمارات': 'AE',
  qatar: 'QA', 'قطر': 'QA',
  kuwait: 'KW', koweït: 'KW', koweit: 'KW', 'الكويت': 'KW',
  turkey: 'TR', turquie: 'TR', 'türkiye': 'TR', 'تركيا': 'TR',
  iran: 'IR', 'إيران': 'IR',
  pakistan: 'PK', 'باكستان': 'PK',
  india: 'IN', inde: 'IN', 'الهند': 'IN',
  bangladesh: 'BD', afghanistan: 'AF',
  'united states': 'US', 'états-unis': 'US', 'etats-unis': 'US', usa: 'US',
  canada: 'CA',
  singapore: 'SG', singapour: 'SG', malaysia: 'MY', malaisie: 'MY',
  indonesia: 'ID', 'indonésie': 'ID', brunei: 'BN',
  'united kingdom': 'GB', 'royaume-uni': 'GB', uk: 'GB',
};

/** ISO code of a place's country, or null. */
export function countryCodeOf(place) {
  if (place?.countryCode) return String(place.countryCode).toUpperCase();
  return CODE_BY_NAME[String(place?.country || '').trim().toLowerCase()] || null;
}

export const methodForCountry = (code) => METHOD_BY_COUNTRY[code] || DEFAULT_METHOD;
export const madhabForCountry = (code) => (HANAFI_COUNTRIES.has(code) ? 'hanafi' : 'shafi');

/**
 * The settings to compute with: what the user saved, with the method and Asr
 * school following the place's country until the user picks them by hand.
 */
export function resolveSettings(saved, place, defaults, calendar = null, now = new Date()) {
  const s = { ...defaults, ...(saved || {}) };
  const code = countryCodeOf(place);
  if (s.methodSource !== 'user') s.method = methodForCountry(code);
  if (s.madhabSource !== 'user') s.madhab = madhabForCountry(code);
  // The Hijri shift: chosen by hand (older versions had only that, so a
  // non-zero shift without a source is the user's), or the country's
  // announced month starts (prayer/season.js).
  if (!s.hijriSource) s.hijriSource = s.hijriAdjust ? 'user' : 'auto';
  s.hijriStarts = monthStartsFor(calendar?.month_starts, code);
  if (s.hijriSource !== 'user') s.hijriAdjust = hijriOffsetOn(s, now);
  return s;
}
