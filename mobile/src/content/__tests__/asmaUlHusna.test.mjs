// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASMA_UL_HUSNA, searchNames, nameOfTheDay, simplify } from '../asmaUlHusna.js';

test('ninety-nine names, numbered, each with its Arabic and two meanings', () => {
  assert.equal(ASMA_UL_HUSNA.length, 99);
  ASMA_UL_HUSNA.forEach((x, i) => {
    assert.equal(x.n, i + 1);
    assert.match(x.ar, /[؀-ۿ]/);
    assert.ok(x.translit && x.en && x.fr, `name ${x.n}`);
  });
  assert.equal(new Set(ASMA_UL_HUSNA.map((x) => simplify(x.ar))).size, 99, 'no name twice');
  assert.equal(ASMA_UL_HUSNA[0].translit, 'Ar-Raḥmān');
  assert.equal(ASMA_UL_HUSNA[98].translit, 'Aṣ-Ṣabūr');
});

test('search ignores diacritics, case, hyphens and the script', () => {
  const ids = (q) => searchNames(q).map((x) => x.n);
  assert.ok(ids('rahim').includes(2));
  assert.ok(ids('Ar-Raḥīm').includes(2));
  assert.ok(ids('الرحيم').includes(2));
  assert.ok(ids('Miséricordieux').includes(1));
  assert.deepEqual(ids('patient'), [99]);
  assert.equal(searchNames('').length, 99);
});

test('one name a day, going round the 99', () => {
  assert.equal(nameOfTheDay(new Date(2026, 0, 1)).n, 1);
  assert.equal(nameOfTheDay(new Date(2026, 0, 2)).n, 2);
  assert.equal(nameOfTheDay(new Date(2026, 3, 10)).n, 100 % 99); // the 100th day
});
