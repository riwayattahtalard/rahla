// Kids mode game logic: pure functions (no React), so they are unit-tested.
// The curriculum comes from the backend (GET /kids/curriculum); a lesson is
// { key, order, items: [{ text, say, latin, audio, letter }], activities }.

export const MAX_ROUNDS = 6; // a lesson stays short: a few minutes for a young child

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const uniqueByText = (items) => {
  const seen = new Set();
  return items.filter((it) => (seen.has(it.text) ? false : seen.add(it.text)));
};

// Distractors never share the target's text, and prefer another letter so the
// choice is about the sound being taught, not a near-duplicate.
function distractors(target, lessonItems, pool, count, rng) {
  const differentLetter = (it) => it.text !== target.text && (it.letter === 0 || it.letter !== target.letter);
  const fromLesson = shuffle(uniqueByText(lessonItems.filter(differentLetter)), rng);
  const fromPool = shuffle(uniqueByText(pool.filter(differentLetter)), rng);
  const sameLetter = shuffle(uniqueByText(lessonItems.filter((it) => it.text !== target.text)), rng);
  return uniqueByText([...fromLesson, ...fromPool, ...sameLetter]).slice(0, count);
}

/** Listen & pick: one round per item (max MAX_ROUNDS), 3 cards to choose from. */
export function buildListenPick(lesson, pool = [], rng = Math.random) {
  const targets = shuffle(uniqueByText(lesson.items), rng).slice(0, MAX_ROUNDS);
  return targets.map((target) => ({
    target,
    options: shuffle([target, ...distractors(target, lesson.items, pool, 2, rng)], rng),
  }));
}

/**
 * Pop: a grid of 9 cards, tap every card of the target letter (any shape of it).
 * One round per letter of the lesson, at most 3 rounds.
 */
export function buildPop(lesson, pool = [], rng = Math.random) {
  const letters = shuffle([...new Set(lesson.items.map((it) => it.letter))], rng).slice(0, 3);
  return letters.map((letter) => {
    const own = lesson.items.filter((it) => it.letter === letter);
    const targets = Array.from({ length: 3 }, (_, i) => own[i % own.length]);
    // The first lessons have few other letters: repeat them to fill the grid.
    const candidates = shuffle([...lesson.items, ...pool].filter((it) => it.letter !== letter), rng);
    const others = Array.from({ length: 9 - targets.length }, (_, i) => candidates[i % candidates.length]);
    const cards = shuffle([...targets, ...others], rng).map((item, i) => ({ id: i, item, isTarget: item.letter === letter }));
    return { target: own[0], cards };
  });
}

/** Items a lesson may borrow distractors from: everything taught up to it. */
export function poolUpTo(curriculum, lesson) {
  return curriculum
    .flatMap((u) => u.lessons)
    .filter((l) => l.order <= lesson.order && l.key !== lesson.key)
    .flatMap((l) => l.items);
}

/**
 * Map state for each lesson: { stars, done, unlocked }. Lessons unlock in
 * course order (the backend enforces the same rule).
 */
export function lessonStates(curriculum, progress) {
  const stars = Object.fromEntries((progress || []).map((p) => [p.lesson_key, p.stars]));
  const states = {};
  let previousDone = true;
  for (const lesson of curriculum.flatMap((u) => u.lessons)) {
    const done = stars[lesson.key] > 0;
    states[lesson.key] = { stars: stars[lesson.key] || 0, done, unlocked: previousDone };
    previousDone = done;
  }
  return states;
}

/** The lesson to suggest next: the first unlocked one not done yet. */
export function nextLesson(curriculum, states) {
  return curriculum.flatMap((u) => u.lessons).find((l) => states[l.key]?.unlocked && !states[l.key]?.done) || null;
}

/** Parent gate: an addition a pre-reader can't solve, with 4 choices. */
export function parentQuestion(rng = Math.random) {
  const a = 6 + Math.floor(rng() * 7); // 6..12
  const b = 4 + Math.floor(rng() * 6); // 4..9
  const answer = a + b;
  const choices = new Set([answer]);
  while (choices.size < 4) {
    const delta = 1 + Math.floor(rng() * 4);
    choices.add(rng() < 0.5 ? answer + delta : answer - delta);
  }
  return { a, b, answer, choices: shuffle([...choices], rng) };
}
