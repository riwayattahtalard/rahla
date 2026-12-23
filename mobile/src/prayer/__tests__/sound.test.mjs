import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderSound, adhanIsFresh, ADHAN_CHANNEL, ADHAN_FAJR_CHANNEL, PRAYER_CHANNEL } from '../sound.js';

test('only the prayer-time reminder plays the adhan, unless the user chose a simple tone', () => {
  assert.deepEqual(reminderSound('adhan', 'adhan', 'android'), { sound: 'adhan.mp3', channelId: ADHAN_CHANNEL });
  assert.deepEqual(reminderSound('adhan', undefined, 'ios'), { sound: 'adhan_short.wav', channelId: ADHAN_CHANNEL });
  assert.deepEqual(reminderSound('adhan', 'default', 'android'), { sound: 'default', channelId: PRAYER_CHANNEL });
  for (const kind of ['before', 'jumuah', 'kahf']) {
    assert.deepEqual(reminderSound(kind, 'adhan', 'android'), { sound: 'default', channelId: PRAYER_CHANNEL });
  }
});

test('Fajr has its own adhan (« prayer is better than sleep »); iftar keeps the Maghrib one', () => {
  assert.deepEqual(reminderSound('adhan', 'adhan', 'android', 'fajr'), { sound: 'adhan_fajr.mp3', channelId: ADHAN_FAJR_CHANNEL });
  assert.deepEqual(reminderSound('adhan', 'adhan', 'ios', 'fajr'), { sound: 'adhan_fajr_short.wav', channelId: ADHAN_FAJR_CHANNEL });
  assert.equal(reminderSound('adhan', 'adhan', 'android', 'dhuhr').channelId, ADHAN_CHANNEL);
  assert.equal(reminderSound('iftar', 'adhan', 'android', 'maghrib').sound, 'adhan.mp3');
  assert.deepEqual(reminderSound('suhoor', 'adhan', 'android', 'fajr'), { sound: 'default', channelId: PRAYER_CHANNEL });
  assert.deepEqual(reminderSound('adhan', 'default', 'android', 'fajr'), { sound: 'default', channelId: PRAYER_CHANNEL });
});

test('the adhan card is only offered just after the prayer time', () => {
  const at = '2026-10-24T12:30:00.000Z';
  assert.equal(adhanIsFresh(at, new Date('2026-10-24T12:31:00Z')), true);
  assert.equal(adhanIsFresh(at, new Date('2026-10-24T12:59:00Z')), true);
  assert.equal(adhanIsFresh(at, new Date('2026-10-24T13:01:00Z')), false);
  assert.equal(adhanIsFresh(at, new Date('2026-10-24T12:00:00Z')), false);
  assert.equal(adhanIsFresh(undefined), false);
  assert.equal(adhanIsFresh('nope'), false);
});
