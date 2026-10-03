// The Intl locale matching the app language (dates, numbers).
export const intlLocale = (lang) => ({ fr: 'fr-FR', ar: 'ar' }[lang] || 'en-US');

/** The phone's IANA time zone ("Africa/Tunis"), or null. */
export function deviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch (_e) {
    return null;
  }
}
