-- Update Sudais to use High-Fidelity QDC Streaming
-- Offset is ~7s for Surah 2+ to allow for the Live Intro Reader to show Istiadha/Basmala
UPDATE reciters 
SET audio_url_template = 'https://download.quranicaudio.com/qdc/abdurrahmaan_as_sudais/murattal/{surah}.mp3',
    audio_offset_ms_s1 = 0,
    audio_offset_ms_sn = 7000,
    is_active = true
WHERE id = 4; -- Abdur-Rahman as-Sudais
