// Run: node --test src/widgets/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMergeQueue } from '../mergeQueue.js';

// A slow store, like the phone's file system: reads and writes take time.
function slowStore() {
  let doc = {};
  const wait = () => new Promise((r) => setTimeout(r, Math.random() * 10));
  return {
    read: async () => { await wait(); return { ...doc }; },
    write: async (d) => { await wait(); doc = d; },
    get: () => doc,
  };
}

test('concurrent patches all survive', async () => {
  const store = slowStore();
  const merge = createMergeQueue(store.read, store.write);
  await Promise.all([merge({ progress: 1 }), merge({ lang: 'fr' }), merge({ verse: 'v' })]);
  assert.equal(store.get().progress, 1);
  assert.equal(store.get().lang, 'fr');
  assert.equal(store.get().verse, 'v');
});

test('a failing write does not block the following ones', async () => {
  let fail = true;
  const store = slowStore();
  const merge = createMergeQueue(store.read, async (d) => {
    if (fail) { fail = false; throw new Error('disk'); }
    return store.write(d);
  });
  await assert.rejects(merge({ a: 1 }));
  await merge({ b: 2 });
  assert.equal(store.get().b, 2);
});
