import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox, verdictFor, isUnreachable, newRequestId } from '../outbox.js';

const memory = (init = []) => {
  let saved = init;
  return { load: async () => saved, save: async (v) => { saved = [...v]; }, peek: () => saved };
};

test('verdicts: done, retry later, or drop for good', () => {
  assert.equal(verdictFor(200), 'done');
  assert.equal(verdictFor(204), 'done');
  for (const s of [undefined, 0, 500, 502, 401, 408, 409, 429]) assert.equal(verdictFor(s), 'retry', String(s));
  for (const s of [400, 403, 404, 422]) assert.equal(verdictFor(s), 'drop', String(s));
  assert.ok(isUnreachable({}) && isUnreachable({ status: 503 }) && !isUnreachable({ status: 400 }));
});

test('requests keep their order, their id and the time they were made', async () => {
  const store = memory();
  const sent = [];
  let t = 0;
  const box = createOutbox({ store, send: async (i) => { sent.push(i); return 'done'; }, now: () => new Date(Date.UTC(2026, 11, 21, 8, 0, t++)) });
  await box.add({ method: 'POST', path: '/a', body: { x: 1 } });
  await box.add({ method: 'PUT', path: '/b', id: 'kept-id' });
  assert.equal(store.peek().length, 2, 'saved on the phone at once');
  assert.equal(await box.flush(), 0);
  assert.deepEqual(sent.map((i) => i.path), ['/a', '/b']);
  assert.equal(sent[1].id, 'kept-id');
  assert.equal(sent[0].at, '2026-12-21T08:00:00.000Z');
  assert.equal(store.peek().length, 0);
});

test('the first request that must wait stops the flush; the rest stays, in order', async () => {
  const store = memory();
  const answers = ['done', 'retry'];
  const box = createOutbox({ store, send: async () => answers.shift() || 'done' });
  for (const p of ['/1', '/2', '/3']) await box.add({ method: 'POST', path: p });
  assert.equal(await box.flush(), 2);
  assert.deepEqual(store.peek().map((i) => i.path), ['/2', '/3']);
  assert.equal(await box.flush(), 0);
});

test('a refused request is dropped, a thrown error waits', async () => {
  const box = createOutbox({ store: memory(), send: async (i) => { if (i.path === '/boom') throw new Error('x'); return 'drop'; } });
  await box.add({ method: 'POST', path: '/bad' });
  await box.add({ method: 'POST', path: '/boom' });
  assert.equal(await box.flush(), 1);
});

test('the queue survives a restart, and flushes never overlap', async () => {
  const store = memory([{ id: 'old', method: 'POST', path: '/old', body: null, at: 'x' }]);
  let running = 0;
  let max = 0;
  const box = createOutbox({ store, send: async () => { running++; max = Math.max(max, running); await new Promise((r) => setTimeout(r, 5)); running--; return 'done'; } });
  const counts = [];
  box.onChange((n) => counts.push(n));
  await Promise.all([box.flush(), box.flush()]);
  assert.equal(max, 1);
  assert.deepEqual(counts, [0]);
  assert.notEqual(newRequestId(), newRequestId());
});

test('a position saved again replaces the one waiting, in place', async () => {
  const store = memory();
  const box = createOutbox({ store, send: async () => 'done' });
  await box.add({ method: 'POST', path: '/quran/progress', body: { ayah: 1 }, coalesce: 'quran-progress' });
  await box.add({ method: 'POST', path: '/azkar/complete' });
  await box.add({ method: 'POST', path: '/quran/progress', body: { ayah: 9 }, coalesce: 'quran-progress' });
  assert.deepEqual(store.peek().map((i) => [i.path, i.body]), [['/quran/progress', { ayah: 9 }], ['/azkar/complete', null]]);
});
