// Word-level recitation checking.
//
// The speech recogniser returns plain modern Arabic (no harakat, modern
// spelling), while the Mushaf text is Uthmani script. We normalise both sides
// to a common skeleton, then align the heard words against the expected words
// with a dynamic-programming alignment that tolerates:
//   - small spelling differences (fuzzy word match),
//   - one Uthmani word heard as two words and vice versa (يَٰٓأَيُّهَا / يا أيها),
//   - extra words (basmala, isti'adha, repetitions) that don't affect the score.
//
// Every expected word ends up `correct`, `wrong` (heard something else),
// `missing` (skipped) — or `pending` while a partial transcript is still growing.

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿ]/g;
const TATWEEL = /ـ/g;

/** Reduce an Arabic word to a comparable skeleton. */
export function normalizeWord(word) {
  return (word || '')
    .replace(DIACRITICS, '')
    .replace(TATWEEL, '')
    .replace(/[ٱآأإ]/g, 'ا') // ٱ آ أ إ → ا
    .replace(/ى/g, 'ي')                    // ى → ي
    .replace(/ة/g, 'ه')                    // ة → ه
    .replace(/ؤ/g, 'و')                    // ؤ → و
    .replace(/ئ/g, 'ي')                    // ئ → ي
    .replace(/ء/g, '')                          // standalone hamza
    .replace(/[^ء-ي]/g, '');               // anything that isn't a base letter
}

/** Split an ayah into display words, keeping which ones can be scored. */
export function tokenize(text) {
  return (text || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((display, index) => ({ index, display, norm: normalizeWord(display) }));
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

/** 0..1 similarity between two normalised words. */
export function similarity(a, b) {
  if (!a && !b) return 1;
  const max = Math.max(a.length, b.length);
  return 1 - levenshtein(a, b) / max;
}

// A heard word counts as the expected word at or above this similarity.
// 4-letter words tolerate one wrong letter, 8-letter words two.
export const MATCH_THRESHOLD = 0.75;

const COST = {
  miss: 1,      // expected word not recited
  extra: 0.6,   // recited word not in the ayah (cheaper than a substitution)
  wrong: 1,     // recited something else in its place
  merge: 0.15,  // 1 expected ↔ 2 heard (or 2 ↔ 1), when the join matches
};

const matchCost = (sim) => (sim >= MATCH_THRESHOLD ? (1 - sim) * 0.5 : Infinity);

/**
 * Align what was heard against the expected ayah text.
 *
 * @param {string} expectedText  Uthmani ayah text
 * @param {string} heardText     recogniser transcript
 * @param {{ partial?: boolean }} opts  partial: transcript still growing — words
 *        after the last recited one are `pending`, not `missing`.
 * @returns {{ words: Array<{index, display, status, heard?}>, extras: string[],
 *            score: number, correct: number, total: number, progress: number }}
 */
export function alignRecitation(expectedText, heardText, { partial = false } = {}) {
  const tokens = tokenize(expectedText);
  const exp = tokens.filter(t => t.norm); // pure pause/waqf marks can't be recited
  const heard = (heardText || '').split(/\s+/).map(w => ({ raw: w, norm: normalizeWord(w) })).filter(h => h.norm);

  const n = exp.length;
  const m = heard.length;

  // D[i][j]: best cost aligning exp[0..i) with heard[0..j)
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  const B = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  D[0][0] = 0;

  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const base = D[i][j];
      if (base === Infinity) continue;
      const relax = (ni, nj, cost, op) => {
        if (ni > n || nj > m) return;
        const c = base + cost;
        if (c < D[ni][nj]) { D[ni][nj] = c; B[ni][nj] = { i, j, op }; }
      };
      if (i < n) relax(i + 1, j, COST.miss, 'miss');
      if (j < m) relax(i, j + 1, COST.extra, 'extra');
      if (i < n && j < m) {
        const sim = similarity(exp[i].norm, heard[j].norm);
        const mc = matchCost(sim);
        if (mc !== Infinity) relax(i + 1, j + 1, mc, 'match');
        else relax(i + 1, j + 1, COST.wrong, 'wrong');
      }
      if (i < n && j + 1 < m) {
        const sim = similarity(exp[i].norm, heard[j].norm + heard[j + 1].norm);
        if (sim >= MATCH_THRESHOLD) relax(i + 1, j + 2, COST.merge + (1 - sim) * 0.5, 'match12');
      }
      if (i + 1 < n && j < m) {
        const sim = similarity(exp[i].norm + exp[i + 1].norm, heard[j].norm);
        if (sim >= MATCH_THRESHOLD) relax(i + 2, j + 1, COST.merge + (1 - sim) * 0.5, 'match21');
      }
    }
  }

  // Full alignment ends at (n, m). For a partial transcript, the student may
  // not have reached the end yet: end at the best row for the heard words so far.
  let endI = n;
  if (partial) {
    let best = Infinity;
    for (let i = 0; i <= n; i++) {
      if (D[i][m] < best - 1e-9) { best = D[i][m]; endI = i; }
    }
  }

  const status = new Array(n).fill(partial ? 'pending' : 'missing');
  const heardFor = new Array(n).fill(undefined);
  const extras = [];
  let i = endI, j = m;
  while (i > 0 || j > 0) {
    const b = B[i][j];
    if (!b) break;
    const { op } = b;
    if (op === 'match') { status[b.i] = 'correct'; heardFor[b.i] = heard[b.j].raw; }
    else if (op === 'wrong') { status[b.i] = 'wrong'; heardFor[b.i] = heard[b.j].raw; }
    else if (op === 'miss') { status[b.i] = 'missing'; }
    else if (op === 'extra') { extras.unshift(heard[b.j].raw); }
    else if (op === 'match12') { status[b.i] = 'correct'; heardFor[b.i] = `${heard[b.j].raw} ${heard[b.j + 1].raw}`; }
    else if (op === 'match21') {
      status[b.i] = 'correct'; status[b.i + 1] = 'correct';
      heardFor[b.i] = heardFor[b.i + 1] = heard[b.j].raw;
    }
    i = b.i; j = b.j;
  }

  // Map back onto every display token (marks inherit nothing and are skipped).
  const byIndex = new Map(exp.map((t, k) => [t.index, k]));
  const words = tokens.map(t => {
    const k = byIndex.get(t.index);
    if (k === undefined) return { index: t.index, display: t.display, status: 'mark' };
    return { index: t.index, display: t.display, status: status[k], heard: heardFor[k] };
  });

  const correct = status.filter(s => s === 'correct').length;
  const lastDone = status.reduce((acc, s, k) => (s !== 'pending' ? k + 1 : acc), 0);
  return {
    words,
    extras,
    correct,
    total: n,
    score: n ? correct / n : 0,
    progress: n ? lastDone / n : 0,
  };
}

/** Words to bias the recogniser towards (modern spelling, no marks). */
export function contextualWords(expectedText) {
  return [...new Set(tokenize(expectedText).map(t => t.norm).filter(w => w.length > 1))];
}
