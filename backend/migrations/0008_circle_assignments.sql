-- Teacher mode: a circle's owner assigns Quran lessons to the circle and
-- follows each member's recitation results.
CREATE TABLE IF NOT EXISTS circle_assignments (
    id SERIAL PRIMARY KEY,
    circle_id UUID NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES learn_lessons(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    due_date DATE,
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (circle_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_circle_assignments_circle ON circle_assignments(circle_id);
