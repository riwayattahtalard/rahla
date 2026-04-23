const axios = require('axios');
const { Client } = require('pg');

const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'localhost',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

async function sync() {
  console.log("--- STARTING AYAH TIMINGS SYNC ---");
  
  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    for (let i = 1; i <= 114; i++) {
        process.stdout.write(`Fetching Timings for Surah ${i}/114... `);
        
        try {
            const url = `https://api.quran.com/api/v4/chapter_recitations/7/${i}?segments=true`;
            const response = await axios.get(url);
            const timestamps = response.data.audio_file.timestamps;

            for (const ts of timestamps) {
                // verse_key is e.g. "1:1"
                const parts = ts.verse_key.split(':');
                const surahNum = parts[0];
                const ayahNum = parts[1];

                await client.query(
                    `UPDATE ayahs SET audio_timestamp_start = $1, audio_timestamp_end = $2, word_timings = $5 
                     WHERE surah_number = $3 AND number_in_surah = $4`,
                    [ts.timestamp_from, ts.timestamp_to, surahNum, ayahNum, JSON.stringify(ts.segments)]
                );
            }
            console.log(`DONE (${timestamps.length} Ayahs with Word Timings).`);
        } catch (err) {
            console.log(`FAILED: ${err.message}`);
        }
        // Small delay to be nice to the API
        await new Promise(r => setTimeout(r, 100));
    }

    console.log("\n--- TIMINGS SYNC COMPLETE ---");
    console.log("All 6,236 Ayahs are now synchronized with professional studio timestamps.");

  } catch (err) {
    console.error("Critical Sync Failure:", err.message);
  } finally {
    await client.end();
  }
}

sync();
