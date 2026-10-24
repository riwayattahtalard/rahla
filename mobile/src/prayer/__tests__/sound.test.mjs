import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderSound, adhanIsFresh, ADHAN_CHANNEL, PRAYER_CHANNEL } from '../sound.js';

test('only the prayer-time reminder plays the adhan, unless the user chose a simple tone', () => {
  assert.deepEqual(reminderSound('adhan', 'adhan', 'android'), { sound: 'adhan.mp3', channelId: ADHAN_CHANNEL });
  assert.deepEqual(reminderSound('adhan', undefined, 'ios'), { sound: 'adhan_short.wav', channelId: ADHAN_CHANNEL });
  assert.deepEqual(reminderSound('adhan', 'default', 'android'), { sound: 'default', channelId: PRAYER_CHANNEL });
  for (const kind of ['before', 'jumuah', 'kahf']) {
    assert.deepEqual(reminderSound(kind, 'adhan', 'android'), { sound: 'default', channelId: PRAYER_CHANNEL });
  }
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
