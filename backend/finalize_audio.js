const { Client } = require('pg');

const DB_CONFIG = {
  connectionString: process.env.DB_URL || "postgres://quarn_user:quarn_pass@localhost:5432/quarn_db?sslmode=disable"
};

const RECITERS = [
  {
    id: 1,
    name: 'Mishary Rashid Alafasy',
    template: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/{surah}.mp3',
    offset_s1: 0,
    offset_sn: 0
  },
  {
    id: 2,
    name: 'Mahmoud Khalil Al-Husary',
    template: 'https://download.quranicaudio.com/qdc/mahmood_khaleel_al-husaree/murattal/{surah}.mp3',
    offset_s1: 0,
    offset_sn: 0
  },
  {
    id: 3,
    name: 'AbdulBaset AbdulSamad',
    template: 'https://download.quranicaudio.com/qdc/abdul_basit_murattal/murattal/{surah}.mp3',
    offset_s1: 0,
    offset_sn: 0
  },
  {
    id: 4,
    name: 'Abdur-Rahman as-Sudais',
    template: 'https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays/{surah}.mp3',
    offset_s1: 0,
    offset_sn: 7000
  }
];

async function finalize() {
  const client = new Client(DB_CONFIG);
  await client.connect();
  console.log('Connected to DB');

  for (const r of RECITERS) {
    console.log(`Finalizing Reciter: ${r.name}`);
    
    // 1. Update template and offsets
    await client.query(`
      UPDATE reciters 
      SET audio_url_template = $1,
          audio_offset_ms_s1 = $2,
          audio_offset_ms_sn = $3
      WHERE id = $4
    `, [r.template, r.offset_s1, r.offset_sn, r.id]);

    // 2. Populate audio_metadata if missing (to enable downloads)
    for (let surah = 1; surah <= 114; surah++) {
      let url = r.template.replace('{surah}', surah.toString());
      if (!r.template.includes('qdc')) {
          url = r.template.replace('{surah}', surah.toString().padStart(3, '0'));
      }

      await client.query(`
        INSERT INTO audio_metadata (entity_type, entity_id, reciter_id, reciter_name, file_url, format)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (entity_type, entity_id, reciter_id) DO UPDATE SET
          file_url = EXCLUDED.file_url
      `, ['surah', surah.toString(), r.id, r.name, url, 'mp3']);
    }
    console.log(`- Updated ${r.name} metadata.`);
  }

  // 3. Final check
  const res = await client.query("SELECT reciter_id, COUNT(*) FROM audio_metadata GROUP BY reciter_id");
  console.log("\nFinal Status (audio_metadata):");
  res.rows.forEach(row => console.log(`Reciter ${row.reciter_id}: ${row.count} surahs`));

  const syncRes = await client.query("SELECT reciter_id, COUNT(*) FROM ayah_audio_sync GROUP BY reciter_id");
  console.log("\nFinal Status (ayah_audio_sync):");
  syncRes.rows.forEach(row => console.log(`Reciter ${row.reciter_id}: ${row.count} ayahs`));

  await client.end();
}

finalize().catch(console.error);
