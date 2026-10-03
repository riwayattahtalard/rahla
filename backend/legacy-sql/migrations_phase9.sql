-- Phase 9: Transcendence - Database Migration

-- 1. Spiritual Habits
CREATE TABLE IF NOT EXISTS habits (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    frequency TEXT NOT NULL, -- 'daily', 'weekly', 'custom'
    goal_value INTEGER NOT NULL,
    unit TEXT, -- 'pages', 'minutes', 'repetitions'
    icon TEXT,
    color TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS habit_logs (
    id SERIAL PRIMARY KEY,
    habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    value INTEGER NOT NULL,
    date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(habit_id, date)
);

-- 2. AI Tafsir Insights
CREATE TABLE IF NOT EXISTS tafsir_insights (
    id SERIAL PRIMARY KEY,
    surah_number INTEGER NOT NULL,
    ayah_number INTEGER NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt TEXT,
    insight TEXT NOT NULL,
    source TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Interactive Tajweed Analysis
CREATE TABLE IF NOT EXISTS tajweed_analyses (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    surah_num INTEGER NOT NULL,
    ayah_num INTEGER NOT NULL,
    score DOUBLE PRECISION NOT NULL,
    feedback TEXT,
    audio_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Ummah Pulse Events
CREATE TABLE IF NOT EXISTS pulse_events (
    id SERIAL PRIMARY KEY,
    type TEXT NOT NULL, -- 'dhikr', 'quran', 'prayer'
    value INTEGER DEFAULT 1,
    country TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pulse_created ON pulse_events(created_at);
CREATE INDEX idx_pulse_type ON pulse_events(type);
