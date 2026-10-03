-- Moderation of what members write in circles (Google Play / App Store rules
-- for user-generated content): members report reflections, admins review
-- them, and anyone can block a user.

CREATE TABLE IF NOT EXISTS circle_reflection_reports (
    id SERIAL PRIMARY KEY,
    reflection_id UUID NOT NULL REFERENCES circle_reflections(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE,
    UNIQUE (reflection_id, reporter_id)
);
CREATE INDEX IF NOT EXISTS idx_reflection_reports_reflection ON circle_reflection_reports (reflection_id) WHERE resolved_at IS NULL;

-- A user stops seeing the reflections and activity of the people they block.
CREATE TABLE IF NOT EXISTS user_blocks (
    blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);
