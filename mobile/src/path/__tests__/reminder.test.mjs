// Run: node --test src/path/__tests__/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streakReminderPlan } from '../reminder.js';

const day = (h, m = 0) => new Date(2026, 8, 28, h, m); // local time
const progress = (xp, goal, streak) => ({ today_xp: xp, daily_goal: goal, streak: { current: streak } });

test('goal not met in the afternoon: remind tonight at 20:00, streak at stake', () => {
  const plan = streakReminderPlan(progress(5, 20, 12), day(15));
  assert.equal(plan.kind, 'danger');
  assert.equal(plan.when.getDate(), 28);
  assert.equal(plan.when.getHours(), 20);
});

test('goal not met at 20:40: remind in 15 minutes', () => {
  const now = day(20, 40);
  const plan = streakReminderPlan(progress(0, 20, 3), now);
  assert.equal(plan.when.getTime() - now.getTime(), 15 * 60 * 1000);
});

test('too late tonight: next reminder tomorrow evening, the streak is already lost', () => {
  const plan = streakReminderPlan(progress(0, 20, 3), day(22));
  assert.equal(plan.when.getDate(), 29);
  assert.equal(plan.kind, 'goal');
});

test('goal met: no reminder tonight, tomorrow at 20:00 for the streak', () => {
  const plan = streakReminderPlan(progress(25, 20, 7), day(9));
  assert.equal(plan.when.getDate(), 29);
  assert.equal(plan.when.getHours(), 20);
  assert.equal(plan.kind, 'danger');
});

test('no streak yet: gentle goal reminder', () => {
  assert.equal(streakReminderPlan(progress(0, 20, 0), day(10)).kind, 'goal');
  assert.equal(streakReminderPlan(null), null);
});
