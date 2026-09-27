// Run: node --test src/kids/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildListenPick, buildPop, lessonStates, nextLesson, parentQuestion, poolUpTo, MAX_ROUNDS } from '../activities.js';

// Deterministic pseudo-random numbers so failures are reproducible.
const seeded = (seed = 42) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const item = (text, letter) => ({ text, say: text, latin: text, letter });
const letters = { key: 'letters-1', order: 1, items: [item('ا', 1), item('ب', 2), item('ت', 3), item('ث', 4)] };
const forms = {
  key: 'forms-1', order: 2,
  items: [item('ب', 2), item('بـ', 2), item('ـبـ', 2), item('ـب', 2), item('ا', 1), item('ـا', 1), item('ت', 3), item('تـ', 3)],
};
const curriculum = [
  { key: 'letters', lessons: [letters] },
  { key: 'forms', lessons: [forms] },
];

test('listen & pick: each round has the target and two distinct distractors', () => {
  for (let seed = 1; seed < 30; seed++) {
    const rounds = buildListenPick(forms, letters.items, seeded(seed));
    assert.ok(rounds.length > 0 && rounds.length <= MAX_ROUNDS);
    for (const r of rounds) {
      assert.equal(r.options.length, 3);
      assert.equal(new Set(r.options.map((o) => o.text)).size, 3, 'options are distinct');
      assert.equal(r.options.filter((o) => o.text === r.target.text).length, 1, 'target appears once');
    }
  }
});

test('listen & pick prefers distractors from another letter', () => {
  const rounds = buildListenPick(letters, [], seeded(7));
  for (const r of rounds) {
    for (const o of r.options) if (o !== r.target) assert.notEqual(o.letter, r.target.letter);
  }
});

test('pop: 9 cards, exactly the target-letter cards are targets', () => {
  for (let seed = 1; seed < 20; seed++) {
    for (const round of buildPop(forms, letters.items, seeded(seed))) {
      assert.equal(round.cards.length, 9);
      for (const c of round.cards) assert.equal(c.isTarget, c.item.letter === round.target.letter);
      assert.ok(round.cards.filter((c) => c.isTarget).length >= 3);
    }
  }
});

test('pop fills the grid even on the very first lesson', () => {
  for (const round of buildPop(letters, [], seeded(3))) {
    assert.equal(round.cards.length, 9);
    assert.equal(round.cards.filter((c) => c.isTarget).length, 3);
  }
});

test('lessons unlock in order and the next lesson is the first open one', () => {
  let states = lessonStates(curriculum, []);
  assert.deepEqual(states['letters-1'], { stars: 0, done: false, unlocked: true });
  assert.equal(states['forms-1'].unlocked, false);
  assert.equal(nextLesson(curriculum, states).key, 'letters-1');

  states = lessonStates(curriculum, [{ lesson_key: 'letters-1', stars: 2 }]);
  assert.equal(states['forms-1'].unlocked, true);
  assert.equal(nextLesson(curriculum, states).key, 'forms-1');

  states = lessonStates(curriculum, [{ lesson_key: 'letters-1', stars: 2 }, { lesson_key: 'forms-1', stars: 3 }]);
  assert.equal(nextLesson(curriculum, states), null);
});

test('distractor pool only uses what was taught before', () => {
  assert.deepEqual(poolUpTo(curriculum, letters), []);
  assert.equal(poolUpTo(curriculum, forms).length, letters.items.length);
});

test('parent question: 4 distinct choices including the answer', () => {
  for (let seed = 1; seed < 50; seed++) {
    const q = parentQuestion(seeded(seed));
    assert.equal(q.answer, q.a + q.b);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.answer));
  }
});
