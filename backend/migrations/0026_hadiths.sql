-- Hadith collections, imported from a source whose terms were accepted
-- (backend/scripts/import_hadiths.js). Nothing here is written by us: each
-- collection names its source and licence, and stays hidden until an admin
-- publishes it after review.
CREATE TABLE IF NOT EXISTS hadith_collections (
    slug VARCHAR(40) PRIMARY KEY,
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL,
    name_fr TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL CHECK (source <> ''),
    licence TEXT NOT NULL CHECK (licence <> ''),
    published BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hadiths (
    id SERIAL PRIMARY KEY,
    collection_slug VARCHAR(40) NOT NULL REFERENCES hadith_collections(slug) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    chapter TEXT NOT NULL DEFAULT '',
    text_ar TEXT NOT NULL,
    text_en TEXT NOT NULL DEFAULT '',
    text_fr TEXT NOT NULL DEFAULT '',
    grade TEXT NOT NULL DEFAULT '',
    reference TEXT NOT NULL DEFAULT '',
    UNIQUE (collection_slug, number)
);
