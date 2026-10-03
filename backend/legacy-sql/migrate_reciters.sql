-- Reciters table for multiple reciter support
CREATE TABLE IF NOT EXISTS reciters (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL, -- used for URL construction e.g. 'mishary-alafasy'
    style VARCHAR(100), -- 'Murattal', 'Mujawwad', etc.
    avatar_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Link audio_metadata to reciters
ALTER TABLE audio_metadata ADD COLUMN IF NOT EXISTS reciter_id INTEGER REFERENCES reciters(id);

-- Seed some world-renowned reciters
INSERT INTO reciters (name, slug, style, avatar_url) VALUES
('Mishary Rashid Alafasy', 'mishary-alafasy', 'Murattal', 'https://static.quran.com/images/reciters/1/mishary-rashid-alafasy.png'),
('Mahmoud Khalil Al-Husary', 'al-husary', 'Murattal', 'https://static.quran.com/images/reciters/1/mahmoud-khalil-al-husary.png'),
('AbdulBaset AbdulSamad', 'abdul-baset', 'Mujawwad', 'https://static.quran.com/images/reciters/1/abdul-baset-abdul-samad.png'),
('Abdur-Rahman as-Sudais', 'as-sudais', 'Murattal', 'https://static.quran.com/images/reciters/1/abdur-rahman-as-sudais.png')
ON CONFLICT (slug) DO NOTHING;

-- Update existing audio metadata to link to Alafasy (assuming he's the first one)
UPDATE audio_metadata SET reciter_id = (SELECT id FROM reciters WHERE slug = 'mishary-alafasy') WHERE reciter_name = 'Mishary Alafasy' OR reciter_name IS NULL;
