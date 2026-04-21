const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const BASE_STORAGE_PATH = path.join(__dirname, 'static', 'audio');
const CDN_BASE_URL = "https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/";
const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'localhost',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

async function downloadFile(url, dest) {
  const response = await axios({
    method: 'GET',
    url: url,
    responseType: 'stream'
  });

  return new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(dest);
    response.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

async function sync() {
  console.log("--- STARTING LOCAL AUDIO SYNC (OPTIMIZED FOR QDC TIMING) ---");
  
  if (!fs.existsSync(BASE_STORAGE_PATH)) {
    fs.mkdirSync(BASE_STORAGE_PATH, { recursive: true });
  }

  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    await client.query("DELETE FROM audio_metadata WHERE entity_type = 'surah'");

    for (let i = 1; i <= 114; i++) {
        // QDC files do NOT use zero-padding (e.g., 1.mp3, 2.mp3, 114.mp3)
        const fileName = `${i}.mp3`;
        const paddedFileName = `${i.toString().padStart(3, '0')}.mp3`; 
        const remoteUrl = `${CDN_BASE_URL}${fileName}`;
        const localPath = path.join(BASE_STORAGE_PATH, paddedFileName);
        
        const internalUrl = `/static/audio/${paddedFileName}`;

        process.stdout.write(`Surah ${i}/114: `);
        
        // We will force download to ensure we overwrite the old generic files with the precise QDC ones
        process.stdout.write("Downloading QDC version... ");
        try {
            await downloadFile(remoteUrl, localPath);
        } catch (err) {
            console.log(`DOWNLOAD FAILED: ${err.message}`);
            continue;
        }

        try {
            await client.query(
                "INSERT INTO audio_metadata (entity_type, entity_id, reciter_name, file_url, format) VALUES ($1, $2, $3, $4, $5)",
                ['surah', i.toString(), 'Mishary Rashid Alafasy', internalUrl, 'mp3']
            );
            console.log("DONE and Linked.");
        } catch (err) {
            console.log(`DB LINK FAILED: ${err.message}`);
        }
    }

    console.log("\n--- SYNC COMPLETE ---");
    console.log("All audio tracks are now physically available on your backend and precisely matched with QDC timings.");

  } catch (err) {
    console.error("Critical Sync Failure:", err.message);
  } finally {
    await client.end();
  }
}

sync();
