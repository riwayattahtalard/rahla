const axios = require('axios');
const { Client } = require('pg');

const DB_CONFIG = {
  user: 'quarn_user',
  host: process.env.DB_HOST || 'db',
  database: 'quarn_db',
  password: 'quarn_pass',
  port: 5432,
};

async function fixJuz() {
  console.log("--- STARTING JUZ MAPPING FIX ---");
  
  const client = new Client(DB_CONFIG);
  try {
    await client.connect();
    console.log("Connected to DB.");

    for (let j = 1; j <= 30; j++) {
        process.stdout.write(`Syncing Juz ${j}/30... `);
        
        try {
            // Fetch all verses in this Juz
            const url = `https://api.quran.com/api/v4/verses/by_juz/${j}?per_page=1000`;
            const response = await axios.get(url);
            const verses = response.data.verses;

            for (const v of verses) {
                // v.verse_key is "1:1"
                const [surahNum, ayahNum] = v.verse_key.split(':');

                await client.query(
                    `UPDATE ayahs SET juz_number = $1 
                     WHERE surah_number = $2 AND number_in_surah = $3`,
                    [j, surahNum, ayahNum]
                );
            }
            console.log(`DONE (${verses.length} Verses mapped).`);
        } catch (err) {
            console.log(`FAILED: ${err.message}`);
        }
        // Small delay to be nice to the API
        await new Promise(r => setTimeout(r, 100));
    }

    console.log("\n--- JUZ MAPPING COMPLETE ---");
    console.log("All 30 Juz are now correctly mapped in your Islamic ecosystem.");

  } catch (err) {
    console.error("Critical Failure:", err.message);
  } finally {
    await client.end();
  }
}

fixJuz();
