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

test('read-only answers are cacheable; social and live ones are not', () => {
  for (const p of ['/quran/surahs', '/quran/surahs/2?lang=fr&reciter_id=1', '/azkar', '/learn/path', '/kids/curriculum', '/quran/words/1/2', '/stories?lang=fr', '/stories/yusuf?lang=en&reciter_id=1']) {
    assert.ok(isCacheable(p), p);
  }
  for (const p of ['/circles/3/reflections', '/circles/3/activities', '/blocks', '/search?q=x', '/hadiths/search?q=x', '/announcements?country=FR']) {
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

test('offline with no copy: the error surfaces; what is not cacheable is never kept', async () => {
  const store = memory();
  await assert.rejects(readThrough('/quran/surahs/9', offline, store));
  await readThrough('/blocks', async () => ['x'], store);
  assert.equal(store.size(), 0);
  await assert.rejects(readThrough('/blocks', offline, store));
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
  assert.ok(!isCacheable('/blocks'));
});

test('the account’s own answers are kept under it; content is shared', async () => {
  const { isPersonal, isCacheable, storageKey, personalPrefix, cacheKey: key } = await import('../offline.js');
  for (const p of ['/progress', '/learn/path', '/learn/review?limit=20', '/azkar', '/quran/bookmarks', '/khatm', '/kids/3/progress', '/circles/7']) {
    assert.ok(isPersonal(p) && isCacheable(p), p);
  }
  for (const p of ['/quran/surahs/2?lang=fr&reciter_id=1', '/stories?lang=fr', '/kids/curriculum', '/season/calendar?country=FR']) {
    assert.ok(!isPersonal(p) && isCacheable(p), p);
  }
  assert.ok(!isCacheable('/circles/7/reflections') && !isCacheable('/search?q=x'));
  assert.equal(storageKey('/progress', 'ab-12'), `u-ab-12-${key('/progress')}`);
  assert.equal(storageKey('/progress', null), `u-guest-${key('/progress')}`);
  assert.equal(storageKey('/stories?lang=fr', 'ab-12'), key('/stories?lang=fr'));
  assert.equal(personalPrefix('a/b'), 'u-ab-');
});

test('readThrough keeps personal answers apart per account', async () => {
  const { readThrough } = await import('../offline.js');
  const files = new Map();
  const store = { read: async (k) => files.get(k), write: async (k, v) => { files.set(k, v); } };
  await readThrough('/progress', async () => ({ xp: 5 }), store, 'alice');
  const down = async () => { throw Object.assign(new Error('down'), {}); };
  assert.deepEqual((await readThrough('/progress', down, store, 'alice')).data, { xp: 5 });
  await assert.rejects(readThrough('/progress', down, store, 'bob'));
});
