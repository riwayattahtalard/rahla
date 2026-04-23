-- 1. Update templates and offsets
UPDATE reciters SET audio_url_template = 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/{surah}.mp3', audio_offset_ms_s1 = 0, audio_offset_ms_sn = 0 WHERE id = 1;
UPDATE reciters SET audio_url_template = 'https://download.quranicaudio.com/qdc/mahmood_khaleel_al-husaree/murattal/{surah}.mp3', audio_offset_ms_s1 = 0, audio_offset_ms_sn = 0 WHERE id = 2;
UPDATE reciters SET audio_url_template = 'https://download.quranicaudio.com/qdc/abdul_basit_murattal/murattal/{surah}.mp3', audio_offset_ms_s1 = 0, audio_offset_ms_sn = 0 WHERE id = 3;
UPDATE reciters SET audio_url_template = 'https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays/{surah}.mp3', audio_offset_ms_s1 = 0, audio_offset_ms_sn = 7000 WHERE id = 4;

-- 2. Populate audio_metadata for all 114 surahs for each reciter
-- We can use a generate_series to do this efficiently
INSERT INTO audio_metadata (entity_type, entity_id, reciter_id, reciter_name, file_url, format)
SELECT 
    'surah', 
    s.surah_id::text, 
    r.id, 
    r.name,
    CASE 
        WHEN r.id = 1 THEN 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/' || s.surah_id || '.mp3'
        WHEN r.id = 2 THEN 'https://download.quranicaudio.com/qdc/mahmood_khaleel_al-husaree/murattal/' || s.surah_id || '.mp3'
        WHEN r.id = 3 THEN 'https://download.quranicaudio.com/qdc/abdul_basit_murattal/murattal/' || s.surah_id || '.mp3'
        WHEN r.id = 4 THEN 'https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays/' || LPAD(s.surah_id::text, 3, '0') || '.mp3'
    END,
    'mp3'
FROM generate_series(1, 114) AS s(surah_id)
CROSS JOIN (SELECT id, name FROM reciters WHERE id IN (1, 2, 3, 4)) AS r
ON CONFLICT (entity_type, entity_id, reciter_id) DO UPDATE SET
    file_url = EXCLUDED.file_url;
