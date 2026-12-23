import test from 'node:test';
import assert from 'node:assert/strict';
import { isOffline, noteServer, onOfflineChange } from '../status.js';

test('the banner follows the server, and only hears about changes', () => {
  const seen = [];
  const off = onOfflineChange((v) => seen.push(v));
  noteServer(true);
  noteServer(false);
  noteServer(false);
  assert.equal(isOffline(), true);
  noteServer(true);
  off();
  noteServer(false);
  assert.deepEqual(seen, [true, false]);
});
