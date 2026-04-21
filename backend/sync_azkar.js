const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const BASE_STORAGE_PATH = path.join(__dirname, 'static', 'audio', 'azkar');
const INDEX_URL_EN = "https://www.hisnmuslim.com/api/en/husn_en.json";
const INDEX_URL_AR = "https://www.hisnmuslim.com/api/ar/husn_ar.json";

const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || '127.0.0.1',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

async function downloadFile(url, dest) {
  if (!url || !url.startsWith('http')) return;
  try {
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
  } catch (e) {
    console.log(`Audio error: ${e.message}`);
  }
}

async function sync() {
  console.log("--- STARTING COMPREHENSIVE BILINGUAL AZKAR SYNC (HISN AL-MUSLIM) ---");
  
  if (!fs.existsSync(BASE_STORAGE_PATH)) {
    fs.mkdirSync(BASE_STORAGE_PATH, { recursive: true });
  }

  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    // 1. Fetch Categories Index (EN and AR)
    console.log("Fetching bilingual category indexes...");
    const [indexEn, indexAr] = await Promise.all([
        axios.get(INDEX_URL_EN),
        axios.get(INDEX_URL_AR)
    ]);

    const categoriesEn = indexEn.data[Object.keys(indexEn.data)[0]];
    const categoriesAr = indexAr.data[Object.keys(indexAr.data)[0]];

    // Create a map for Arabic titles
    const arMap = {};
    categoriesAr.forEach(c => { arMap[c.ID] = c.TITLE; });

    for (const cat of categoriesEn) {
        const catId = cat.ID.toString();
        const catNameEn = cat.TITLE;
        const catNameAr = arMap[catId] || catNameEn;
        const itemsUrl = cat.TEXT;

        console.log(`\n📦 Syncing Category ${catId}: ${catNameEn}`);

        // Upsert Category
        await client.query(
            `INSERT INTO azkar_categories (id, name_en, name_ar, icon, section_name) 
             VALUES ($1, $2, $3, $4, $5) 
             ON CONFLICT (id) DO UPDATE SET name_en = $2, name_ar = $3`,
            [catId, catNameEn, catNameAr, "book", "Hisn al-Muslim"]
        );

        // 2. Fetch Category Items
        try {
            const itemsRes = await axios.get(itemsUrl, { transformResponse: [(data) => {
                // Handle malformed JSON with missing quotes in keys
                try { return JSON.parse(data); }
                catch (e) {
                    try {
                        // Fix common Hisn Muslim API malformed JSON: {"Title: [...] } -> {"Title": [...] }
                        const fixed = data.replace(/(\{[ \n\r\t]*")([^"]+)(:[ \n\r\t]*\[)/g, '$1$2"$3');
                        return JSON.parse(fixed);
                    } catch (e2) { return null; }
                }
            }]});
            
            if (!itemsRes.data) {
                console.log("SKIP (Malformed JSON)");
                continue;
            }

            const itemsData = itemsRes.data[Object.keys(itemsRes.data)[0]];
            if (!Array.isArray(itemsData)) {
                console.log("SKIP (No Items)");
                continue;
            }

            for (const item of itemsData) {
                const itemId = item.ID;
                if (!itemId) continue;

                const textAr = item.ARABIC_TEXT || '';
                const textEn = item.TRANSLATED_TEXT || item.LANGUAGE_ARABIC_TRANSLATED_TEXT || '';
                const repeat = parseInt(item.REPEAT) || 1;
                const audioUrl = item.AUDIO;

                process.stdout.write(`  - Item ${itemId}... `);

                // Upsert Item
                // We use a unique constraint check or just insert. 
                // Since 'id' is serial, we might want to check if an item with this text already exists in this category
                // or better, if we had an external_id column. 
                // For simplicity in this 'expand' phase, we'll use the API ID as the primary key if possible, 
                // but let's check if we can override the serial ID.
                
                await client.query(
                    `INSERT INTO azkar_items (id, category_id, text_ar, text_en, target_count, reference) 
                     VALUES ($1, $2, $3, $4, $5, $6) 
                     ON CONFLICT (id) DO UPDATE SET text_ar = $3, text_en = $4, target_count = $5`,
                    [itemId, catId, textAr, textEn, repeat, "Hisn al-Muslim"]
                );

                // 3. Audio Sync
                if (audioUrl && audioUrl.startsWith('http')) {
                    const fileName = `item_${itemId}.mp3`;
                    const destPath = path.join(BASE_STORAGE_PATH, fileName);
                    const dbPath = `/static/audio/azkar/${fileName}`;

                    if (!fs.existsSync(destPath)) {
                        await downloadFile(audioUrl, destPath);
                        process.stdout.write(`Audio Cached. `);
                    }

                    // Update Audio Metadata
                    await client.query(
                        `INSERT INTO audio_metadata (entity_type, entity_id, reciter_name, file_url, format) 
                         VALUES ($1, $2, $3, $4, $5) 
                         ON CONFLICT (entity_type, entity_id) DO UPDATE SET file_url = $4`,
                        ['azkar_item', itemId.toString(), 'Mishary Alafasy', dbPath, 'mp3']
                    );
                }

                console.log("DONE.");
            }
        } catch (itemErr) {
            console.error(`Error fetching items for cat ${catId}:`, itemErr.message);
        }
    }

    console.log("\n--- DEEP AZKAR SYNC COMPLETE ---");

  } catch (err) {
    console.error("Critical Sync Failure:", err.message);
  } finally {
    await client.end();
  }
}

sync();
