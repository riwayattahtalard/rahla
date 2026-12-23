// Tajweed colours in the reader. The spans come from our API
// (/quran/tajweed/:surah): [[rule, start, end], ...] as character offsets
// into the verse's text_ar, from cpfair/quran-tajweed (CC BY 4.0) moved onto
// our text by backend/scripts/gen_tajweed.py. Pure: unit-tested.

// The usual colour code of tajweed mushafs (Dar al-Maarifah), with lighter
// shades on the dark theme. Rules that sound alike share a legend entry.
export const TAJWEED_GROUPS = [
  { key: 'silent', rules: ['hamzat_wasl', 'lam_shamsiyyah', 'silent'], light: '#9A9A9A', dark: '#8C8C8C' },
  { key: 'ghunnah', rules: ['ghunnah'], light: '#E8730C', dark: '#FF9A3D' },
  { key: 'idghaam_ghunnah', rules: ['idghaam_ghunnah', 'idghaam_shafawi'], light: '#169777', dark: '#3CC9A3' },
  { key: 'idghaam_no_ghunnah', rules: ['idghaam_no_ghunnah', 'idghaam_mutajanisayn', 'idghaam_mutaqaribayn'], light: '#4E7D1F', dark: '#8BC34A' },
  { key: 'ikhfa', rules: ['ikhfa', 'ikhfa_shafawi'], light: '#9400A8', dark: '#D46BE3' },
  { key: 'iqlab', rules: ['iqlab'], light: '#1A9CD8', dark: '#4FC3F7' },
  { key: 'qalqalah', rules: ['qalqalah'], light: '#D0021B', dark: '#FF6B6B' },
  { key: 'madd_2', rules: ['madd_2'], light: '#537FFF', dark: '#8FA9FF' },
  { key: 'madd_246', rules: ['madd_246'], light: '#3F51E0', dark: '#7986FF' },
  { key: 'madd_45', rules: ['madd_munfasil', 'madd_muttasil'], light: '#2144C1', dark: '#6C8CFF' },
  { key: 'madd_6', rules: ['madd_6'], light: '#0A1C9C', dark: '#A7B6FF' },
];

const GROUP_OF = Object.fromEntries(TAJWEED_GROUPS.flatMap((g) => g.rules.map((r) => [r, g])));

/** The colour of a rule on the current theme, or null for an unknown rule. */
export const tajweedColor = (rule, dark) => {
  const g = GROUP_OF[rule];
  return g ? (dark ? g.dark : g.light) : null;
};

/** The verse's words with where each starts in the text (offsets match the spans). */
export function wordsWithOffsets(text) {
  return [...String(text || '').matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index }));
}

// Arabic letters that join the next letter (dual-joining). The others join
// only the one before them (alif, dal, ra, waw…) or nothing (hamza).
const JOINS_NEXT = new Set([...'بتثجحخسشصضطظعغفقكلمنهيئىـیکگ']);
// Letters that join the one before them (dual- and right-joining).
const JOINS_PREV = new Set([...JOINS_NEXT, ...'اأإآٱدذرزوؤةۥۦ']);
const ZWJ = '‍';
const isMark = (c) => /\p{M}/u.test(c);

/**
 * Cuts one word into [{ text, rule }] pieces (rule null where no rule
 * applies). spans: the verse's [[rule, start, end], ...]; start: where the
 * word begins in the verse. Overlapping spans: the later one wins.
 *
 * A colour always covers whole letters (a letter and its marks: a mark
 * coloured alone would lose its letter), and where two pieces meet inside a
 * joined pair, both sides get a zero-width joiner: Android shapes each
 * coloured piece apart, which would otherwise break the letters apart.
 */
export function tajweedPieces(word, start, spans) {
  const end = start + word.length;
  const rules = new Array(word.length).fill(null);
  let any = false;
  for (const [rule, s, e] of spans || []) {
    if (e <= start || s >= end || !GROUP_OF[rule]) continue;
    for (let i = Math.max(s, start); i < Math.min(e, end); i++) rules[i - start] = rule;
    any = true;
  }
  if (!any) return [{ text: word, rule: null }];

  // Letters with their marks; a letter takes the rule of any of its characters.
  const clusters = [];
  for (let i = 0; i < word.length; i++) {
    if (isMark(word[i]) && clusters.length) {
      const c = clusters[clusters.length - 1];
      c.text += word[i];
      if (rules[i]) c.rule = rules[i];
    } else {
      clusters.push({ text: word[i], base: word[i], rule: rules[i] });
    }
  }
  const pieces = [];
  for (const c of clusters) {
    const last = pieces[pieces.length - 1];
    if (last && last.rule === c.rule) { last.text += c.text; last.lastBase = c.base; continue; }
    if (last && JOINS_NEXT.has(last.lastBase) && JOINS_PREV.has(c.base)) {
      last.text += ZWJ;
      pieces.push({ text: ZWJ + c.text, rule: c.rule, lastBase: c.base });
    } else {
      pieces.push({ text: c.text, rule: c.rule, lastBase: c.base });
    }
  }
  return pieces.map(({ text, rule }) => ({ text, rule }));
}
