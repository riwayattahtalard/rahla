-- Garden and live-pulse tables used by the Innovation features. They were only
-- in the manual script migrations_phase8.sql, which some databases never got,
-- leaving the Spiritual Garden and Ummah Pulse broken.
CREATE TABLE IF NOT EXISTS garden_state (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    water_level FLOAT DEFAULT 50.0,
    sunlight_level FLOAT DEFAULT 50.0,
    growth_stage INT DEFAULT 0,
    last_tended TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    oasis_score INT DEFAULT 0,
    unlocked_items JSONB DEFAULT '["seed"]'
);

CREATE TABLE IF NOT EXISTS active_pulses (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    country TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
