-- Quran & Personalization Migration Script

-- 1. Add juz_number to ayahs table
ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS juz_number INTEGER DEFAULT 1;

-- 2. Create user_bookmarks table for personalized tracking
CREATE TABLE IF NOT EXISTS user_bookmarks (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    entity_type VARCHAR(20), -- 'surah', 'ayah'
    entity_id VARCHAR(50),   -- '1' or '2:15'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, entity_type, entity_id)
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON user_bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_ayahs_juz ON ayahs(juz_number);

-- 3. Update existing seeded ayahs with correct Juz (Sample for Al-Fatiha)
UPDATE ayahs SET juz_number = 1 WHERE surah_number = 1;
UPDATE ayahs SET juz_number = 30 WHERE surah_number >= 78; -- Rough update for common short surahs
