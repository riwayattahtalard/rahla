import test from 'node:test';
import assert from 'node:assert/strict';
import { wordsWithOffsets, tajweedPieces, tajweedColor, TAJWEED_GROUPS } from '../tajweed.js';

// Al-Fatiha 1:1 as stored in ayahs.text_ar, with its spans from the API.
const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
const SPANS = [['hamzat_wasl', 7, 8], ['hamzat_wasl', 15, 16], ['lam_shamsiyyah', 16, 17], ['madd_2', 24, 25],
  ['hamzat_wasl', 28, 29], ['lam_shamsiyyah', 29, 30], ['madd_246', 35, 36]];

test('words keep their offset in the verse', () => {
  const words = wordsWithOffsets(BASMALA);
  assert.equal(words.length, 4);
  for (const w of words) assert.equal(BASMALA.slice(w.start, w.start + w.text.length), w.text);
});

const ZWJ = '\u200D';
const plain = (pieces) => pieces.map((x) => x.text).join('').split(ZWJ).join('');

test('a word is cut where its rules change, and nothing is lost', () => {
  const [, allah, rahman] = wordsWithOffsets(BASMALA);
  const p = tajweedPieces(rahman.text, rahman.start, SPANS);
  assert.equal(plain(p), rahman.text);
  // ٱ | لـ (lam shamsiyya) | ـرَّحۡ | مَٰ (madd on the dagger alif: coloured with its letter) | نِ
  assert.deepEqual(p.filter((x) => x.rule).map((x) => [x.rule, x.text.split(ZWJ).join('')]),
    [['hamzat_wasl', 'ٱ'], ['lam_shamsiyyah', 'ل'], ['madd_2', 'مَٰ']]);
  assert.deepEqual(tajweedPieces(allah.text, allah.start, SPANS)[0], { text: 'ٱ', rule: 'hamzat_wasl' });
});

test('joined letters stay joined across colours; unjoined ones are not forced', () => {
  const [, , rahman, rahim] = wordsWithOffsets(BASMALA);
  const p = tajweedPieces(rahman.text, rahman.start, SPANS);
  // ٱ never joins the next letter: no joiner after it.
  assert.ok(!p[0].text.endsWith(ZWJ));
  // لـ joins ر: both sides carry a joiner.
  const lam = p.findIndex((x) => x.rule === 'lam_shamsiyyah');
  assert.ok(p[lam].text.endsWith(ZWJ) && p[lam + 1].text.startsWith(ZWJ));
  // ـيـ in ٱلرَّحِيمِ (madd 2/4/6): joined to ح before and م after.
  const q = tajweedPieces(rahim.text, rahim.start, SPANS);
  const ya = q.findIndex((x) => x.rule === 'madd_246');
  assert.ok(q[ya].text.startsWith(ZWJ) && q[ya].text.endsWith(ZWJ));
  assert.equal(plain(q), rahim.text);
});

test('a word without rules stays whole', () => {
  const [bism] = wordsWithOffsets(BASMALA);
  assert.deepEqual(tajweedPieces(bism.text, bism.start, SPANS), [{ text: bism.text, rule: null }]);
  assert.deepEqual(tajweedPieces(bism.text, bism.start, undefined), [{ text: bism.text, rule: null }]);
});

test('a span across two words colours its part of each', () => {
  const text = 'مِن نُّورٍ';
  const [a, b] = wordsWithOffsets(text);
  const spans = [['idghaam_ghunnah', 2, 6]];
  assert.equal(tajweedPieces(a.text, a.start, spans).at(-1).rule, 'idghaam_ghunnah');
  assert.equal(plain(tajweedPieces(b.text, b.start, spans)), b.text);
  assert.equal(tajweedPieces(b.text, b.start, spans)[0].rule, 'idghaam_ghunnah');
});

test('unknown rules are ignored; every rule has a colour on both themes', () => {
  assert.deepEqual(tajweedPieces('بِسۡمِ', 0, [['made_up', 0, 2]]), [{ text: 'بِسۡمِ', rule: null }]);
  for (const g of TAJWEED_GROUPS) for (const r of g.rules) {
    assert.match(tajweedColor(r, false), /^#[0-9A-F]{6}$/i);
    assert.match(tajweedColor(r, true), /^#[0-9A-F]{6}$/i);
  }
});

test('every rule in the server data has a colour', async () => {
  const { readFile } = await import('node:fs/promises');
  const sql = await readFile(new URL('../../../../backend/migrations/0025_ayah_tajweed.sql', import.meta.url), 'utf8');
  const rules = new Set([...sql.matchAll(/\["([a-z_0-9]+)",/g)].map((m) => m[1]));
  assert.ok(rules.size >= 15, `only ${rules.size} rules found: the scan is broken`);
  assert.deepEqual([...rules].filter((r) => !tajweedColor(r, false)), []);
});
