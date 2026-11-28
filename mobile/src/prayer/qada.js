// Ramadan fasts missed with an excuse, and those made up later. Pure
// (unit-tested); stored by fasting.js.
//   missed: { 'year-9-day': reason }   reason: 'illness' | 'travel' | 'menses' | 'other'
//   madeUp: ['YYYY-MM-DD', …]          days a missed fast was made up
export const EXCUSES = ['illness', 'travel', 'menses', 'other'];

const isRamadanKey = (k) => k.split('-')[1] === '9';

/** Fasts still to make up. */
export function qadaOwed(missed, madeUp) {
  const owed = Object.keys(missed || {}).filter(isRamadanKey).length;
  return Math.max(0, owed - (madeUp?.length || 0));
}

/** Missed days of one Ramadan (hijri year). */
export const missedInYear = (missed, year) => Object.keys(missed || {}).filter((k) => k.startsWith(`${year}-9-`)).length;
