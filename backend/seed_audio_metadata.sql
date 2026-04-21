-- Seed Audio Metadata for all 114 Surahs
-- Primary Reciter: Mishary Rashid Alafasy (Verified URL Pattern)
-- Hosted on Quranicaudio CDN

DELETE FROM audio_metadata WHERE entity_type = 'surah';

DO $$
DECLARE
    i int;
    surah_num_str text;
BEGIN
    FOR i IN 1..114 LOOP
        -- Correctly pad surah number to 3 digits (e.g. 1 -> 001)
        IF i < 10 THEN
            surah_num_str := '00' || i;
        ELSIF i < 100 THEN
            surah_num_str := '0' || i;
        ELSE
            surah_num_str := i::text;
        END IF;

        INSERT INTO audio_metadata (entity_type, entity_id, reciter_name, file_url, format)
        VALUES (
            'surah', 
            i::text, 
            'Mishary Rashid Alafasy', 
            'https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/' || surah_num_str || '.mp3',
            'mp3'
        );
    END LOOP;
END $$;
