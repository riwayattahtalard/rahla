// A recitation session saved while our server couldn't be reached: its
// result, worked out on the phone by the server's rules (learn_service_impl.go
// SubmitSession) until the outbox sends it. Pure: unit-tested.

export const CHALLENGE_PASS_SCORE = 0.85; // domain.ChallengePassScore
export const REVIEW_PASS_SCORE = 0.8;

/** payload: what is sent to /learn/sessions; lesson: the lesson (with pass_score), if any. */
export function offlineSessionResult(payload, lesson) {
  const ayahs = payload?.ayahs || [];
  const score = ayahs.length ? ayahs.reduce((n, a) => n + (a.score || 0), 0) / ayahs.length : 0;
  let passed;
  if (payload.mode === 'challenge') passed = score >= CHALLENGE_PASS_SCORE;
  else if (lesson) passed = score >= (lesson.pass_score ?? REVIEW_PASS_SCORE);
  else passed = score >= REVIEW_PASS_SCORE;
  return {
    score,
    passed,
    lesson_completed: !!lesson && passed && payload.mode === 'memory',
    next_reviews: [], // scheduled by the server once it has the session
    queued: true,
  };
}
