import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../session.js';

const memoryStorage = (init = {}) => {
  const data = new Map(Object.entries(init));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    keys: () => [...data.keys()],
  };
};

test('the access token stays in memory, the refresh token in the tab storage', () => {
  const tab = memoryStorage();
  const s = createSession(tab, memoryStorage());
  s.save({ access_token: 'A', refresh_token: 'R' });
  assert.equal(s.accessToken(), 'A');
  assert.equal(s.refreshToken(), 'R');
  assert.deepEqual(tab.keys(), ['admin_refresh_token']);
});

test('after a reload only the refresh token is left, and the session is still active', () => {
  const tab = memoryStorage({ admin_refresh_token: 'R' });
  const s = createSession(tab, memoryStorage());
  assert.equal(s.accessToken(), null);
  assert.equal(s.active(), true);
});

test('tokens left in localStorage by older versions are removed', () => {
  const legacy = memoryStorage({ admin_token: 'old', admin_refresh_token: 'old', theme: 'dark' });
  createSession(memoryStorage(), legacy);
  assert.deepEqual(legacy.keys(), ['theme']);
});

test('clear ends the session', () => {
  const s = createSession(memoryStorage(), memoryStorage());
  s.save({ access_token: 'A', refresh_token: 'R' });
  s.clear();
  assert.equal(s.active(), false);
});

test('a blocked storage does not throw', () => {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const s = createSession(blocked, blocked);
  s.save({ access_token: 'A', refresh_token: 'R' });
  assert.equal(s.accessToken(), 'A');
  assert.equal(s.refreshToken(), null);
  s.clear();
});
