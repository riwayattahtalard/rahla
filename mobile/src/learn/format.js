// Small helpers shared by the learning screens.

/** Replace {name} placeholders: fmt('Verse {i} of {n}', { i: 1, n: 7 }). */
export function fmt(str, vars = {}) {
  return Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), str || '');
}

/** "in 10 min" / "tomorrow" / "in 3 days" for a review due date. */
export function formatDue(dueAt, t) {
  const ms = new Date(dueAt).getTime() - Date.now();
  const days = Math.round(ms / 86400000);
  if (days <= 0) return t('learn_in_minutes');
  if (days === 1) return t('learn_tomorrow');
  return fmt(t('learn_in_days'), { n: days });
}

export const WORD_COLORS = {
  correct: '#2E9E6B',
  wrong: '#D64545',
  missing: '#D64545',
};

export const LEVEL_COLORS = {
  beginner: '#4CAF50',
  intermediate: '#FF9800',
  advanced: '#E53935',
};

// Order of the "full path": each step is also a mode submitted on its own.
export const PATH_STEPS = ['listen', 'read', 'memory'];
