const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'localhost',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

const RECITER_ID = 4; // Sudais in our DB
const API_RECITER_ID = 3; // Sudais in Quran.com API
const STORAGE_DIR = path.join(__dirname, 'static', 'audio', 'as-sudais');
const CDN_BASE_URL = "https://download.quranicaudio.com/qdc/abdurrahmaan_as_sudais/murattal/";

async function downloadFile(url, dest) {
  const response = await axios({ method: 'GET', url, responseType: 'stream' });
  if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });
  const writer = fs.createWriteStream(dest);
  response.data.pipe(writer);
  return new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

async function sync() {
  console.log(`--- STARTING SUDAIS DOWNLOAD & PRECISION SYNC ---`);
  
  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    // Clean old metadata for Sudais
    await client.query("DELETE FROM audio_metadata WHERE reciter_id = $1 AND entity_type = 'surah'", [RECITER_ID]);

    for (let surah = 1; surah <= 114; surah++) {
        const fileName = `${surah}.mp3`;
        const paddedName = `${surah.toString().padStart(3, '0')}.mp3`;
        const localPath = path.join(STORAGE_DIR, paddedName);
        const relativeUrl = `/static/audio/as-sudais/${paddedName}`;

        process.stdout.write(`Surah ${surah}/114: Downloading... `);
        
        try {
            // 1. Download File
            await downloadFile(`${CDN_BASE_URL}${fileName}`, localPath);
            process.stdout.write("DONE. Syncing Timings... ");

            // 2. Fetch Timings
            const url = `https://api.quran.com/api/v4/chapter_recitations/${API_RECITER_ID}/${surah}?segments=true`;
            const response = await axios.get(url);
            const timestamps = response.data.audio_file.timestamps;

            // 3. Link in DB
            await client.query(
                "INSERT INTO audio_metadata (entity_type, entity_id, reciter_id, reciter_name, file_url, format) VALUES ($1, $2, $3, $4, $5, $6)",
                ['surah', surah.toString(), RECITER_ID, 'Abdur-Rahman as-Sudais', relativeUrl, 'mp3']
            );

            // 4. Update timings (clear first)
            await client.query("DELETE FROM ayah_audio_sync WHERE reciter_id = $1 AND ayah_id IN (SELECT id FROM ayahs WHERE surah_number = $2)", [RECITER_ID, surah]);
            
            for (const ts of timestamps) {
                const ayahNum = parseInt(ts.verse_key.split(':')[1]);
                const ayahRes = await client.query("SELECT id FROM ayahs WHERE surah_number = $1 AND number_in_surah = $2", [surah, ayahNum]);
                
                if (ayahRes.rows.length > 0) {
                    await client.query(
                        `INSERT INTO ayah_audio_sync (ayah_id, reciter_id, timestamp_start, timestamp_end, word_timings)
                         VALUES ($1, $2, $3, $4, $5)`,
                        [ayahRes.rows[0].id, RECITER_ID, ts.timestamp_from, ts.timestamp_to, JSON.stringify(ts.segments)]
                    );
                }
            }
            console.log("SUCCESS.");
        } catch (err) {
            console.log(`FAILED: ${err.message}`);
        }
        await new Promise(r => setTimeout(r, 100));
    }

    // Finally, update the reciter to point to the local files
    await client.query("UPDATE reciters SET audio_url_template = NULL, audio_offset_ms_sn = 7000 WHERE id = $1", [RECITER_ID]);
    console.log("\n--- SUDAIS LOCAL HOSTING COMPLETE ---");

  } catch (err) {
    console.error("Critical Failure:", err.message);
  } finally {
    await client.end();
  }
}

sync();
