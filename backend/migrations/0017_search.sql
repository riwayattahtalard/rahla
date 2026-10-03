-- Arabic search that ignores harakat and Uthmani marks: typing "الرحمن"
-- finds "ٱلرَّحۡمَٰنِ". The key drops diacritics, Quranic annotation marks and
-- tatweel, writes the Uthmani waw + dagger alef (ٱلصَّلَوٰة) as a plain alef, and
-- folds alef/ya/ta marbuta/hamza-seat variants. Queries go through the same
-- function, so both sides compare alike.
CREATE OR REPLACE FUNCTION arabic_search_key(t text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT translate(
    regexp_replace(
      regexp_replace(t, 'وٰ', 'ا', 'g'),
      '[ؐ-ًؚ-ٰٟۖ-ۭـ]', '', 'g'),
    'ٱأإآىةؤئ', 'اااايهوي')
$$;

ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS text_ar_search TEXT
  GENERATED ALWAYS AS (arabic_search_key(text_ar)) STORED;
