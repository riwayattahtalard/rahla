import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passageTimeline, ayahAt } from '../timeline.js';

const ayahs = [
  { audio_timestamp_start: 1000, audio_timestamp_end: 4000 },
  { audio_timestamp_start: null, audio_timestamp_end: null },
  { audio_timestamp_start: 4000, audio_timestamp_end: 9000 },
];

test('untimed verses are skipped and the offset applied', () => {
  assert.deepEqual(passageTimeline(ayahs, 250), [
    { index: 0, start: 1250, end: 4250 },
    { index: 2, start: 4250, end: 9250 },
  ]);
  assert.deepEqual(passageTimeline(null), []);
  assert.deepEqual(passageTimeline([{ audio_timestamp_start: 500, audio_timestamp_end: 900 }], -800), [{ index: 0, start: 0, end: 100 }]);
});

test('the verse being recited follows the position', () => {
  const tl = passageTimeline(ayahs);
  assert.equal(ayahAt(tl, 0), -1);
  assert.equal(ayahAt(tl, 1000), 0);
  assert.equal(ayahAt(tl, 3999), 0);
  assert.equal(ayahAt(tl, 4000), 2);
  assert.equal(ayahAt(tl, 20000), 2);
  assert.equal(ayahAt([], 5), -1);
});
