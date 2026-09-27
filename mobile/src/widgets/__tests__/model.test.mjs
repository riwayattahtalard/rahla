// Run: node --test src/widgets/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verseRefForDay, streakModel, prayerModel, verseModel, inText, dayKey, DAILY_VERSES } from '../model.js';

const tunis = { latitude: 36.8065, longitude: 10.1815, city: 'Tunis' };
const settings = { method: 'MuslimWorldLeague', madhab: 'shafi' };

test('verse of the day is stable within a day and changes the next day', () => {
  const morning = new Date(2026, 8, 27, 7), evening = new Date(2026, 8, 27, 22), tomorrow = new Date(2026, 8, 28, 7);
  assert.deepEqual(verseRefForDay(morning), verseRefForDay(evening));
  assert.notDeepEqual(verseRefForDay(morning), verseRefForDay(tomorrow));
  assert.equal(new Set(DAILY_VERSES.map(String)).size, DAILY_VERSES.length, 'no duplicate verse');
});

test('streak model: goal left, goal met, signed out', () => {
  const p = (xp, goal, streak) => ({ today_xp: xp, daily_goal: goal, streak: { current: streak } });
  const left = streakModel(p(5, 20, 3), 'fr');
  assert.equal(left.streak, 3);
  assert.equal(left.goalLabel, 'encore 15 XP');
  assert.equal(left.progress, 0.25);
  const done = streakModel(p(30, 20, 4), 'en');
  assert.ok(done.met && done.progress === 1 && done.goalLabel.startsWith('Goal reached'));
  assert.equal(streakModel(null, 'en').empty, true);
});

test('countdown text', () => {
  assert.equal(inText(45 * 60000, 'fr'), 'dans 45 min');
  assert.equal(inText(80 * 60000, 'en'), 'in 1 h 20');
  assert.equal(inText(-5000, 'en'), 'in 0 min');
});

test('prayer model: next prayer after noon is Asr (or Dhuhr), with the day listed', () => {
  const now = new Date(2026, 8, 27, 13, 0);
  const m = prayerModel(tunis, settings, 'fr', now);
  assert.ok(['Dhuhr', 'Asr'].includes(m.name), m.name);
  assert.equal(m.day.length, 5);
  assert.equal(m.day.filter((d) => d.next).length, 1);
  assert.ok(m.day.find((d) => d.key === 'fajr').passed);
  assert.match(m.time, /^\d\d:\d\d$/);
  assert.equal(m.city, 'Tunis');
});

test('after Isha the next prayer is tomorrow\'s Fajr', () => {
  const m = prayerModel(tunis, settings, 'en', new Date(2026, 8, 27, 23, 30));
  assert.equal(m.name, 'Fajr');
  assert.equal(m.day.filter((d) => d.next).length, 0);
});

test('verse model: saved verse, stale verse, none yet', () => {
  const now = new Date(2026, 8, 27, 9);
  const v = { text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا', ref: 'Ash-Sharh 94:5', translation: 'With hardship comes ease.', day: dayKey(now) };
  assert.equal(verseModel(v, 'en', now).stale, false);
  assert.equal(verseModel({ ...v, day: '2026-09-20' }, 'en', now).stale, true);
  assert.equal(verseModel(null, 'fr', now).empty, true);
});
