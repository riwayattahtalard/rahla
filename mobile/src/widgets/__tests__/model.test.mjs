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
  assert.deepEqual(m.day.filter((d) => d.next).map((d) => d.key), ['fajr'], 'tomorrow\'s Fajr is highlighted');
});

test('verse model: saved verse, stale verse, none yet', () => {
  const now = new Date(2026, 8, 27, 9);
  const v = { text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا', ref: 'Ash-Sharh 94:5', translation: 'With hardship comes ease.', day: dayKey(now) };
  assert.equal(verseModel(v, 'en', now).stale, false);
  assert.equal(verseModel({ ...v, day: '2026-09-20' }, 'en', now).stale, true);
  assert.equal(verseModel(null, 'fr', now).empty, true);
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
