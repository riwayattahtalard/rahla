// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickNew } from '../season/pickNew.js';

const a = (id) => ({ id, title: `#${id}` });

test('first check: only the latest announcement, all marked seen', () => {
  assert.deepEqual(pickNew([a(3), a(1), a(2)], null), { show: [a(3)], lastId: 3 });
  assert.deepEqual(pickNew([], null), { show: [], lastId: 0 }, 'nothing yet: start from 0');
});

test('then every new one, in order, once', () => {
  assert.deepEqual(pickNew([a(5), a(4)], 3), { show: [a(4), a(5)], lastId: 5 });
  assert.deepEqual(pickNew([a(2)], 3), { show: [], lastId: 3 }, 'an old one is not shown again');
  assert.deepEqual(pickNew([], 3), { show: [], lastId: null }, 'nothing new: nothing to save');
});

test('bad answers are ignored', () => {
  assert.deepEqual(pickNew({ error: true }, 2), { show: [], lastId: null });
  assert.deepEqual(pickNew([{ id: 'x', title: 'y' }, { id: 7 }], 2), { show: [], lastId: null });
});
