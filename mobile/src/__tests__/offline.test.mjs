// Run: node --test src/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readThrough, isCacheable, cacheKey } from '../offline.js';

const memory = () => {
  const m = new Map();
  return { read: (k) => m.get(k), write: (k, v) => { m.set(k, v); }, size: () => m.size };
};
const offline = () => { throw new TypeError('Network request failed'); };
const httpError = (status) => () => { const e = new Error('x'); e.status = status; throw e; };

test('only read-only, shareable data is cacheable', () => {
  for (const p of ['/quran/surahs', '/quran/surahs/2?lang=fr&reciter_id=1', '/azkar', '/learn/path', '/kids/curriculum', '/quran/words/1/2', '/stories?lang=fr', '/stories/yusuf?lang=en&reciter_id=1']) {
    assert.ok(isCacheable(p), p);
  }
  for (const p of ['/progress', '/goals', '/kids', '/kids/3/progress', '/learn/review', '/analytics/journey']) {
    assert.ok(!isCacheable(p), p);
  }
});

test('keys are stable, distinct and file-safe', () => {
  assert.equal(cacheKey('/quran/surahs/2?lang=fr'), cacheKey('/quran/surahs/2?lang=fr'));
  assert.notEqual(cacheKey('/quran/surahs/2?lang=fr'), cacheKey('/quran/surahs/2?lang=en'));
  assert.match(cacheKey('/quran/surahs/2?lang=fr&reciter_id=1'), /^[a-zA-Z0-9_]+$/);
});

test('online: answers and remembers; offline: serves the copy', async () => {
  const store = memory();
  const first = await readThrough('/quran/surahs/1', async () => [{ n: 1 }], store);
  assert.deepEqual(first, { data: [{ n: 1 }], fromCache: false });
  const again = await readThrough('/quran/surahs/1', offline, store);
  assert.deepEqual(again, { data: [{ n: 1 }], fromCache: true });
});

test('server down (5xx) also falls back to the copy', async () => {
  const store = memory();
  await readThrough('/azkar', async () => ({ categories: [1] }), store);
  assert.equal((await readThrough('/azkar', httpError(502), store)).fromCache, true);
});

test('a real answer from the server (4xx) is not hidden by the cache', async () => {
  const store = memory();
  await readThrough('/quran/surahs/1', async () => [1], store);
  await assert.rejects(readThrough('/quran/surahs/1', httpError(404), store), (e) => e.status === 404);
});

test('offline with no copy: the error surfaces; personal data is never cached', async () => {
  const store = memory();
  await assert.rejects(readThrough('/quran/surahs/9', offline, store));
  await readThrough('/progress', async () => ({ xp: 5 }), store);
  assert.equal(store.size(), 0);
  await assert.rejects(readThrough('/progress', offline, store));
});

test('a failing store never breaks a live answer', async () => {
  const broken = { read: () => { throw new Error('disk'); }, write: () => Promise.reject(new Error('disk full')) };
  assert.deepEqual(await readThrough('/azkar', async () => 1, broken), { data: 1, fromCache: false });
  await assert.rejects(readThrough('/azkar', offline, broken));
});

test('a downloaded surah gives each ayah its commentary, grouped ayahs the group’s', async () => {
  const { tafsirFromSurah, isCacheable } = await import('../offline.js');
  const surah = { source: 'Ibn Kathir', lang: 'en', ayahs: ['one', 'eight and nine', '', 'ten'] };
  assert.equal(tafsirFromSurah(surah, 1).insight, 'one');
  assert.equal(tafsirFromSurah(surah, 3).insight, 'eight and nine');
  assert.equal(tafsirFromSurah(surah, 3).source, 'Ibn Kathir');
  assert.equal(tafsirFromSurah(surah, 5), null);
  assert.equal(tafsirFromSurah(null, 1), null);
  for (const p of ['/quran/tafsir/2?lang=en', '/quran/tajweed/2', '/quran/words/2', '/learn/courses', '/hadiths/collections']) {
    assert.ok(isCacheable(p), p);
  }
  assert.ok(!isCacheable('/progress'));
});
