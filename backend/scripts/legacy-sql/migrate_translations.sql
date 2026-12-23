-- Translations table for scalable multi-language support
CREATE TABLE IF NOT EXISTS translations (
    id SERIAL PRIMARY KEY,
    ayah_id INTEGER REFERENCES ayahs(id) ON DELETE CASCADE,
    language_code VARCHAR(10) NOT NULL, -- 'en', 'fr', 'ur', 'id', etc.
    translation_text TEXT NOT NULL,
    resource_name VARCHAR(255), -- Name of the translation source (e.g., 'Dr. Mustafa Khattab', 'Muhammad Hamidullah')
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(ayah_id, language_code)
);

-- Index for fast lookup by language
CREATE INDEX idx_translation_lang ON translations(language_code);

-- Migrate existing English translations from ayahs table to the new structure
INSERT INTO translations (ayah_id, language_code, translation_text, resource_name)
SELECT id, 'en', text_en, 'Clear Quran'
FROM ayahs
WHERE text_en IS NOT NULL
ON CONFLICT (ayah_id, language_code) DO NOTHING;
