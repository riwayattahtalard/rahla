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
  assert.deepEqual(m.day.filter((d) => d.next).map((d) => d.key), ['fajr'], 'tomorrow\'s Fajr is highlighted');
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

test('the widgets are redrawn at the next prayer, at midnight, or on a countdown tick', async () => {
  const { nextWidgetRefresh } = await import('../model.js');
  const { computePrayerTimes } = await import('../../prayer/times.js');
  const day = new Date(2026, 10, 29, 12);
  const rows = computePrayerTimes(tunis, settings, day).filter((p) => !p.nonFard);
  const dhuhr = rows.find((p) => p.key === 'dhuhr').at;

  // Ten minutes before Dhuhr: redraw just after it (sooner than a tick).
  let r = nextWidgetRefresh(tunis, settings, new Date(dhuhr.getTime() - 4 * 60000));
  assert.equal(r.only, 'QuranPrayer');
  assert.equal(r.at.getTime(), dhuhr.getTime() + 5000);

  // Far from any prayer: a 15-minute tick for the countdown.
  const afterDhuhr = new Date(dhuhr.getTime() + 60000);
  r = nextWidgetRefresh(tunis, settings, afterDhuhr);
  assert.equal(r.at - afterDhuhr, 15 * 60000);

  // Late at night (after Isha): midnight for every widget.
  r = nextWidgetRefresh(tunis, settings, new Date(2026, 10, 29, 23, 58));
  assert.equal(r.only, null);
  assert.equal(r.at.getDate(), 30);
  assert.equal(r.at.getHours(), 0);
});

test('stale widget data: a verse of another day, progress older than 30 min or from yesterday', async () => {
  const { staleParts } = await import('../refresh.js');
  const now = new Date(2026, 10, 29, 9, 0);
  const today = dayKey(now);
  assert.deepEqual(staleParts({ verse: { day: today }, progress: { streak: {} }, progressAt: now - 60000 }, now), { verse: false, progress: false });
  assert.equal(staleParts({ verse: { day: '2026-11-28' } }, now).verse, true);
  assert.equal(staleParts({ verse: { day: today }, verseLang: 'en', lang: 'fr' }, now).verse, true, 'language changed');
  assert.equal(staleParts({ progress: { streak: {} }, progressAt: now - 31 * 60000 }, now).progress, true);
  assert.equal(staleParts({ progress: { streak: {} }, progressAt: new Date(2026, 10, 28, 23, 50).getTime() }, new Date(2026, 10, 29, 0, 5)).progress, true, 'a new day');
  assert.equal(staleParts({ progress: null }, now).progress, false, 'signed out: leave it');
});

test('after Isha, tomorrow\'s Fajr is the highlighted row', async () => {
  const { prayerModel } = await import('../model.js');
  const m = prayerModel(tunis, settings, 'en', new Date(2026, 10, 29, 23, 0));
  const fajr = m.day.find((p) => p.key === 'fajr');
  assert.equal(fajr.next, true);
  assert.equal(fajr.passed, false);
  assert.equal(m.day.filter((p) => p.next).length, 1);
  const noon = prayerModel(tunis, settings, 'en', new Date(2026, 10, 29, 13, 0));
  assert.equal(noon.day.find((p) => p.next).key, 'asr');
});
