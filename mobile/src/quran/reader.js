// Pure rules of the Quran reader (no React Native imports: unit-tested).
// A verse is { surah_number, number_in_surah, audio_timestamp_start,
// audio_timestamp_end, word_timings: [[wordIndex, startMs, endMs], ...] }.
// Timestamps are relative to the surah file; offsetMs is the reciter's
// calibration for that surah (see learn/audio.js reciterOffset).

/** Every surah opens with the Basmala except Al-Fatiha (it is verse 1) and At-Tawbah. */
export const needsBasmala = (surah) => Number(surah) !== 1 && Number(surah) !== 9;

/** Stable id of an ayah bookmark, as stored by the API. */
export const ayahKey = (surah, ayah) => `${Number(surah)}:${Number(ayah)}`;

/** "2:255" → { surah: 2, ayah: 255 }; a surah bookmark ("36") has ayah null. */
export function parseAyahKey(id) {
  const [s, a] = String(id || '').split(':').map(Number);
  return { surah: Number.isInteger(s) && s > 0 ? s : null, ayah: Number.isInteger(a) && a > 0 ? a : null };
}

/**
 * Index (in verses) of the verse being recited, or -1. Only verses of the
 * surah whose file is playing can match: a juz holds several surahs whose
 * timestamps overlap, and another surah may still be playing in the background.
 */
export function activeVerseIndex(verses, playingSurah, positionMs, offsetMs = 0) {
  if (!playingSurah) return -1;
  const pos = positionMs - offsetMs;
  return verses.findIndex((v) => Number(v.surah_number) === Number(playingSurah)
    && pos >= (v.audio_timestamp_start || 0)
    && pos <= (v.audio_timestamp_end || Infinity));
}

/** 1-based index of the word being recited in verse, or -1. */
export function activeWordKey(verse, positionMs, offsetMs = 0) {
  const pos = positionMs - offsetMs;
  const seg = (verse?.word_timings || []).find((s) => pos >= s[1] && pos <= s[2]);
  return seg ? seg[0] : -1;
}

/** Where to start the surah file to hear this verse (from the top for verse 1: Basmala/intro). */
export const startPositionFor = (verse, offsetMs = 0) =>
  (!verse || verse.number_in_surah <= 1 ? 0 : Math.max(0, (verse.audio_timestamp_start || 0) + offsetMs));

/** First verse of the surah that follows `surah` in the list (a juz), or null. */
export function nextSurahStart(verses, surah) {
  const i = verses.findIndex((v) => Number(v.surah_number) === Number(surah));
  if (i === -1) return null;
  return verses.slice(i).find((v) => Number(v.surah_number) !== Number(surah)) || null;
}

/**
 * The verse to remember as the reading position from the rows on screen:
 * the first one that is mostly visible. `viewable` is FlatList's viewableItems.
 */
export function readingPosition(viewable) {
  const first = (viewable || []).filter((t) => t.isViewable && t.item).sort((a, b) => a.index - b.index)[0];
  return first ? first.item : null;
}
