-- Bootstrap schema: the first tables of the project (users, azkar, surahs,
-- ayahs, stats, favorites, audio, activity logs). database.Migrate applies it
-- once, before the numbered migrations, and records it as version "init".
-- It used to run only through the PostgreSQL Docker entrypoint, so a native
-- install (the Pi) could not start on an empty database. Every statement is
-- idempotent: on an existing database it changes nothing.

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT,
    full_name VARCHAR(255),
    avatar_url TEXT,
    provider VARCHAR(20) DEFAULT 'local',
    provider_id TEXT,
    city VARCHAR(255),
    country VARCHAR(255),
    is_admin BOOLEAN NOT NULL DEFAULT false,
    reset_token TEXT,
    reset_expiry TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);


-- Azkar Categories
CREATE TABLE IF NOT EXISTS azkar_categories (
    id VARCHAR(50) PRIMARY KEY,
    name_en VARCHAR(255) NOT NULL,
    name_ar VARCHAR(255) NOT NULL,
    icon VARCHAR(50),
    section_name VARCHAR(100) -- 'Daily', 'Rest & Rise', etc.
);

-- Azkar Items
CREATE TABLE IF NOT EXISTS azkar_items (
    id SERIAL PRIMARY KEY,
    category_id VARCHAR(50) REFERENCES azkar_categories(id),
    text_ar TEXT NOT NULL,
    text_en TEXT,
    reference TEXT,
    target_count INTEGER DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Azkar Steps for multi-part remembrances
CREATE TABLE IF NOT EXISTS azkar_steps (
    id SERIAL PRIMARY KEY,
    azkar_item_id INTEGER REFERENCES azkar_items(id) ON DELETE CASCADE,
    text_ar TEXT NOT NULL,
    text_en TEXT,
    order_index INTEGER DEFAULT 0
);

-- Quran Surahs
CREATE TABLE IF NOT EXISTS surahs (
    number INTEGER PRIMARY KEY,
    name_ar VARCHAR(255) NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    revelation_type VARCHAR(20),
    ayahs_count INTEGER
);

-- Quran Ayahs
CREATE TABLE IF NOT EXISTS ayahs (
    id SERIAL PRIMARY KEY,
    surah_number INTEGER REFERENCES surahs(number),
    number_in_surah INTEGER NOT NULL,
    text_ar TEXT NOT NULL,
    text_en TEXT
);

-- Seed Data (Sample)
INSERT INTO azkar_categories (id, name_en, name_ar, icon, section_name) VALUES
('morning', 'Morning', 'أذكار الصباح', 'sunrise', 'Daily'),
('evening', 'Evening', 'أذكار المساء', 'sunset', 'Daily'),
('sleep', 'Before Sleep', 'أذكار النوم', 'moon', 'Rest & Rise'),
('wake', 'Upon Waking', 'أذكار الاستيقاظ', 'alarm', 'Rest & Rise'),
('after', 'After Prayer', 'أدبار الصلوات', 'calendar', 'Salah & Supplication'),
('dua', 'Prophets Duas', 'أدعية نبوية', 'heart', 'Salah & Supplication')
ON CONFLICT (id) DO UPDATE SET section_name = EXCLUDED.section_name;

INSERT INTO surahs (number, name_ar, name_en, revelation_type, ayahs_count) VALUES
(1, 'الفاتحة', 'Al-Fatiha', 'meccan', 7)
ON CONFLICT DO NOTHING;

-- User Daily Completion & Streaks
CREATE TABLE IF NOT EXISTS user_daily_stats (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    completed_count INTEGER DEFAULT 0,
    PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS user_streaks (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    current_streak INTEGER DEFAULT 0,
    last_completed_date DATE,
    longest_streak INTEGER DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- User Favorites/Saved Azkar
CREATE TABLE IF NOT EXISTS user_favorites (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    azkar_id VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, azkar_id)
);

-- Audio Metadata
CREATE TABLE IF NOT EXISTS audio_metadata (
    id SERIAL PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL, -- 'ayah', 'surah', 'azkar_item'
    entity_id VARCHAR(50) NOT NULL,   -- The ID/Number from the respective table
    reciter_name VARCHAR(255),
    file_url TEXT NOT NULL,
    file_size INTEGER,
    duration INTEGER, -- in seconds
    format VARCHAR(10) DEFAULT 'mp3',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- User Activity Logs (for Analytics)
CREATE TABLE IF NOT EXISTS user_activity_logs (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL, -- 'play_audio', 'view_screen', 'complete_task'
    entity_type VARCHAR(50),          -- 'surah', 'azkar', 'ayah'
    entity_id VARCHAR(50),
    metadata JSONB,                   -- Flexible storage for duration, etc.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activity_event ON user_activity_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_activity_created ON user_activity_logs(created_at);
