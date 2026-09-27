-- Translations imported from Quran.com kept footnote markers
-- (<sup foot_note=…>1</sup>) and <p> tags, shown raw in the reader.
-- Drop the markers, strip remaining tags, collapse spaces.
-- sync_translations.js applies the same cleaning to future imports.
UPDATE translations
SET translation_text = btrim(regexp_replace(
      regexp_replace(
        regexp_replace(translation_text, '<sup[^>]*>.*?</sup>', '', 'g'),
        '<[^>]+>', '', 'g'),
      '\s{2,}', ' ', 'g'))
WHERE translation_text ~ '<[a-zA-Z/]';
