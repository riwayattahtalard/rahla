// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, computeZakat, NISAB_GRAMS } from '../zakat.js';

test('amounts as people type them', () => {
  assert.equal(parseAmount('1 234,50'), 1234.5);
  assert.equal(parseAmount('1.234,50'), 1234.5);
  assert.equal(parseAmount('1,234.50'), 1234.5);
  assert.equal(parseAmount('1,234,567'), 1234567);
  assert.equal(parseAmount('1.234.567'), 1234567);
  assert.equal(parseAmount('12,5'), 12.5);
  assert.equal(parseAmount('1234.5'), 1234.5);
  assert.equal(parseAmount(''), 0);
  assert.equal(parseAmount('abc'), 0);
  assert.equal(parseAmount('-50'), 0);
});

test('2.5% of the net wealth once it reaches the gold nisab', () => {
  const goldPrice = 100; // per gram: nisab = 8 500
  const r = computeZakat({ assets: { cash: 10000, business: 2000 }, debts: 2000, goldPrice, basis: 'gold' });
  assert.equal(r.total, 12000);
  assert.equal(r.net, 10000);
  assert.equal(r.nisab, NISAB_GRAMS.gold * goldPrice);
  assert.ok(r.reached);
  assert.equal(r.due, 250);
});

test('below the nisab nothing is due; silver gives a lower threshold', () => {
  const input = { assets: { cash: 5000 }, goldPrice: 100, silverPrice: 1 };
  assert.deepEqual(
    [computeZakat({ ...input, basis: 'gold' }).reached, computeZakat({ ...input, basis: 'silver' }).reached],
    [false, true],
  );
  assert.equal(computeZakat({ ...input, basis: 'gold' }).due, 0);
  assert.equal(computeZakat({ ...input, basis: 'silver' }).due, 125);
});

test('without a price the nisab is unknown, and debts never make it negative', () => {
  const r = computeZakat({ assets: { cash: 100 }, debts: 500 });
  assert.equal(r.nisab, null);
  assert.equal(r.net, 0);
  assert.equal(r.reached, false);
});
