-- Khatm (complete recitation of the Quran) plans: N days, one portion of
-- pages per day, days ticked off as they are read.
CREATE TABLE IF NOT EXISTS khatm_plans (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    days INTEGER NOT NULL CHECK (days BETWEEN 1 AND 365),
    start_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
-- At most one active plan per user.
CREATE UNIQUE INDEX IF NOT EXISTS idx_khatm_one_active ON khatm_plans(user_id) WHERE is_active;

CREATE TABLE IF NOT EXISTS khatm_days (
    plan_id INTEGER NOT NULL REFERENCES khatm_plans(id) ON DELETE CASCADE,
    day_index INTEGER NOT NULL,
    done_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (plan_id, day_index)
);
