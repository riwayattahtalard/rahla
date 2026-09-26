// Run: node --test src/learn/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alignRecitation, normalizeWord, contextualWords } from '../alignment.js';

const statuses = (r) => r.words.filter(w => w.status !== 'mark').map(w => w.status);

test('normalises Uthmani spelling to the recogniser spelling', () => {
  assert.equal(normalizeWord('ٱلْحَمْدُ'), 'الحمد');
  assert.equal(normalizeWord('ٱلرَّحْمَٰنِ'), 'الرحمن');
  assert.equal(normalizeWord('إِيَّاكَ'), 'اياك');
  assert.equal(normalizeWord('أَحَدٌۢ'), 'احد');
  assert.equal(normalizeWord('ٱلصَّلَوٰةَ'), 'الصلوه');
  assert.equal(normalizeWord('الصلاة'), 'الصلاه');
});

test('perfect recitation of Al-Fatiha 2 scores 1', () => {
  const r = alignRecitation('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', 'الحمد لله رب العالمين');
  assert.deepEqual(statuses(r), ['correct', 'correct', 'correct', 'correct']);
  assert.equal(r.score, 1);
});

test('skipped word is missing, replaced word is wrong', () => {
  const r = alignRecitation('قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'قل الله واحد');
  // "واحد" is one letter away from "احد" (similarity 0.75) → accepted.
  assert.deepEqual(statuses(r), ['correct', 'missing', 'correct', 'correct']);
  const r2 = alignRecitation('قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'قل هو الله صمد');
  assert.deepEqual(statuses(r2), ['correct', 'correct', 'correct', 'wrong']);
  assert.equal(r2.words[3].heard, 'صمد');
  assert.equal(r2.score, 0.75);
});

test('one Uthmani word heard as two modern words still matches', () => {
  const r = alignRecitation('يَٰٓأَيُّهَا ٱلنَّاسُ ٱعْبُدُوا۟ رَبَّكُمُ', 'يا أيها الناس اعبدوا ربكم');
  assert.deepEqual(statuses(r), ['correct', 'correct', 'correct', 'correct']);
  assert.equal(r.extras.length, 0);
});

test('basmala / isti\'adha before the ayah are extras and do not lower the score', () => {
  const r = alignRecitation('قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'بسم الله الرحمن الرحيم قل هو الله احد');
  assert.equal(r.score, 1);
  assert.deepEqual(r.extras, ['بسم', 'الله', 'الرحمن', 'الرحيم']);
});

test('swapped order is caught', () => {
  const r = alignRecitation('مَٰلِكِ يَوْمِ ٱلدِّينِ', 'يوم مالك الدين');
  assert.ok(r.score < 1, `score should drop, got ${r.score}`);
});

test('partial transcript leaves the rest pending, not missing', () => {
  const r = alignRecitation('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', 'الحمد لله', { partial: true });
  assert.deepEqual(statuses(r), ['correct', 'correct', 'pending', 'pending']);
  assert.equal(r.progress, 0.5);
  const done = alignRecitation('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', 'الحمد لله');
  assert.deepEqual(statuses(done), ['correct', 'correct', 'missing', 'missing']);
});

test('short words need an exact match', () => {
  const r = alignRecitation('لَمْ يَلِدْ وَلَمْ يُولَدْ', 'لن يلد ولم يولد');
  assert.deepEqual(statuses(r), ['wrong', 'correct', 'correct', 'correct']);
});

test('silence scores 0 with everything missing', () => {
  const r = alignRecitation('قُلْ هُوَ ٱللَّهُ أَحَدٌ', '');
  assert.equal(r.score, 0);
  assert.deepEqual(statuses(r), ['missing', 'missing', 'missing', 'missing']);
});

test('standalone waqf marks are not scored', () => {
  const r = alignRecitation('ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى', 'ذلك الكتاب لا ريب فيه هدى');
  assert.equal(r.total, 6);
  assert.equal(r.score, 1);
  assert.equal(r.words.filter(w => w.status === 'mark').length, 2);
});

test('contextual words are unique skeletons', () => {
  assert.deepEqual(contextualWords('ٱللَّهُ ٱلصَّمَدُ ٱللَّهُ'), ['الله', 'الصمد']);
});
