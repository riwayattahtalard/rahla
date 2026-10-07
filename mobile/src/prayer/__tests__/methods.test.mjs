// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countryCodeOf, methodForCountry, madhabForCountry, resolveSettings } from '../methods.js';
import { computePrayerTimes, DEFAULT_SETTINGS, DEFAULT_PLACE } from '../times.js';
import { prayerSchedule, PRAYER_DAYS, PRAYER_DAYS_WITH_BEFORE } from '../schedule.js';

const mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

test('country of a place: ISO code first, else its name in en/fr/ar', () => {
  assert.equal(countryCodeOf({ countryCode: 'tn' }), 'TN');
  assert.equal(countryCodeOf({ country: 'Tunisia' }), 'TN');
  assert.equal(countryCodeOf({ country: ' Maroc ' }), 'MA');
  assert.equal(countryCodeOf({ country: 'الجزائر' }), 'DZ');
  assert.equal(countryCodeOf({ country: 'Atlantis' }), null);
  assert.equal(countryCodeOf(null), null);
});

test('default method and Asr school by country', () => {
  assert.equal(methodForCountry('TN'), 'Tunisia');
  assert.equal(methodForCountry('FR'), 'France');
  assert.equal(methodForCountry('SA'), 'UmmAlQura');
  assert.equal(methodForCountry(null), 'MuslimWorldLeague');
  assert.equal(madhabForCountry('PK'), 'hanafi');
  assert.equal(madhabForCountry('TN'), 'shafi');
});

test('the method follows the country until the user picks one', () => {
  const paris = { country: 'France' };
  assert.equal(resolveSettings(null, paris, DEFAULT_SETTINGS).method, 'France');
  // Saved before automatic methods existed: no source, so automatic.
  assert.equal(resolveSettings({ method: 'MuslimWorldLeague' }, paris, DEFAULT_SETTINGS).method, 'France');
  const chosen = resolveSettings({ method: 'Egyptian', methodSource: 'user' }, paris, DEFAULT_SETTINGS);
  assert.equal(chosen.method, 'Egyptian');
  assert.equal(resolveSettings({ madhab: 'hanafi', madhabSource: 'user' }, paris, DEFAULT_SETTINGS).madhab, 'hanafi');
});

test('custom-angle methods: a lower Fajr angle (France 12°) gives a later Fajr than Tunisia (18°)', () => {
  process.env.TZ = 'Africa/Tunis';
  const day = new Date(2026, 5, 21, 12);
  const fajr = (method) => computePrayerTimes(DEFAULT_PLACE, { method }, day).find((p) => p.key === 'fajr').t;
  assert.ok(mins(fajr('France')) > mins(fajr('Tunisia')) + 20, `${fajr('France')} vs ${fajr('Tunisia')}`);
});

test('per-prayer adjustments move only that prayer', () => {
  process.env.TZ = 'Africa/Tunis';
  const day = new Date(2026, 8, 26, 12);
  const base = computePrayerTimes(DEFAULT_PLACE, {}, day);
  const moved = computePrayerTimes(DEFAULT_PLACE, { adjustments: { maghrib: 3 } }, day);
  const at = (rows, k) => mins(rows.find((p) => p.key === k).t);
  assert.equal(at(moved, 'maghrib') - at(base, 'maghrib'), 3);
  assert.equal(at(moved, 'isha'), at(base, 'isha'));
});

test('schedule: each day computed for its own date, past prayers skipped, ids unique', () => {
  process.env.TZ = 'Europe/Paris';
  const paris = { latitude: 48.8566, longitude: 2.3522, country: 'France' };
  // 14:30 on the Saturday before the clocks go back (25 Oct 2026): Dhuhr (~13:45) is past.
  const now = new Date(2026, 9, 24, 14, 30);
  const list = prayerSchedule(paris, { method: 'France' }, now, undefined, { jumuah: false, kahf: false });
  assert.equal(list.length, PRAYER_DAYS * 5 - 2); // today's Fajr and Dhuhr are past
  assert.ok(list.every((p) => p.at > now));
  assert.equal(new Set(list.map((p) => p.id)).size, list.length);
  // The clock change: Maghrib on Sunday is about an hour earlier on the clock than on Saturday.
  const maghrib = (id) => list.find((p) => p.id === id).at;
  const sat = maghrib('prayer-maghrib-2026-10-24');
  const sun = maghrib('prayer-maghrib-2026-10-25');
  const clock = (d) => d.getHours() * 60 + d.getMinutes();
  assert.ok(clock(sat) - clock(sun) > 55, `${sat.toTimeString()} → ${sun.toTimeString()}`);
});

test('schedule: a prayer can be silenced, and a reminder comes before each prayer', () => {
  process.env.TZ = 'Africa/Tunis';
  const tunis = { latitude: 36.8065, longitude: 10.1815, country: 'Tunisia' };
  const now = new Date(2026, 9, 6, 0, 30); // a Tuesday, before Fajr
  const list = prayerSchedule(tunis, {}, now, undefined, { prayers: { fajr: false }, before: 15, jumuah: false, kahf: false });
  // Fewer days with reminders before: 4 prayers × (adhan + before) a day.
  assert.equal(list.length, PRAYER_DAYS_WITH_BEFORE * 4 * 2);
  assert.ok(!list.some((x) => x.key === 'fajr'));
  const adhan = list.find((x) => x.id === 'prayer-asr-2026-10-06');
  const early = list.find((x) => x.id === 'prayer-before-asr-2026-10-06');
  assert.equal(adhan.at - early.at, 15 * 60000);
  assert.equal(early.minutes, 15);
  // In time order.
  assert.ok(list.every((x, i) => i === 0 || list[i - 1].at <= x.at));
});

test("schedule: Friday brings Jumu'a an hour before Dhuhr and Al-Kahf in the morning", () => {
  process.env.TZ = 'Africa/Tunis';
  const tunis = { latitude: 36.8065, longitude: 10.1815, country: 'Tunisia' };
  const now = new Date(2026, 9, 8, 22, 0); // Thursday evening
  const list = prayerSchedule(tunis, {}, now, 2);
  const friday = list.filter((x) => x.id.endsWith('2026-10-09'));
  const jumuah = friday.find((x) => x.kind === 'jumuah');
  const dhuhr = friday.find((x) => x.id === 'prayer-dhuhr-2026-10-09');
  assert.equal(dhuhr.en, "Jumu'ah"); // Friday's Dhuhr is called Jumu'a
  assert.equal(dhuhr.at - jumuah.at, 60 * 60000);
  const kahf = friday.find((x) => x.kind === 'kahf');
  assert.equal(kahf.at.getHours(), 10);
  // Turned off: neither.
  const off = prayerSchedule(tunis, {}, now, 2, { jumuah: false, kahf: false });
  assert.ok(!off.some((x) => x.kind === 'jumuah' || x.kind === 'kahf'));
  // Silencing Dhuhr keeps the Jumu'a reminder.
  const noDhuhr = prayerSchedule(tunis, {}, now, 2, { prayers: { dhuhr: false } });
  assert.ok(noDhuhr.some((x) => x.kind === 'jumuah'));
  assert.ok(!noDhuhr.some((x) => x.kind === 'adhan' && x.key === 'dhuhr'));
});
