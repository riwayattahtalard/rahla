// Run: node --test src/widgets/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verseRefForDay, streakModel, prayerModel, verseModel, verseForDay, missingSurahs, refreshTimes, DAILY_VERSES } from '../model.js';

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

// A week as the API gives it (Monday → Sunday), goal met on the given days.
const week = (...met) => ['07', '08', '09', '10', '11', '12', '13'].map((d) => ({ day: `2026-12-${d}`, met: met.includes(d) }));
const saved = (o) => ({ today: '2026-12-10', today_xp: 30, daily_goal: 20, streak: { current: 4, freezes: 0, week: week('08', '09', '10') }, ...o });

test('streak widget the next day, app not opened: goal back to zero, streak kept', () => {
  assert.ok(streakModel(saved(), 'en', new Date(2026, 11, 10, 22)).met);
  const next = streakModel(saved(), 'en', new Date(2026, 11, 11, 7));
  assert.equal(next.met, false);
  assert.equal(next.progress, 0);
  assert.equal(next.goalLabel, '20 XP to go');
  assert.equal(next.streak, 4);
});

test('streak widget after missed days: broken, unless freezes cover them', () => {
  const twoDaysLater = new Date(2026, 11, 12, 7); // the 11th was missed
  assert.equal(streakModel(saved(), 'en', twoDaysLater).streak, 0);
  const frozen = saved({ streak: { current: 4, freezes: 1, week: week('08', '09', '10') } });
  assert.equal(streakModel(frozen, 'en', twoDaysLater).streak, 4);
  // Goal not met on the saved day: the last goal day is the 9th.
  const unmet = saved({ today_xp: 5, streak: { current: 3, freezes: 0, week: week('08', '09') } });
  assert.equal(streakModel(unmet, 'en', new Date(2026, 11, 10, 22)).streak, 3);
  assert.equal(streakModel(unmet, 'en', new Date(2026, 11, 11, 7)).streak, 0);
});

test('refresh times: each prayer and midnight, in order, all ahead', () => {
  const now = new Date(2026, 8, 27, 13, 0);
  const times = refreshTimes(tunis, settings, now, 2);
  assert.ok(times.every((at, i) => at > now && (!i || at > times[i - 1])));
  assert.ok(times.some((at) => at.getTime() === new Date(2026, 8, 28, 0, 0, 1).getTime()), 'midnight');
  // At each of them the widget shows another prayer, or another day.
  for (const at of times.filter((x) => x.getHours() !== 0)) {
    const before = prayerModel(tunis, settings, 'en', new Date(at.getTime() - 2000));
    assert.notEqual(prayerModel(tunis, settings, 'en', at).name, before.name);
  }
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

test('verse model: saved verse, none yet', () => {
  assert.equal(verseModel({ text: 'x', ref: '94:5', translation: 'y' }, 'en').empty, false);
  assert.equal(verseModel(null, 'fr').empty, true);
});

test('the saved rotation gives each day its verse without the app', () => {
  const byKey = Object.fromEntries(DAILY_VERSES.map(([s, a]) => [`${s}:${a}`, { text: `${s}:${a}` }]));
  for (let d = 0; d < 60; d++) {
    const day = new Date(2026, 11, 13 + d, 0, 0, 1);
    const { surah, ayah } = verseRefForDay(day);
    assert.equal(verseForDay({ verses: { lang: 'en', byKey } }, day).text, `${surah}:${ayah}`);
  }
  assert.deepEqual(missingSurahs({ lang: 'en', byKey }, 'en'), []);
  assert.ok(missingSurahs({ lang: 'en', byKey }, 'fr').length > 20, 'another language: fetched again');
  const last = { text: 'last' };
  assert.equal(verseForDay({ verse: last }), last);
});
