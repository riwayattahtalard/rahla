-- Innovation Phase 8: Independent Spiritual Intelligence

CREATE TABLE IF NOT EXISTS garden_state (
    user_id UUID PRIMARY KEY REFERENCES users(id),
    water_level FLOAT DEFAULT 50.0,
    sunlight_level FLOAT DEFAULT 50.0,
    growth_stage INT DEFAULT 0,
    last_tended TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    oasis_score INT DEFAULT 0,
    unlocked_items JSONB DEFAULT '["seed"]'
);

CREATE TABLE IF NOT EXISTS active_pulses (
    user_id UUID PRIMARY KEY REFERENCES users(id),
    country TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
