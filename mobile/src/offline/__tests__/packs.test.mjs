import test from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, packsFor, formatBytes, runAll, audioIn } from '../packs.js';

const pack = (id) => PACKS.find((p) => p.id === id);
const ctx = { lang: 'fr', reciterId: 3, reciter: { id: 3 }, surahUrl: async (n) => `https://a/${n}.mp3`, mediaUrl: (u) => (u.startsWith('/') ? `https://s${u}` : u) };

test('the Quran text pack: every juz, and the 114 surahs in 6 bundles kept under the reader’s paths', async () => {
  const { paths, bundles } = await pack('quran').collect(ctx);
  assert.equal(paths.filter((p) => p.startsWith('/quran/juz/')).length, 30);
  assert.equal(bundles.length, 6);
  assert.equal(bundles[0].path, '/quran/bundle/text?from=1&to=20&lang=fr&reciter_id=3');
  assert.equal(bundles[5].path, '/quran/bundle/text?from=101&to=114&lang=fr&reciter_id=3');
  assert.equal(bundles[0].child('2'), '/quran/surahs/2?lang=fr&reciter_id=3');
  assert.equal(pack('quran').key(ctx), 'quran:fr:3');
});

test('bundles stay within the server limits (mushaf 50 pages, words 20 surahs)', async () => {
  const mushaf = (await pack('mushaf').collect(ctx)).bundles;
  assert.equal(mushaf.length, 13);
  assert.equal(mushaf.at(-1).path, '/quran/bundle/pages?from=601&to=604&lang=fr&reciter_id=3');
  assert.equal((await pack('words').collect(ctx)).bundles.length, 6);
  assert.equal((await pack('tajweed').collect(ctx)).bundles.length, 1);
});

test('recitation packs: Juz Amma is surahs 78 to 114, the whole Quran 114 files', async () => {
  const amma = (await pack('audio_amma').collect(ctx)).media;
  assert.equal(amma.length, 37);
  assert.equal(amma[0], 'https://a/78.mp3');
  assert.equal((await pack('audio_all').collect(ctx)).media.length, 114);
});

test('stories: list, each story, pictures and narrations; recitations only with media', async () => {
  const answers = {
    '/stories?lang=fr': [{ slug: 'adam', image_url: '/uploads/a.jpg' }],
    '/stories/adam?lang=fr&reciter_id=3': { chapters: [{ image_url: '/uploads/c.jpg', audio_url: '/uploads/c.mp3', surah_number: 2 }] },
  };
  const fetchJSON = async (p) => answers[p];
  const withMedia = await pack('stories').collect({ ...ctx, fetchJSON, withMedia: true });
  assert.deepEqual(withMedia.paths, ['/stories?lang=fr', '/stories/adam?lang=fr&reciter_id=3']);
  assert.deepEqual(withMedia.media.sort(), ['https://a/2.mp3', 'https://s/uploads/a.jpg', 'https://s/uploads/c.jpg', 'https://s/uploads/c.mp3']);
  assert.deepEqual((await pack('stories').collect({ ...ctx, fetchJSON, withMedia: false })).media, []);
});

test('hadiths: every page of every published collection', async () => {
  const fetchJSON = async () => [{ slug: 'nawawi', count: 42 }];
  const { paths } = await pack('hadiths').collect({ ...ctx, fetchJSON });
  assert.equal(paths.filter((p) => p.startsWith('/hadiths/collections/nawawi')).length, 3);
});

test('no media packs on the web', () => {
  assert.ok(packsFor('web').every((p) => p.web));
  assert.ok(packsFor('android').some((p) => p.id === 'audio_all'));
});

test('sizes read well', () => {
  assert.equal(formatBytes(0), '0 MB');
  assert.equal(formatBytes(2048), '2 KB');
  assert.equal(formatBytes(5.25 * 1024 * 1024), '5.3 MB');
  assert.equal(formatBytes(3 * 1024 * 1024 * 1024), '3.0 GB');
});

test('runAll counts failures and never throws', async () => {
  const seen = [];
  const failed = await runAll([async () => 1, async () => { throw new Error('x'); }, async () => false, async () => 2], 2, (i, ok) => seen.push([i, ok]));
  assert.equal(failed, 2);
  assert.equal(seen.length, 4);
});

test('the lessons pack keeps the sounds the lessons play', async () => {
  const answers = {
    '/kids/curriculum': [{ items: [{ audio: '/static/audio/kids/ba.mp3' }] }],
    '/learn/courses': [{ id: 7 }],
    '/alphabet/lessons': [{ id: 1, sound: 'https://cdn/alif.mp3?v=2' }],
    '/alphabet/lessons/1/exercises': [{ prompt: 'x', audio_url: '/uploads/q.m4a' }],
  };
  const { paths, media } = await PACKS.find((p) => p.id === 'learn').collect({ ...ctx, fetchJSON: async (p) => answers[p], withMedia: true });
  assert.ok(paths.includes('/learn/courses/7/lessons') && paths.includes('/alphabet/lessons/1/exercises'));
  assert.deepEqual(media.sort(), ['https://s/static/audio/kids/ba.mp3', 'https://s/uploads/q.m4a', 'https://cdn/alif.mp3?v=2'].sort());
  assert.deepEqual(audioIn({ a: ['x.txt', { b: 'y.MP3' }] }), ['y.MP3']);
});

test('runAll stops when asked: what was not run counts as missing', async () => {
  let stop = false;
  const ran = [];
  const jobs = [0, 1, 2, 3, 4].map((i) => async () => { ran.push(i); if (i === 1) stop = true; });
  const failed = await runAll(jobs, 1, null, () => stop);
  assert.deepEqual(ran, [0, 1]);
  assert.equal(failed, 3);
});
