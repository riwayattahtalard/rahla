// How the phone's voice is asked to read, and how to tell that it couldn't.
// Pure (unit-tested); src/stories/audio.js uses it.
//
// Android builds the voice with `new Locale(code)`: it only understands a bare
// language ("en"), not "en-US", and silently falls back to the phone's own
// language otherwise. A voice that is not installed falls back the same way,
// and a French or English voice reading Arabic script says nothing and
// reports "done" at once: the reading is silent with no error.

/** The language code to give expo-speech (bare, see above). */
export const speechLanguage = (lang) => (['ar', 'fr', 'en'].includes(lang) ? lang : 'en');

/** Whether the phone lists a voice for lang (voices: expo-speech Voice[]); null = can't tell. */
export function hasVoiceFor(voices, lang) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const code = speechLanguage(lang);
  return voices.some((v) => String(v?.language || '').toLowerCase().split(/[-_]/)[0] === code);
}

// Speech runs at roughly 12-15 characters a second. A reading that ends in
// less than a quarter of the shortest plausible time skipped the text.
const CHARS_PER_SECOND = 15;

/** true when a reading of `chars` characters that took `ms` was real speech. */
export function readingWasReal(ms, chars) {
  const expected = (chars / CHARS_PER_SECOND) * 1000;
  return ms >= Math.min(3000, expected * 0.25);
}
