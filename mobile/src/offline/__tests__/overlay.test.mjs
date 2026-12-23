import test from 'node:test';
import assert from 'node:assert/strict';
import { withPending, tickKhatmDay } from '../overlay.js';

const at = '2026-12-21T08:00:00.000Z';

test('bookmarks toggled offline show in the list', () => {
  const list = [{ entity_type: 'ayah', entity_id: '2:255' }];
  const items = [
    { method: 'POST', path: '/quran/bookmark', body: { type: 'ayah', id: '1:1' }, at },
    { method: 'POST', path: '/quran/bookmark', body: { type: 'ayah', id: '2:255' }, at },
    { method: 'POST', path: '/azkar/complete', body: {}, at },
  ];
  const out = withPending('/quran/bookmarks', list, items);
  assert.deepEqual(out.map((b) => b.entity_id), ['1:1']);
  assert.equal(out[0].surah_number, 1);
});

test('notes written or erased offline', () => {
  const list = [{ surah_number: 2, ayah_number: 255, note: 'old', text_ar: 'x' }];
  const out = withPending('/quran/notes', list, [
    { method: 'PUT', path: '/quran/notes/2/255', body: { note: 'new' }, at },
    { method: 'PUT', path: '/quran/notes/1/1', body: { note: '  ' }, at },
  ]);
  assert.deepEqual(out.map((n) => [n.surah_number, n.ayah_number, n.note, n.text_ar]), [[2, 255, 'new', 'x']]);
  assert.deepEqual(withPending('/quran/notes', list, [{ method: 'PUT', path: '/quran/notes/2/255', body: { note: '' }, at }]), []);
});

test('khatm days ticked offline, with the counts the server keeps', () => {
  const status = { today_index: 2, done_count: 1, behind: 2, portions: [0, 1, 2, 3].map((d) => ({ day_index: d, done: d === 0 })) };
  const out = withPending('/khatm', status, [{ method: 'POST', path: '/khatm/days/1', at }, { method: 'DELETE', path: '/khatm/days/0', at }]);
  assert.deepEqual(out.portions.map((p) => p.done), [false, true, false, false]);
  assert.equal(out.done_count, 1);
  assert.equal(out.behind, 2);
  assert.equal(tickKhatmDay(null, 0, true), null);
});

test('other paths, nothing waiting or no data: unchanged', () => {
  const data = { xp: 3 };
  assert.equal(withPending('/progress', data, [{ method: 'POST', path: '/x' }]), data);
  assert.equal(withPending('/khatm', data, []), data);
  assert.equal(withPending('/khatm', null, [{ method: 'POST', path: '/khatm/days/1' }]), null);
});
