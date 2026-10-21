// The Intl locale matching the app language (dates, numbers).
export const intlLocale = (lang) => ({ fr: 'fr-FR', ar: 'ar' }[lang] || 'en-US');

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** A number in Arabic-Indic digits (ayah numbers in Arabic text). */
export const arabicNumber = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);

/** The phone's IANA time zone ("Africa/Tunis"), or null. */
export function deviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch (_e) {
    return null;
  }
}
