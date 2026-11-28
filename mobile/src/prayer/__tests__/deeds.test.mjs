// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggleDeed, hasDeed, prayedCount, prayerStreak, lastWeek, PRAYER_KEYS, dayId } from '../deeds.js';
import { qadaOwed, missedInYear } from '../qada.js';

const d = (n) => new Date(2027, 1, 10 + n, 12);
const allFive = (log, date) => PRAYER_KEYS.reduce((l, k) => toggleDeed(l, date, k), log);

test('a deed is a bit per day: toggled on and off', () => {
  let log = toggleDeed({}, d(0), 'fajr');
  assert.equal(hasDeed(log, d(0), 'fajr'), true);
  assert.equal(hasDeed(log, d(0), 'isha'), false);
  log = toggleDeed(log, d(0), 'tarawih');
  assert.equal(prayedCount(log, d(0)), 1, 'tarawih is not one of the five');
  log = toggleDeed(toggleDeed(log, d(0), 'fajr'), d(0), 'tarawih');
  assert.deepEqual(log, {}, 'an empty day is dropped');
});

test('old days are dropped', () => {
  let log = toggleDeed({}, d(-200), 'fajr', d(-200));
  log = toggleDeed(log, d(0), 'fajr', d(0));
  assert.deepEqual(Object.keys(log), [dayId(d(0))]);
});

test('streak: full days in a row, today counted once complete, excused days skipped', () => {
  let log = {};
  for (const n of [-3, -2, -1]) log = allFive(log, d(n));
  assert.equal(prayerStreak(log, d(0)), 3, 'today not finished yet: still 3');
  log = allFive(log, d(0));
  assert.equal(prayerStreak(log, d(0)), 4);
  log = toggleDeed(log, d(-2), 'fajr'); // a missed prayer two days ago
  assert.equal(prayerStreak(log, d(0)), 2);
  log = toggleDeed(toggleDeed(log, d(-2), 'fajr'), d(-2), 'excused');
  assert.equal(prayerStreak(log, d(0)), 3, 'an excused day pauses the streak');
  const week = lastWeek(log, d(0));
  assert.equal(week.length, 7);
  assert.equal(week[6].prayed, 5);
});

test('qada: missed Ramadan days minus the fasts made up', () => {
  const missed = { '1448-9-3': 'illness', '1448-9-4': 'menses', '1448-10-2': 'other', '1447-9-30': 'travel' };
  assert.equal(qadaOwed(missed, []), 3, 'only Ramadan days count');
  assert.equal(qadaOwed(missed, ['2027-04-01']), 2);
  assert.equal(qadaOwed(missed, ['a', 'b', 'c', 'd']), 0);
  assert.equal(missedInYear(missed, 1448), 2);
});
