// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePrayerTimes, nextPrayer, DEFAULT_PLACE } from '../times.js';
import { tabularHijri, toHijri, formatHijri } from '../hijri.js';

const mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

test('prayer times come out in order for Tunis', () => {
  process.env.TZ = 'Africa/Tunis';
  const rows = computePrayerTimes(DEFAULT_PLACE, {}, new Date(2026, 8, 26, 12));
  const order = rows.map(r => mins(r.t));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], `${rows[i].en} after ${rows[i - 1].en}`);
  const dhuhr = rows.find(r => r.key === 'dhuhr');
  // Solar noon in Tunis late September is ~12:20 local time.
  assert.ok(Math.abs(mins(dhuhr.t) - mins('12:20')) <= 10, `dhuhr ${dhuhr.t}`);
});

test('hanafi Asr is later than shafi Asr', () => {
  const d = new Date(2026, 8, 26, 12);
  const shafi = computePrayerTimes(DEFAULT_PLACE, { madhab: 'shafi' }, d).find(r => r.key === 'asr');
  const hanafi = computePrayerTimes(DEFAULT_PLACE, { madhab: 'hanafi' }, d).find(r => r.key === 'asr');
  assert.ok(hanafi.at > shafi.at);
});

test('after Isha the next prayer is tomorrow Fajr', () => {
  const late = new Date(2026, 8, 26, 23, 50);
  const n = nextPrayer(DEFAULT_PLACE, {}, late);
  assert.equal(n.key, 'fajr');
  assert.ok(n.at > late);
});

test('high latitude (Oslo, June) still yields Fajr and Isha', () => {
  const oslo = { latitude: 59.91, longitude: 10.75 };
  const rows = computePrayerTimes(oslo, {}, new Date(2026, 5, 21, 12));
  for (const r of rows) assert.match(r.t, /^\d\d:\d\d$/);
});

test('tabular hijri matches known dates (±1 day)', () => {
  // 1 Ramadan 1447 ≈ 18-19 Feb 2026; 1 Muharram 1448 ≈ 16-17 Jun 2026
  const r = tabularHijri(new Date(2026, 1, 19));
  assert.equal(r.year, 1447); assert.equal(r.month, 9); assert.ok(r.day <= 2);
  const m = tabularHijri(new Date(2026, 5, 17));
  assert.equal(m.year, 1448); assert.equal(m.month, 1); assert.ok(m.day <= 2);
});

test('adjustment shifts the day and formatting is localized', () => {
  const d = new Date(2026, 8, 26);
  const a = toHijri(d, 0), b = toHijri(d, 1);
  assert.notDeepEqual(a, b);
  assert.match(formatHijri({ year: 1448, month: 9, day: 1 }, 'fr'), /^1 Ramadan 1448 AH$/);
  assert.match(formatHijri({ year: 1448, month: 9, day: 1 }, 'ar'), /رمضان/);
});

import { upcomingEvents, nextGregorianFor, hijriMonthDays } from '../hijri.js';

test('events are upcoming, ordered, and Eid al-Adha follows Arafah by one day', () => {
  const from = new Date(2026, 8, 26);
  const ev = upcomingEvents(from);
  assert.equal(ev.length, 7);
  for (let i = 1; i < ev.length; i++) assert.ok(ev[i].date >= ev[i - 1].date);
  assert.ok(ev.every(e => e.inDays >= 0 && e.inDays < 400));
  const arafah = ev.find(e => e.key === 'day_of_arafah'), adha = ev.find(e => e.key === 'eid_al_adha');
  assert.equal((adha.date - arafah.date) / 86400000, 1);
});

test('Ramadan 1448 starts around early February 2027', () => {
  const d = nextGregorianFor(9, 1, new Date(2026, 8, 26));
  assert.equal(d.getFullYear(), 2027);
  assert.ok(d.getMonth() === 1 || (d.getMonth() === 0 && d.getDate() >= 30), d.toDateString());
});

test('a hijri month has 29 or 30 consecutive days', () => {
  const m = hijriMonthDays(new Date(2026, 8, 26));
  assert.ok(m.days.length === 29 || m.days.length === 30);
  m.days.forEach((d, i) => assert.equal(d.hijriDay, i + 1));
});
