const CORRECTNESS_THRESHOLD = 0.75;

// Strip tashkeel (harakat diacritics) and whitespace so comparison is lenient.
// Whisper/native ASR frequently omits harakat; raw match would fail correct attempts.
function normalizeArabic(str) {
  return str
    .replace(/[\u0610-\u061A\u064B-\u065F]/g, '') // strip harakat + honorifics
    .replace(/\s/g, '');
}

function levenshtein(a, b) {
  const la = a.length, lb = b.length;
  if (la === 0 && lb === 0) return 0;
  const dp = Array.from({ length: la + 1 }, (_, i) =>
    Array.from({ length: lb + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[la][lb];
}

export function evaluatePronunciation(expected, transcribed) {
  const normExpected = normalizeArabic((expected || '').trim());
  const normTranscribed = normalizeArabic((transcribed || '').trim());

  if (!normExpected && !normTranscribed) {
    return { score: 1, isCorrect: true, feedback: 'Perfect pronunciation! مبروك' };
  }
  if (!normTranscribed) {
    return { score: 0, isCorrect: false, feedback: 'No speech detected. Please try again.' };
  }

  const maxLen = Math.max(normExpected.length, normTranscribed.length);
  const dist = levenshtein(normExpected, normTranscribed);
  const score = maxLen === 0 ? 1 : 1 - dist / maxLen;
  const isCorrect = score >= CORRECTNESS_THRESHOLD;

  let feedback;
  if (score === 1) feedback = 'Perfect pronunciation! مبروك';
  else if (score >= 0.9) feedback = 'Excellent! Very close.';
  else if (score >= CORRECTNESS_THRESHOLD) feedback = 'Good effort. Keep practicing.';
  else if (score >= 0.5) feedback = 'Not quite right. Listen and try again.';
  else feedback = 'Keep practicing! Focus on the letter sounds.';

  return { score, isCorrect, feedback };
}
