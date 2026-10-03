-- Indexes for the per-user and per-circle queries run on every request.
-- Each recorded activity counts the user's own events (badges, goals, circle
-- goals): without (user_id, …) every one of those scanned the whole log.
CREATE INDEX IF NOT EXISTS idx_activity_user_created ON user_activity_logs (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_activity_user_event_created ON user_activity_logs (user_id, event_type, created_at);

-- "My circles" (the primary key leads with circle_id).
CREATE INDEX IF NOT EXISTS idx_circle_members_user ON circle_members (user_id);
-- A circle's feed and reflections, newest first.
CREATE INDEX IF NOT EXISTS idx_circle_activities_circle ON circle_activities (circle_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_circle_reflections_circle ON circle_reflections (circle_id, created_at DESC);

-- Habits and their logs, per user.
CREATE INDEX IF NOT EXISTS idx_habits_user ON habits (user_id);
CREATE INDEX IF NOT EXISTS idx_habit_logs_user ON habit_logs (user_id);
