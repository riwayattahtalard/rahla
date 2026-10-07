// Run: node --test src/quran/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRepeatPlan, nextRepeatStep, segmentAt, startCursor } from '../repeat.js';

const v = (a, start, end) => ({ surah_number: 2, number_in_surah: a, audio_timestamp_start: start, audio_timestamp_end: end });
const verses = [v(1, 0, 1000), v(2, 1000, 2500), v(3, 2500, 4000)];

test('plan: segments with the reciter offset, verses without timings skipped', () => {
  const plan = buildRepeatPlan([...verses, { surah_number: 2, number_in_surah: 4 }], { each: 2, times: 3 }, 500);
  assert.deepEqual(plan.segments.map((s) => [s.key, s.startMs, s.endMs]), [['2:1', 500, 1500], ['2:2', 1500, 3000], ['2:3', 3000, 4500]]);
  assert.equal(plan.each, 2);
  assert.equal(plan.times, 3);
  assert.equal(buildRepeatPlan([{ surah_number: 2, number_in_surah: 1 }]), null);
});

test('each verse is heard `each` times, then the next follows without a seek', () => {
  const plan = buildRepeatPlan(verses, { each: 2, times: 1 });
  let step = nextRepeatStep(plan, startCursor());
  assert.deepEqual(step, { action: 'seek', toMs: 0, cursor: { seg: 0, count: 1, round: 0 } });
  step = nextRepeatStep(plan, step.cursor);
  assert.deepEqual(step, { action: 'continue', cursor: { seg: 1, count: 0, round: 0 } });
});

test('a gap between verses is jumped with a seek', () => {
  const plan = buildRepeatPlan([v(1, 0, 1000), v(2, 1800, 2500)], { each: 1, times: 1 });
  assert.deepEqual(nextRepeatStep(plan, startCursor()), { action: 'seek', toMs: 1800, cursor: { seg: 1, count: 0, round: 0 } });
});

test('the passage starts over `times` times, then stops; 0 means until stopped', () => {
  const plan = buildRepeatPlan(verses, { each: 1, times: 2 });
  const end = { seg: 2, count: 0, round: 0 };
  assert.deepEqual(nextRepeatStep(plan, end), { action: 'seek', toMs: 0, cursor: { seg: 0, count: 0, round: 1 } });
  assert.deepEqual(nextRepeatStep(plan, { ...end, round: 1 }), { action: 'stop' });
  const endless = buildRepeatPlan(verses, { each: 1, times: 0 });
  assert.equal(nextRepeatStep(endless, { ...end, round: 99 }).action, 'seek');
});

test('segmentAt finds the verse being heard, -1 outside the passage', () => {
  const plan = buildRepeatPlan(verses.slice(1), { each: 1, times: 1 });
  assert.equal(segmentAt(plan, 1200), 0);
  assert.equal(segmentAt(plan, 3000), 1);
  assert.equal(segmentAt(plan, 4800), 1); // just past the end: still the last verse
  assert.equal(segmentAt(plan, 9000), -1);
  assert.equal(segmentAt(plan, -1000), -1);
});
