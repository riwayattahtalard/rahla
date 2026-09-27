const axios = require('axios');
const { Client } = require('pg');

// Quran.com returns footnote markers (<sup foot_note=…>1</sup>) and some
// markup: the app shows plain text, so drop the markers and strip the tags.
// Same rule as migration 0015_clean_translations.sql.
const cleanTranslation = (text) => text
  .replace(/<sup[^>]*>.*?<\/sup>/g, '')
  .replace(/<[^>]+>/g, '')
  .replace(/\s{2,}/g, ' ')
  .trim();

// Prefer the same DB_URL the Go backend uses; fall back to the local docker defaults.
const DB_CONFIG = process.env.DB_URL ? { connectionString: process.env.DB_URL } : {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'db',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

// Quran.com Translation IDs
const TRANSLATION_MAP = {
  'fr': 136, // French - Muhammad Hamidullah
  'ur': 158, // Urdu - Bayan-ul-Quran
  'id': 33,  // Indonesian - Bahasa Indonesia
};

async function syncTranslations(langCode) {
  const resourceId = TRANSLATION_MAP[langCode];
  if (!resourceId) {
    console.error(`No translation resource mapping found for: ${langCode}`);
    return;
  }

  console.log(`--- SYNCING TRANSLATIONS: ${langCode.toUpperCase()} (Resource ${resourceId}) ---`);
  
  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    // Fetch in batches of 10 Surahs to avoid API rate limits/timeouts
    for (let s = 1; s <= 114; s++) {
      process.stdout.write(`Surah ${s}/114... `);
      
      try {
        const response = await axios.get(`https://api.quran.com/api/v4/quran/translations/${resourceId}?chapter_number=${s}`);
        const translations = response.data.translations;

        for (let i = 0; i < translations.length; i++) {
          const tr = translations[i];
          const ayahInSurah = i + 1;
          
          const ayahRes = await client.query(
            "SELECT id FROM ayahs WHERE surah_number = $1 AND number_in_surah = $2",
            [s, ayahInSurah]
          );


          if (ayahRes.rows.length > 0) {
            const ayahId = ayahRes.rows[0].id;
            await client.query(
              `INSERT INTO translations (ayah_id, language_code, translation_text, resource_name) 
               VALUES ($1, $2, $3, $4) 
               ON CONFLICT (ayah_id, language_code) 
               DO UPDATE SET translation_text = EXCLUDED.translation_text`,
              [ayahId, langCode, cleanTranslation(tr.text), 'Quran.com v4']
            );
          }
        }
        console.log("DONE.");
      } catch (err) {
        console.log(`FAILED: ${err.message}`);
      }
    }

    console.log(`\n--- ${langCode.toUpperCase()} SYNC COMPLETE ---`);

  } catch (err) {
    console.error("Critical Failure:", err.message);
  } finally {
    await client.end();
  }
}

const targetLang = process.argv[2] || 'fr';
syncTranslations(targetLang);
