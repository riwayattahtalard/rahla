import test from 'node:test';
import assert from 'node:assert/strict';
import { offlineSessionResult } from '../offlineResult.js';

const ayahs = (...scores) => scores.map((score, i) => ({ surah_number: 1, ayah_number: i + 1, score }));

test('the score is the mean of the ayahs; a lesson passes at its own pass score', () => {
  const r = offlineSessionResult({ mode: 'memory', ayahs: ayahs(1, 0.7) }, { pass_score: 0.8 });
  assert.equal(r.score, 0.85);
  assert.equal(r.passed, true);
  assert.equal(r.lesson_completed, true, 'mastered: passed from memory');
  assert.equal(r.queued, true);
  assert.deepEqual(r.next_reviews, []);
});

test('reading passes without mastering; a challenge needs 85 %, a review 80 %', () => {
  assert.equal(offlineSessionResult({ mode: 'read', ayahs: ayahs(0.9) }, { pass_score: 0.8 }).lesson_completed, false);
  assert.equal(offlineSessionResult({ mode: 'challenge', ayahs: ayahs(0.84) }, null).passed, false);
  assert.equal(offlineSessionResult({ mode: 'review', ayahs: ayahs(0.8) }, null).passed, true);
  assert.equal(offlineSessionResult({ mode: 'review', ayahs: [] }, null).score, 0);
});
