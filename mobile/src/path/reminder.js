// When to send the "streak in danger" reminder (pure: unit-tested).
// It is refreshed each time progress is loaded, so it always reflects today:
//   - goal not met today → this evening at 20:00 (or soon, if already later,
//     until 21:30 — after that it's too late to be kind);
//   - goal met → tomorrow 20:00, in case tomorrow is forgotten.

export const REMINDER_HOUR = 20;
const LAST_CALL = { h: 21, m: 30 };

function at(base, dayOffset, h, m = 0) {
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d;
}

/**
 * progress: the /progress summary. Returns { when: Date, kind } or null.
 * kind 'danger' = a streak is at stake today; 'goal' = no streak yet, gentle nudge.
 */
export function streakReminderPlan(progress, now = new Date()) {
  if (!progress) return null;
  const metToday = progress.today_xp >= progress.daily_goal;
  const streak = progress.streak?.current || 0;
  const kind = streak > 0 ? 'danger' : 'goal';

  if (!metToday) {
    const tonight = at(now, 0, REMINDER_HOUR);
    const lastCall = at(now, 0, LAST_CALL.h, LAST_CALL.m);
    if (now < tonight) return { when: tonight, kind };
    if (now < lastCall) return { when: new Date(now.getTime() + 15 * 60 * 1000), kind };
  }
  // Tomorrow the goal starts from zero; if the streak was kept today it is at stake tomorrow.
  const tomorrowStreak = metToday ? streak : 0;
  return { when: at(now, 1, REMINDER_HOUR), kind: tomorrowStreak > 0 ? 'danger' : 'goal' };
}
