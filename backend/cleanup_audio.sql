-- 1. Switch to High-Fidelity QDC Streaming (Matches Quran.com Timings)
UPDATE reciters 
SET audio_url_template = 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/{surah}.mp3',
    audio_offset_ms_s1 = 0,
    audio_offset_ms_sn = 0
WHERE id = 1; -- Mishary Rashid Alafasy

UPDATE reciters 
SET audio_url_template = 'https://download.quranicaudio.com/qdc/mahmood_khaleel_al-husaree/murattal/{surah}.mp3',
    audio_offset_ms_s1 = 0,
    audio_offset_ms_sn = 0
WHERE id = 2; -- Mahmoud Khalil Al-Husary

UPDATE reciters 
SET audio_url_template = 'https://download.quranicaudio.com/qdc/abdul_basit_murattal/murattal/{surah}.mp3',
    audio_offset_ms_s1 = 0,
    audio_offset_ms_sn = 0
WHERE id = 3; -- AbdulBaset AbdulSamad

UPDATE reciters 
SET audio_url_template = 'https://download.quranicaudio.com/qdc/abdurrahmaan_as-sudays/murattal/{surah}.mp3',
    audio_offset_ms_s1 = 0,
    audio_offset_ms_sn = 0
WHERE id = 4; -- Abdur-Rahman as-Sudais

-- 2. Clear Surah Metadata to force remote fallback
DELETE FROM audio_metadata WHERE entity_type = 'surah';

-- 3. Mark all reciters as active
UPDATE reciters SET is_active = true;
