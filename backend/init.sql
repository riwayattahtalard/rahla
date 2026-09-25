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

-- Dummy user for local development testing
INSERT INTO users (id, email, password_hash, full_name)
VALUES ('00000000-0000-0000-0000-000000000000', 'test@example.com', 'dummy_hash', 'Test User')
ON CONFLICT (id) DO NOTHING;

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

-- Seed some Azkar Items
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count) VALUES
('morning', 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ', 'We have reached the morning and at this very time unto Allah belongs all sovereignty.', 1),
('morning', 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا', 'O Allah, by your leave we have reached the morning and by Your leave we have reached the evening.', 1),
('evening', 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ', 'We have reached the evening and at this very time unto Allah belongs all sovereignty.', 1),
('sleep', 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي', 'In Your name, my Lord, I lay my side down.', 1)
ON CONFLICT DO NOTHING;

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

-- Seed Sample Audio
INSERT INTO audio_metadata (entity_type, entity_id, reciter_name, file_url, duration) VALUES
('surah', '1', 'Mishary Alafasy', 'https://download.quranicaudio.com/quran/mishari_al_afasy/001.mp3', 42)
ON CONFLICT DO NOTHING;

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

CREATE INDEX idx_activity_event ON user_activity_logs(event_type);
CREATE INDEX idx_activity_created ON user_activity_logs(created_at);
