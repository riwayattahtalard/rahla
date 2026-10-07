// When to ask for a store review (pure: unit-tested). Only after a good
// moment (a lesson passed, adhkar finished…), once the app has been used on
// several days, at most 3 times and never twice within 4 months. The OS
// applies its own limits on top (it may show nothing).
export const MIN_DAYS_USED = 5;
export const MIN_GAP_DAYS = 120;
export const MAX_ASKS = 3;

const DAY = 24 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** state: { days: ['2026-10-07', …], asked: [ms, …] } */
export const emptyState = () => ({ days: [], asked: [] });

/** Remembers that the app was opened today (only how many days, at most 30). */
export function recordDay(state, now = new Date()) {
  const key = dayKey(now);
  if (state.days.includes(key)) return state;
  return { ...state, days: [...state.days, key].slice(-30) };
}

export function shouldAsk(state, now = new Date()) {
  if (state.days.length < MIN_DAYS_USED) return false;
  if (state.asked.length >= MAX_ASKS) return false;
  const last = state.asked[state.asked.length - 1];
  return !last || now.getTime() - last >= MIN_GAP_DAYS * DAY;
}

export const recordAsked = (state, now = new Date()) => ({ ...state, asked: [...state.asked, now.getTime()] });
