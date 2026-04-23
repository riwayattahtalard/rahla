const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const BASE_STORAGE_PATH = path.join(__dirname, 'static', 'audio');
const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'db',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

// CDN Mapping
const RECITER_CDN_MAP = {
  'mishary-alafasy': 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/',
  'al-husary': 'https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree_iza3a/',
  'abdul-baset': 'https://download.quranicaudio.com/quran/abdul_basit_murattal/',
  'as-sudais': 'https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays/',
  'al-ghamdi': 'https://download.quranicaudio.com/quran/sa3d_al-ghaamidi/complete/',
  'al-muaiqly': 'https://download.quranicaudio.com/quran/maher_almu3aiqly/year1440/',
  'shatri': 'https://download.quranicaudio.com/quran/abu_bakr_ash-shaatree/',

  'minshawi': 'https://download.quranicaudio.com/quran/muhammad_siddeeq_al-minshaawee/',
  'h-rifai': 'https://download.quranicaudio.com/quran/haanee_ar_rifaa3ee/',
  'qatami': 'https://download.quranicaudio.com/quran/naaser_alqatamee/',
};

const NEW_RECITERS = [
  { name: 'Saad Al-Ghamdi', slug: 'al-ghamdi', style: 'Murattal', avatar: 'https://static.qurancdn.com/images/reciters/3/saad-al-ghamdi-profile.png' },
  { name: 'Maher Al-Muaiqly', slug: 'al-muaiqly', style: 'Murattal', avatar: 'https://static.qurancdn.com/images/reciters/7/maher-al-muaiqly-profile.jpeg' },
  { name: 'Abu Bakr al-Shatri', slug: 'shatri', style: 'Murattal', avatar: 'https://static.qurancdn.com/images/reciters/8/abu-bakr-al-shatri-profile.jpeg' },
  { name: 'Muhammad Siddiq al-Minshawi', slug: 'minshawi', style: 'Murattal', avatar: 'https://static.qurancdn.com/images/reciters/9/muhammad-siddiq-al-minshawi-profile.jpeg' },
  { name: 'Hani ar-Rifai', slug: 'h-rifai', style: 'Murattal', avatar: 'https://static.qurancdn.com/images/reciters/10/hani-ar-rifai-profile.jpeg' },
  { name: 'Nasser Al Qatami', slug: 'qatami', style: 'Murattal', avatar: 'https://static.qurancdn.com/images/reciters/11/nasser-al-qatami-profile.jpeg' },
];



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

async function ingest() {
  console.log("--- STARTING MULTI-RECITER AUDIO INGESTION ---");
  
  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    // Ensure new reciters exist in DB
    for (const r of NEW_RECITERS) {
      await client.query(
        "INSERT INTO reciters (name, slug, style, avatar_url, is_active) VALUES ($1, $2, $3, $4, true) ON CONFLICT (slug) DO NOTHING",
        [r.name, r.slug, r.style, r.avatar]
      );
    }

    const res = await client.query("SELECT id, name, slug FROM reciters WHERE is_active = true");
    const reciters = res.rows;


    for (const reciter of reciters) {
      console.log(`\nProcessing Reciter: ${reciter.name} (${reciter.slug})`);
      
      const cdnUrl = RECITER_CDN_MAP[reciter.slug];
      if (!cdnUrl) {
        console.log(`Skipping: No CDN URL mapped for ${reciter.slug}`);
        continue;
      }

      const reciterDir = path.join(BASE_STORAGE_PATH, reciter.slug);
      if (!fs.existsSync(reciterDir)) {
        fs.mkdirSync(reciterDir, { recursive: true });
      }

      // Download all 114 Surahs
      const LIMIT = 114; 
      
      for (let i = 1; i <= LIMIT; i++) {
        const paddedNum = i.toString().padStart(3, '0');
        
        // standard filenames on quranicaudio.com are usually 001.mp3
        // except for QDC which uses 1.mp3
        // standard filenames on quranicaudio.com are usually 001.mp3
        // except for QDC which uses 1.mp3
        const remoteFileName = (reciter.slug === 'mishary-alafasy') ? `${i}.mp3` : `${paddedNum}.mp3`;


        const remoteUrl = `${cdnUrl}${remoteFileName}`;
        const localPath = path.join(reciterDir, `${paddedNum}.mp3`);
        const internalUrl = `/static/audio/${reciter.slug}/${paddedNum}.mp3`;

        // Check if metadata already exists
        const metaRes = await client.query(
          "SELECT id FROM audio_metadata WHERE entity_type = 'surah' AND entity_id = $1 AND reciter_id = $2",
          [i.toString(), reciter.id]
        );

        if (metaRes.rows.length > 0 && fs.existsSync(localPath)) {
          // console.log(`Surah ${i}: Already exists, skipping.`);
          continue;
        }

        process.stdout.write(`Surah ${i}/${LIMIT}: Downloading... `);
        try {
          await downloadFile(remoteUrl, localPath);
          
          if (metaRes.rows.length === 0) {
            await client.query(
              "INSERT INTO audio_metadata (entity_type, entity_id, reciter_id, reciter_name, file_url, format) VALUES ($1, $2, $3, $4, $5, $6)",
              ['surah', i.toString(), reciter.id, reciter.name, internalUrl, 'mp3']
            );
            console.log("DONE and Linked.");
          } else {
            console.log("DONE (File refreshed).");
          }
        } catch (err) {
          console.log(`FAILED (${err.message})`);
          if (i > 10) break; // If we start failing after a while, stop to avoid flooding logs
        }
      }
    }

    console.log("\n--- INGESTION COMPLETE ---");

  } catch (err) {
    console.error("Critical Ingestion Failure:", err.message);
  } finally {
    await client.end();
  }
}

ingest();
