// Where each verse of a chapter's passage sits in the full-surah recording.
// Pure (unit-tested); src/stories/audio.js plays it.

/**
 * The passage's playable verses: [{ index, start, end }] in ms, with the
 * reciter's offset applied. Verses without a timing (the reciter has none)
 * are left out; the passage then plays from the first timed verse to the
 * last.
 */
export function passageTimeline(ayahs, offsetMs = 0) {
  const out = [];
  (ayahs || []).forEach((a, index) => {
    const s = a?.audio_timestamp_start;
    const e = a?.audio_timestamp_end;
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) out.push({ index, start: Math.max(0, s + offsetMs), end: e + offsetMs });
  });
  return out;
}

/** The verse (its index in the passage) being recited at ms; -1 before the first. */
export function ayahAt(timeline, ms) {
  let current = -1;
  for (const seg of timeline) {
    if (ms >= seg.start) current = seg.index;
    else break;
  }
  return current;
}
