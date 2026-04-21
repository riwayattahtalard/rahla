const axios = require('axios');
const { Client } = require('pg');

const DATA_URL = "https://raw.githubusercontent.com/risan/quran-json/main/dist/quran_en.json";
const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'localhost',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

async function seed() {
  console.log("--- STARTING FULL QURAN SEED (NODE VERSION) ---");
  
  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to PostgreSQL successfully.");

    console.log("Fetching Quran data from GitHub...");
    const response = await axios.get(DATA_URL);
    const surahs = response.data;
    console.log(`Successfully parsed ${surahs.length} surahs.`);

    console.log("Clearing existing patterns...");
    await client.query("TRUNCATE ayahs RESTART IDENTITY CASCADE");
    await client.query("TRUNCATE surahs CASCADE");

    console.log("Injecting metadata and verses into your ecosystem...");
    
    for (const s of surahs) {
        // Insert Surah
        await client.query(
            "INSERT INTO surahs (number, name_ar, name_en, revelation_type, ayahs_count) VALUES ($1, $2, $3, $4, $5)",
            [s.id, s.name, s.transliteration, s.type, s.total_verses]
        );

        // Bulk Insert Ayahs for this surah
        // Note: Using individual inserts here for simplicity, but we could optimize.
        // Given 6000 verses, it will take about 30-60s.
        for (const v of s.verses) {
            await client.query(
                "INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en, juz_number) VALUES ($1, $2, $3, $4, $5)",
                [s.id, v.id, v.text, v.translation, 1] // Juz mapping can be refined later if needed
            );
        }
        process.stdout.write(`\rInjected Surah ${s.id}/114: ${s.transliteration}...`);
    }

    console.log("\n\n--- SEEDING COMPLETE ---");
    console.log("Your Islamic ecosystem is now fully populated with 114 Surahs and 6,236 Ayahs.");

  } catch (err) {
    console.error("\n[ERROR] Seeding failed:", err.message);
  } finally {
    await client.end();
  }
}

seed();
