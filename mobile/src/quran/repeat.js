// Memorisation repeats over one surah file (no React Native imports: unit-tested).
// A plan is { segments: [{ key, startMs, endMs }], each, times }: the verses
// of a passage in order, each heard `each` times, the whole passage `times`
// times (0 = until stopped). The player follows it with a cursor
// { seg, count, round }: the segment playing, how many times it has already
// been heard in this round, and how many rounds are done.

export const REPEAT_EACH = [1, 2, 3, 5, 10];
export const REPEAT_TIMES = [1, 3, 5, 10, 0];

// Two verses closer than this are played on without a seek (no audible gap).
const CONTIGUOUS_MS = 300;

/**
 * The plan for verses of one surah (in order), with the reciter's offset.
 * Verses without timestamps are skipped; null when nothing can be repeated.
 */
export function buildRepeatPlan(verses, { each = 1, times = 1 } = {}, offsetMs = 0) {
  const segments = (verses || [])
    .filter((v) => v && v.audio_timestamp_start != null && v.audio_timestamp_end > v.audio_timestamp_start)
    .map((v) => ({
      key: `${Number(v.surah_number)}:${Number(v.number_in_surah)}`,
      startMs: Math.max(0, v.audio_timestamp_start + offsetMs),
      endMs: v.audio_timestamp_end + offsetMs,
    }));
  if (!segments.length) return null;
  return { segments, each: Math.max(1, each | 0), times: Math.max(0, times | 0) };
}

export const startCursor = () => ({ seg: 0, count: 0, round: 0 });

/**
 * What to do when the end of the current segment is reached:
 * { action: 'seek', toMs, cursor } | { action: 'continue', cursor } | { action: 'stop' }.
 */
export function nextRepeatStep(plan, cursor) {
  const { segments, each, times } = plan;
  const cur = segments[cursor.seg];
  if (cursor.count + 1 < each) {
    return { action: 'seek', toMs: cur.startMs, cursor: { ...cursor, count: cursor.count + 1 } };
  }
  if (cursor.seg + 1 < segments.length) {
    const next = segments[cursor.seg + 1];
    const nextCursor = { ...cursor, seg: cursor.seg + 1, count: 0 };
    return Math.abs(next.startMs - cur.endMs) <= CONTIGUOUS_MS
      ? { action: 'continue', cursor: nextCursor }
      : { action: 'seek', toMs: next.startMs, cursor: nextCursor };
  }
  if (times === 0 || cursor.round + 1 < times) {
    return { action: 'seek', toMs: segments[0].startMs, cursor: { seg: 0, count: 0, round: cursor.round + 1 } };
  }
  return { action: 'stop' };
}

/**
 * Index of the segment holding positionMs, or -1 when the position is outside
 * the passage (the listener moved elsewhere: the repeat ends).
 */
export function segmentAt(plan, positionMs, marginMs = 1500) {
  const { segments } = plan;
  if (positionMs < segments[0].startMs - marginMs || positionMs > segments[segments.length - 1].endMs + marginMs) return -1;
  const i = segments.findIndex((s) => positionMs < s.endMs);
  return i === -1 ? segments.length - 1 : i;
}
