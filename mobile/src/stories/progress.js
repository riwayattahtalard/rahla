// Which story chapters this phone has read: { [slug]: [chapterId, …] }.
// Pure helpers (unit-tested); StoriesScreen keeps the state in SecureStore.
// Reading a story is personal but harmless, so it stays on the phone and
// works for guests too.

/** The state with chapterId of slug marked read (unchanged when it already was). */
export function markRead(state, slug, chapterId) {
  const read = state?.[slug] || [];
  if (read.includes(chapterId)) return state || {};
  return { ...(state || {}), [slug]: [...read, chapterId] };
}

/** How far a story is read: { read, total, done } for its current chapter ids. */
export function storyProgress(state, slug, chapterIds) {
  const read = new Set(state?.[slug] || []);
  const done = chapterIds.filter((id) => read.has(id)).length;
  return { read: done, total: chapterIds.length, done: chapterIds.length > 0 && done === chapterIds.length };
}

/** Number of chapters read in a story when only its size is known (the list). */
export function readCount(state, slug, total) {
  return Math.min(total, (state?.[slug] || []).length);
}

/** Parses the stored value; anything malformed is a fresh start, never a crash. */
export function parseProgress(raw) {
  try {
    const v = JSON.parse(raw || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out = {};
    for (const [slug, ids] of Object.entries(v)) {
      if (Array.isArray(ids)) out[slug] = ids.filter((id) => Number.isInteger(id));
    }
    return out;
  } catch (_e) {
    return {};
  }
}
