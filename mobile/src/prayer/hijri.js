// Hijri (Islamic) dates, computed on the device.
// Prefers the Umm al-Qura calendar when the JS engine's Intl supports it, and
// falls back to the arithmetic (tabular) calendar otherwise. Both can differ
// from local moon sighting by a day, hence the user adjustment (-2..+2 days).

export const HIJRI_MONTHS = {
  en: ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'],
  fr: ['Mouharram', 'Safar', 'Rabi al-Awwal', 'Rabi ath-Thani', 'Joumada al-Oula', 'Joumada ath-Thania', 'Rajab', 'Chaabane', 'Ramadan', 'Chawwal', 'Dhou al-Qida', 'Dhou al-Hijja'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
};

/** Arithmetic Islamic calendar (civil epoch). Returns { year, month (1-12), day }. */
export function tabularHijri(date) {
  // Gregorian → Julian Day Number
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jd = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;

  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

function intlHijri(date) {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(date);
    const get = (type) => Number(parts.find(p => p.type === type)?.value);
    const res = { year: get('year'), month: get('month'), day: get('day') };
    // Engines without the calendar silently return the Gregorian date.
    if (res.year > 1300 && res.year < 1600 && res.month >= 1 && res.month <= 12) return res;
  } catch (e) { /* not supported */ }
  return null;
}

/** Hijri date for `date`, shifted by `adjustDays` (user setting, -2..+2). */
export function toHijri(date = new Date(), adjustDays = 0) {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + adjustDays, 12);
  return intlHijri(shifted) || tabularHijri(shifted);
}

export function formatHijri(h, lang = 'en') {
  const months = HIJRI_MONTHS[lang] || HIJRI_MONTHS.en;
  const suffix = lang === 'ar' ? 'هـ' : 'AH';
  return `${h.day} ${months[h.month - 1]} ${h.year} ${suffix}`;
}

export const isRamadan = (h) => h.month === 9;
