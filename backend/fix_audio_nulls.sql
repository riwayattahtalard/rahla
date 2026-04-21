-- Fix Audio Metadata Nulls and Path format
-- 1. Ensure columns have defaults and handle existing NULLs
UPDATE audio_metadata SET file_size = 0 WHERE file_size IS NULL;
UPDATE audio_metadata SET duration = 0 WHERE duration IS NULL;
UPDATE audio_metadata SET created_at = NOW() WHERE created_at IS NULL;

ALTER TABLE audio_metadata ALTER COLUMN file_size SET DEFAULT 0;
ALTER TABLE audio_metadata ALTER COLUMN duration SET DEFAULT 0;
ALTER TABLE audio_metadata ALTER COLUMN created_at SET DEFAULT NOW();

-- 2. Ensure all URLs are relative /static/audio/... (portable)
UPDATE audio_metadata 
SET file_url = '/static/audio/' || LPAD(entity_id, 3, '0') || '.mp3'
WHERE entity_type = 'surah' AND file_url NOT LIKE '/static/%';
