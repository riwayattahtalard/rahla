import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markRead, storyProgress, readCount, parseProgress } from '../progress.js';

test('marking a chapter read is idempotent and keeps other stories', () => {
  let s = markRead({}, 'yusuf', 3);
  s = markRead(s, 'yusuf', 3);
  s = markRead(s, 'nuh', 9);
  assert.deepEqual(s, { yusuf: [3], nuh: [9] });
  const same = markRead(s, 'nuh', 9);
  assert.equal(same, s, 'no new object when nothing changes');
});

test('progress counts only the chapters the story still has', () => {
  const s = { yusuf: [1, 2, 99] }; // 99 was deleted by an admin
  assert.deepEqual(storyProgress(s, 'yusuf', [1, 2, 3]), { read: 2, total: 3, done: false });
  assert.deepEqual(storyProgress(s, 'yusuf', [1, 2]), { read: 2, total: 2, done: true });
  assert.deepEqual(storyProgress(s, 'adam', []), { read: 0, total: 0, done: false });
  assert.equal(readCount(s, 'yusuf', 2), 2);
  assert.equal(readCount(null, 'yusuf', 4), 0);
});

test('a malformed stored value is a fresh start', () => {
  for (const raw of [null, '', 'oops', '[]', '"x"', '{"a":"b"}']) {
    const v = parseProgress(raw);
    assert.ok(v && typeof v === 'object' && !Array.isArray(v), String(raw));
  }
  assert.deepEqual(parseProgress('{"a":"b"}'), {});
  assert.deepEqual(parseProgress('{"yusuf":[1,"2",3.5,4]}'), { yusuf: [1, 4] });
});
