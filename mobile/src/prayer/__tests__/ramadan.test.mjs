// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prayerSchedule, PRAYER_DAYS_RAMADAN } from '../schedule.js';
import { computePrayerTimes } from '../times.js';
import { nextGregorianFor } from '../hijri.js';

const tunis = { latitude: 36.8065, longitude: 10.1815, city: 'Tunis', country: 'Tunisia' };
const settings = { method: 'Tunisia', madhab: 'shafi', hijriStarts: [] };
const first = nextGregorianFor(9, 1, new Date(2027, 0, 1), 0); // 1 Ramadan 1448 (calculated)
const day = (n, h = 0) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + n, h);
const off = { jumuah: false, kahf: false };

test('in Ramadan: a suhoor reminder before Fajr and iftar instead of the Maghrib adhan', () => {
  const list = prayerSchedule(tunis, settings, day(0, 0), 1, off);
  const kinds = list.map((x) => x.kind);
  assert.deepEqual(kinds, ['suhoor', 'adhan', 'adhan', 'adhan', 'iftar', 'adhan']);
  const [fajr, , , maghrib] = computePrayerTimes(tunis, settings, day(0, 12)).filter((t) => !t.nonFard);
  const suhoor = list[0];
  assert.equal(fajr.at - suhoor.at, 30 * 60000, 'default: 30 min before Fajr');
  assert.equal(suhoor.ramadanDay, 1);
  assert.equal(list.find((x) => x.kind === 'iftar').at.getTime(), maghrib.at.getTime());
});

test('the suhoor lead time is a choice; off when Ramadan reminders are off', () => {
  const list = prayerSchedule(tunis, settings, day(0), 1, { ...off, suhoorBefore: 10 });
  const fajr = list.find((x) => x.key === 'fajr' && x.kind === 'adhan');
  assert.equal(fajr.at - list[0].at, 10 * 60000);
  const none = prayerSchedule(tunis, settings, day(0), 1, { ...off, ramadan: false });
  assert.equal(none.filter((x) => x.kind === 'suhoor' || x.kind === 'iftar').length, 0);
  assert.equal(none.filter((x) => x.key === 'maghrib').length, 1, 'the usual Maghrib reminder is back');
});

test('iftar stays (quietly) when Maghrib is silenced; odd nights are flagged', () => {
  const quiet = prayerSchedule(tunis, settings, day(0), 1, { ...off, prayers: { maghrib: false } });
  const iftar = quiet.find((x) => x.kind === 'iftar');
  assert.equal(iftar.quiet, true);
  const eve21 = prayerSchedule(tunis, settings, day(19), 1, off).find((x) => x.kind === 'iftar');
  assert.equal(eve21.ramadanDay, 20);
  assert.equal(eve21.oddNight, 21);
  const eve22 = prayerSchedule(tunis, settings, day(20), 1, off).find((x) => x.kind === 'iftar');
  assert.equal(eve22.oddNight, 0);
});

test('fewer days ahead in Ramadan (iOS keeps 64 notifications); nothing outside it', () => {
  const list = prayerSchedule(tunis, settings, day(3), undefined, off);
  const days = new Set(list.map((x) => x.at.toDateString()));
  assert.equal(days.size, PRAYER_DAYS_RAMADAN);
  assert.ok(list.length <= 60);
  const before = prayerSchedule(tunis, settings, day(-40), undefined, off);
  assert.equal(before.filter((x) => x.kind === 'suhoor').length, 0);
});

test('iftar rings the adhan; tapping suhoor/iftar opens the Ramadan screen', async () => {
  const { reminderSound, ADHAN_CHANNEL, PRAYER_CHANNEL } = await import('../sound.js');
  const { routeForNotification } = await import('../../notificationRoutes.js');
  assert.equal(reminderSound('iftar', 'adhan', 'android').channelId, ADHAN_CHANNEL);
  assert.equal(reminderSound('iftar', 'default', 'android').channelId, PRAYER_CHANNEL);
  assert.equal(reminderSound('suhoor', 'adhan', 'android').channelId, PRAYER_CHANNEL);
  assert.deepEqual(routeForNotification({ type: 'iftar' }), ['Ramadan']);
  assert.deepEqual(routeForNotification({ type: 'suhoor' }), ['Ramadan']);
});

test('the prayer widget shows the iftar while fasting, the end of suhoor before Fajr', async () => {
  const { prayerModel } = await import('../../widgets/model.js');
  const rows = computePrayerTimes(tunis, settings, day(2, 12)).filter((t) => !t.nonFard);
  const noon = prayerModel(tunis, settings, 'fr', day(2, 12));
  assert.equal(noon.name, 'Iftar');
  assert.equal(noon.time, rows.find((r) => r.key === 'maghrib').t);
  const night = prayerModel(tunis, settings, 'fr', new Date(rows[0].at.getTime() - 60 * 60000));
  assert.equal(night.name, 'Fin du suhoor');
  const outside = prayerModel(tunis, settings, 'fr', day(-40, 12));
  assert.notEqual(outside.name, 'Iftar');
});
