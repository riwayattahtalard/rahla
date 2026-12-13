// Run: node --test src/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backgroundHelp } from '../utils/backgroundWork.js';

test('battery settings are offered only on phones that stop closed apps', () => {
  assert.deepEqual(backgroundHelp({ manufacturer: 'Xiaomi', batteryUnrestricted: false }), { autostart: true, battery: true });
  assert.deepEqual(backgroundHelp({ manufacturer: 'Xiaomi', batteryUnrestricted: true }), { autostart: true, battery: false });
  assert.deepEqual(backgroundHelp({ manufacturer: 'samsung', batteryUnrestricted: false }), { autostart: false, battery: true });
  assert.equal(backgroundHelp({ manufacturer: 'samsung', batteryUnrestricted: true }), null);
  assert.equal(backgroundHelp({ manufacturer: 'Google', batteryUnrestricted: false }), null);
  assert.equal(backgroundHelp(null), null);
});
