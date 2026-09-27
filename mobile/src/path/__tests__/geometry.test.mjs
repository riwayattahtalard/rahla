// Run: node --test src/path/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { khatamPoints, windingPositions, smoothPath, ringDash, focusIndex, archPath } from '../geometry.js';

test('khatam star has 16 points, outer tips on the radius', () => {
  const pts = khatamPoints(50, 50, 40).split(' ').map((p) => p.split(',').map(Number));
  assert.equal(pts.length, 16);
  assert.deepEqual(pts[0], [50, 10]); // first tip straight up
  for (let i = 0; i < 16; i += 2) {
    const [x, y] = pts[i];
    assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - 40) < 0.01);
  }
  const [ix, iy] = pts[1];
  assert.ok(Math.abs(Math.hypot(ix - 50, iy - 50) - 40 * 0.765) < 0.01);
});

test('winding positions sway around the centre, one row each', () => {
  const pos = windingPositions(6, { width: 300, rowHeight: 100, amplitude: 80, top: 20 });
  assert.equal(pos.length, 6);
  assert.equal(pos[0].x, 150);
  pos.forEach((p, i) => {
    assert.equal(p.y, 20 + i * 100);
    assert.ok(p.x >= 70 && p.x <= 230);
  });
});

test('smooth path starts at the first point and ends at the last', () => {
  assert.equal(smoothPath([{ x: 1, y: 1 }]), '');
  const d = smoothPath([{ x: 0, y: 0 }, { x: 10, y: 50 }, { x: 0, y: 100 }]);
  assert.ok(d.startsWith('M0.0 0.0'));
  assert.ok(d.endsWith('0.0 100.0'));
  assert.equal((d.match(/C/g) || []).length, 2);
});

test('ring dash clamps the fraction', () => {
  const full = ringDash(10, 1).split(' ').map(Number);
  assert.ok(Math.abs(full[0] - full[1]) < 0.01);
  assert.equal(ringDash(10, -1).split(' ')[0], '0.00');
  assert.equal(ringDash(10, 5), ringDash(10, 1));
});

test('focus goes to the active unit, then the first open one, else the last', () => {
  assert.equal(focusIndex([{ state: 'mastered' }, { state: 'active' }, { state: 'locked' }]), 1);
  assert.equal(focusIndex([{ state: 'mastered' }, { state: 'locked' }]), 1);
  assert.equal(focusIndex([{ state: 'mastered' }, { state: 'mastered' }]), 1);
});

test('arch path is closed and fits its box', () => {
  const d = archPath(80, 100);
  assert.ok(d.startsWith('M0 100') && d.endsWith('Z'));
});

test('section heights and offsets add up, focus lands on the unit', async () => {
  const { sectionHeight, sectionOffsets, focusOffset, SECTION_GAP, SECTION_BANNER, MAP_TOP, MAP_ROW } = await import('../geometry.js');
  const counts = [5, 10, 3];
  const off = sectionOffsets(counts);
  assert.deepEqual(off, [0, sectionHeight(5), sectionHeight(5) + sectionHeight(10)]);
  const y = focusOffset(counts, 1, 2, 400, 0);
  assert.equal(y, 400 + sectionHeight(5) + SECTION_GAP + SECTION_BANNER + MAP_TOP + 2 * MAP_ROW);
  assert.equal(focusOffset(counts, 0, 0, 0, 1000), 0, 'never negative');
});

test('focusTarget: the Path opens on work to do, never on a locked section', async () => {
  const { focusTarget } = await import('../geometry.js');
  const u = (...states) => states.map((state) => ({ state }));
  const done = { unlocked: true, units: u('mastered', 'mastered'), challenge: { state: 'passed' } };
  const locked = { unlocked: false, units: u('locked', 'locked'), challenge: { state: 'locked' } };
  // a surah in progress
  assert.deepEqual(focusTarget([done, { unlocked: true, units: u('mastered', 'active', 'locked'), challenge: { state: 'locked' } }, locked]), { si: 1, ui: 1 });
  // every surah mastered but the challenge not passed yet: the gate
  assert.deepEqual(focusTarget([{ unlocked: true, units: u('mastered', 'mastered'), challenge: { state: 'available' } }, locked, locked]), { si: 0, ui: 2 });
  // everything unlocked is finished: the last unlocked section, not the end of the map
  assert.deepEqual(focusTarget([done, done, locked]), { si: 1, ui: 1 });
});
