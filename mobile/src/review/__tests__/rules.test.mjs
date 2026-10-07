// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, recordDay, recordAsked, shouldAsk, MIN_DAYS_USED, MAX_ASKS } from '../rules.js';

const day = (n) => new Date(2026, 9, n, 12);

test('only after several days of use', () => {
  let s = emptyState();
  for (let d = 1; d < MIN_DAYS_USED; d++) s = recordDay(recordDay(s, day(d)), day(d)); // twice a day counts once
  assert.equal(s.days.length, MIN_DAYS_USED - 1);
  assert.equal(shouldAsk(s, day(10)), false);
  s = recordDay(s, day(10));
  assert.equal(shouldAsk(s, day(10)), true);
});

test('never twice within four months, at most three times', () => {
  let s = emptyState();
  for (let d = 1; d <= MIN_DAYS_USED; d++) s = recordDay(s, day(d));
  s = recordAsked(s, day(6));
  assert.equal(shouldAsk(s, day(20)), false);
  assert.equal(shouldAsk(s, new Date(2027, 2, 1)), true); // ~4.5 months later
  for (let i = 1; i < MAX_ASKS; i++) s = recordAsked(s, new Date(2027 + i, 0, 1));
  assert.equal(shouldAsk(s, new Date(2035, 0, 1)), false);
});
