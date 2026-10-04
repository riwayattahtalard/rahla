// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qiblaBearing, turnTo, distanceToKaaba } from '../qibla.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a.toFixed(2)} vs ${b}`);

test('Qibla bearings match published values', () => {
  near(qiblaBearing(51.5074, -0.1278), 118.99, 0.3, 'London');
  near(qiblaBearing(40.7128, -74.006), 58.48, 0.3, 'New York');
  near(qiblaBearing(-6.2088, 106.8456), 295.15, 0.3, 'Jakarta');
  near(qiblaBearing(48.8566, 2.3522), 119.16, 0.3, 'Paris');
  near(qiblaBearing(36.8065, 10.1815), 113.0, 1.0, 'Tunis');
});

test('turn direction and distance', () => {
  assert.equal(turnTo(100, 110), 10);
  assert.equal(turnTo(350, 10), 20);   // across north, the short way
  assert.equal(turnTo(10, 350), -20);
  near(distanceToKaaba(48.8566, 2.3522), 4500, 60, 'Paris → Makkah km');
});
