const axios = require('axios');
const { Client } = require('pg');

// Mapping: Our DB Reciter ID -> Quran.com Reciter ID
const RECITER_MAP = {
  1: 7, // Mishary Rashid Alafasy
  2: 6, // Mahmoud Khalil Al-Husary
  3: 2, // AbdulBaset AbdulSamad
  4: 3  // Abdur-Rahman as-Sudais
};

const DB_CONFIG = {
  connectionString: process.env.DB_URL || "postgres://quarn_user:quarn_pass@localhost:5432/quarn_db"
};

async function syncTimings() {
  const client = new Client(DB_CONFIG);
  await client.connect();
  console.log('Connected to DB');

  for (const [ourId, apiId] of Object.entries(RECITER_MAP)) {
    console.log(`\n--- Syncing Reciter ID ${ourId} (API ID ${apiId}) ---`);
    
    for (let surah = 1; surah <= 114; surah++) {
      try {
        console.log(`Fetching Surah ${surah}...`);
        const response = await axios.get(`https://api.quran.com/api/v4/recitations/${apiId}/by_chapter/${surah}?segments=true`);
        
        const audioFiles = response.data.audio_files;
        if (!audioFiles || audioFiles.length === 0) continue;

        const segments = audioFiles[0].verse_timings;
        if (!segments) continue;

        for (const seg of segments) {
            const ayahNum = parseInt(seg.verse_key.split(':')[1]);
            
            // Find our Ayah ID
            const res = await client.query(
                "SELECT id FROM ayahs WHERE surah_number = $1 AND number_in_surah = $2",
                [surah, ayahNum]
            );

            if (res.rows.length > 0) {
                const ayahId = res.rows[0].id;
                await client.query(`
                    INSERT INTO ayah_audio_sync (ayah_id, reciter_id, timestamp_start, timestamp_end, word_timings)
                    VALUES ($1, $2, $3, $4, $5)
                    ON CONFLICT (ayah_id, reciter_id) DO UPDATE SET
                        timestamp_start = EXCLUDED.timestamp_start,
                        timestamp_end = EXCLUDED.timestamp_end,
                        word_timings = EXCLUDED.word_timings
                `, [ayahId, ourId, seg.timestamp_from, seg.timestamp_to, JSON.stringify(seg.segments)]);
            }
        }
        console.log(`Surah ${surah} Synced.`);
      } catch (e) {
        console.error(`Error syncing Surah ${surah} for Reciter ${ourId}:`, e.message);
      }
    }
  }

  await client.end();
  console.log('\nAll reciters synced successfully.');
}

syncTimings();
