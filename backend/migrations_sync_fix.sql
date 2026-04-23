-- Create the new reciter-specific sync table
CREATE TABLE IF NOT EXISTS ayah_audio_sync (
    ayah_id INTEGER REFERENCES ayahs(id) ON DELETE CASCADE,
    reciter_id INTEGER REFERENCES reciters(id) ON DELETE CASCADE,
    timestamp_start INTEGER,
    timestamp_end INTEGER,
    word_timings JSONB,
    PRIMARY KEY (ayah_id, reciter_id)
);

-- Migrate Mishary's correct data (Assuming Mishary is ID 1 based on previous query)
-- We insert the current global timestamps into the sync table for Mishary
INSERT INTO ayah_audio_sync (ayah_id, reciter_id, timestamp_start, timestamp_end, word_timings)
SELECT id, 1, audio_timestamp_start, audio_timestamp_end, word_timings
FROM ayahs
WHERE audio_timestamp_start IS NOT NULL;

-- Now we can safely remove the global columns from the ayahs table to prevent confusion
-- ALTER TABLE ayahs DROP COLUMN audio_timestamp_start;
-- ALTER TABLE ayahs DROP COLUMN audio_timestamp_end;
-- ALTER TABLE ayahs DROP COLUMN word_timings;
