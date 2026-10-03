// Run: node --test src/quran/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  needsBasmala, ayahKey, parseAyahKey, activeVerseIndex, activeWordKey,
  startPositionFor, nextSurahStart, readingPosition,
} from '../reader.js';

const v = (s, a, start, end, words = []) => ({ surah_number: s, number_in_surah: a, audio_timestamp_start: start, audio_timestamp_end: end, word_timings: words });

test('Basmala: every surah but Al-Fatiha and At-Tawbah, whatever the number type', () => {
  assert.equal(needsBasmala(2), true);
  assert.equal(needsBasmala('9'), false); // bookmarks used to pass the number as text
  assert.equal(needsBasmala('1'), false);
  assert.equal(needsBasmala(114), true);
});

test('ayah keys round-trip', () => {
  assert.equal(ayahKey('2', 255), '2:255');
  assert.deepEqual(parseAyahKey('2:255'), { surah: 2, ayah: 255 });
  assert.deepEqual(parseAyahKey('36'), { surah: 36, ayah: null });
  assert.deepEqual(parseAyahKey('x'), { surah: null, ayah: null });
});

test('the active verse belongs to the surah that is playing', () => {
  // A juz: the end of surah 77 then surah 78, with overlapping timestamps.
  const juz = [v(77, 50, 300000, 310000), v(78, 1, 4000, 9000), v(78, 2, 9000, 15000)];
  assert.equal(activeVerseIndex(juz, 78, 10000), 2);
  assert.equal(activeVerseIndex(juz, 77, 305000), 0);
  // Another surah playing in the background highlights nothing here.
  assert.equal(activeVerseIndex(juz, 2, 10000), -1);
  assert.equal(activeVerseIndex(juz, null, 10000), -1);
  // The reciter's calibration offset shifts the clock.
  assert.equal(activeVerseIndex(juz, 78, 12000, 5000), 1);
});

test('active word', () => {
  const verse = v(1, 1, 0, 5000, [[1, 0, 900], [2, 900, 2000], [3, 2000, 5000]]);
  assert.equal(activeWordKey(verse, 1000), 2);
  assert.equal(activeWordKey(verse, 1500, 1000), 1);
  assert.equal(activeWordKey(verse, 9000), -1);
  assert.equal(activeWordKey(null, 0), -1);
});

test('start position: from the top for verse 1, else the verse start plus calibration', () => {
  assert.equal(startPositionFor(v(2, 1, 6000, 9000), 3000), 0);
  assert.equal(startPositionFor(v(2, 142, 600000, 610000), 3000), 603000);
  assert.equal(startPositionFor(null), 0);
});

test('next surah of a juz', () => {
  const juz = [v(77, 50, 0, 1), v(78, 1, 0, 1), v(78, 2, 0, 1), v(79, 1, 0, 1)];
  assert.equal(nextSurahStart(juz, 77).surah_number, 78);
  assert.equal(nextSurahStart(juz, 78).surah_number, 79);
  assert.equal(nextSurahStart(juz, 79), null);
  assert.equal(nextSurahStart(juz, 2), null);
});

test('reading position is the first visible verse', () => {
  const items = [
    { index: 5, isViewable: true, item: v(2, 6) },
    { index: 4, isViewable: true, item: v(2, 5) },
    { index: 3, isViewable: false, item: v(2, 4) },
  ];
  assert.equal(readingPosition(items).number_in_surah, 5);
  assert.equal(readingPosition([]), null);
});
