// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthStartsFor, offsetForEntry, entryOn, hijriOffsetOn, hijriOn, isRamadanDay, ramadanStart, ramadanDays, isOddLastNightEve } from '../season.js';
import { resolveSettings } from '../methods.js';
import { DEFAULT_SETTINGS } from '../times.js';
import { toHijri, nextGregorianFor } from '../hijri.js';

const at = (y, m, d) => new Date(y, m - 1, d, 12);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// The calculated 1 Ramadan 1448 on this JS engine, and the days around it.
const calc = nextGregorianFor(9, 1, at(2027, 1, 1), 0);
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const entry = (country, on, month = 9) => ({ country_code: country, hijri_year: 1448, hijri_month: month, starts_on: iso(on) });

test('the country entry wins over "*" for the same month', () => {
  const list = [entry('*', calc), entry('MA', plus(calc, 1)), entry('FR', plus(calc, 1), 10)];
  const ma = monthStartsFor(list, 'MA');
  assert.equal(ma.length, 1);
  assert.equal(ma[0].country_code, 'MA');
  const fr = monthStartsFor(list, 'FR');
  assert.deepEqual(fr.map((e) => [e.country_code, e.hijri_month]), [['*', 9], ['FR', 10]]);
  assert.deepEqual(monthStartsFor(null, 'FR'), []);
});

test('the shift that makes an announced day the 1st of its month', () => {
  assert.equal(offsetForEntry(entry('*', calc)), 0);
  assert.equal(offsetForEntry(entry('*', plus(calc, 1))), -1, 'a day later than calculated');
  assert.equal(offsetForEntry(entry('*', plus(calc, -1))), 1, 'a day earlier');
  assert.equal(offsetForEntry(entry('*', plus(calc, 10))), null, 'too far: ignored');
});

test('an announced start shifts the days around it, then stops applying', () => {
  const s = { hijriStarts: [entry('FR', plus(calc, 1))] };
  const first = plus(calc, 1);
  assert.deepEqual([hijriOn(first, s).month, hijriOn(first, s).day], [9, 1]);
  assert.equal(isRamadanDay(calc, s), false, 'the calculated 1st is still Sha\'ban there');
  // Announced ahead: the countdown already follows it.
  assert.equal(hijriOffsetOn(s, plus(calc, -20)), -1);
  // Long after: no longer in force.
  assert.equal(hijriOffsetOn(s, plus(calc, 60)), 0);
  assert.equal(entryOn(s.hijriStarts, plus(calc, 60)), null);
});

test('Eid ends Ramadan on the announced day, whatever the Ramadan shift', () => {
  // Ramadan started a day late, then lasted 29 days: Eid is the calculated 1 Shawwal.
  const eidCalc = nextGregorianFor(10, 1, calc, 0);
  const s = { hijriStarts: [entry('TN', plus(calc, 1)), entry('TN', eidCalc, 10)] };
  const eve = plus(eidCalc, -1);
  assert.equal(hijriOn(eve, s).month, 9);
  assert.equal(isRamadanDay(eidCalc, s), false, 'no fasting (and no suhoor reminder) on Eid');
  assert.deepEqual([hijriOn(eidCalc, s).month, hijriOn(eidCalc, s).day], [10, 1]);
});

test('the user\'s own shift wins', () => {
  const s = { hijriSource: 'user', hijriAdjust: 2, hijriStarts: [entry('*', plus(calc, 1))] };
  assert.equal(hijriOffsetOn(s, calc), 2);
});

test('resolveSettings: older settings with a shift keep it as the user\'s', () => {
  const cal = { month_starts: [entry('FR', plus(calc, 1))] };
  const paris = { country: 'France' };
  const old = resolveSettings({ hijriAdjust: 1 }, paris, DEFAULT_SETTINGS, cal, calc);
  assert.equal(old.hijriSource, 'user');
  assert.equal(old.hijriAdjust, 1);
  const fresh = resolveSettings({}, paris, DEFAULT_SETTINGS, cal, calc);
  assert.equal(fresh.hijriSource, 'auto');
  assert.equal(fresh.hijriAdjust, -1, 'follows the announced start');
  assert.equal(resolveSettings({}, { country: 'Tunisia' }, DEFAULT_SETTINGS, cal, calc).hijriAdjust, 0, 'another country');
});

test('Ramadan days, start and the odd nights', () => {
  const s = { hijriStarts: [] };
  const start = ramadanStart(s, at(2027, 1, 1));
  assert.equal(iso(start), iso(calc));
  const days = ramadanDays(s, at(2027, 1, 1));
  assert.ok(days.length === 29 || days.length === 30);
  assert.equal(days[0].day, 1);
  assert.equal(iso(ramadanStart(s, plus(calc, 5))), iso(calc), 'during Ramadan: its own start');
  assert.deepEqual([19, 20, 21, 22, 28, 29].map(isOddLastNightEve), [false, true, false, true, true, false]);
  assert.equal(toHijri(calc).month, 9);
});
