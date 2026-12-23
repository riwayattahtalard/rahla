// Imports a hadith collection from a JSON file into the database.
//
//   DB_URL=... node scripts/import_hadiths.js nawawi.json
//
// The file (one collection):
//   {
//     "collection": { "slug": "nawawi40", "name_ar": "الأربعون النووية", "name_en": "An-Nawawi's Forty",
//                     "name_fr": "Les quarante hadiths de an-Nawawi", "order_index": 1,
//                     "source": "where the texts come from (publisher, site, edition)",
//                     "licence": "the terms under which we may publish them" },
//     "hadiths": [ { "number": 1, "chapter": "", "text_ar": "...", "text_en": "...", "text_fr": "...",
//                    "grade": "Sahih", "reference": "al-Bukhari 1, Muslim 1907" }, ... ]
//   }
//
// Nothing is written by us: source and licence are required, and a new
// collection stays hidden until an admin publishes it (admin panel →
// Hadiths) after a scholar has reviewed it. Importing again updates the
// texts and keeps the published state.
const fs = require('fs');
const { dbClient } = require('./db');

function check(data) {
  const c = data && data.collection;
  const problems = [];
  if (!c) problems.push('"collection" is missing');
  else {
    if (!/^[a-z0-9-]{2,40}$/.test(c.slug || '')) problems.push('collection.slug: 2-40 characters a-z, 0-9, -');
    for (const k of ['name_ar', 'name_en', 'source', 'licence']) if (!String(c[k] || '').trim()) problems.push(`collection.${k} is required`);
  }
  if (!Array.isArray(data && data.hadiths) || !data.hadiths.length) problems.push('"hadiths" must be a non-empty list');
  else {
    const seen = new Set();
    data.hadiths.forEach((h, i) => {
      if (!Number.isInteger(h.number) || h.number < 1) problems.push(`hadiths[${i}].number must be a positive integer`);
      else if (seen.has(h.number)) problems.push(`hadiths[${i}]: number ${h.number} appears twice`);
      seen.add(h.number);
      if (!String(h.text_ar || '').trim()) problems.push(`hadiths[${i}].text_ar is required`);
    });
  }
  return problems;
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: DB_URL=... node scripts/import_hadiths.js <collection.json>');
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const problems = check(data);
  if (problems.length) {
    console.error(`✖ ${file}:\n  - ${problems.slice(0, 20).join('\n  - ')}`);
    process.exit(1);
  }
  const c = data.collection;
  const client = dbClient();
  await client.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`
      INSERT INTO hadith_collections (slug, name_ar, name_en, name_fr, source, licence, order_index)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (slug) DO UPDATE SET name_ar = $2, name_en = $3, name_fr = $4, source = $5, licence = $6,
        order_index = $7, updated_at = now()
      RETURNING published`,
      [c.slug, c.name_ar, c.name_en, c.name_fr || '', c.source, c.licence, c.order_index || 0]);
    for (const h of data.hadiths) {
      await client.query(`
        INSERT INTO hadiths (collection_slug, number, chapter, text_ar, text_en, text_fr, grade, reference)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (collection_slug, number) DO UPDATE SET chapter = $3, text_ar = $4, text_en = $5,
          text_fr = $6, grade = $7, reference = $8`,
        [c.slug, h.number, h.chapter || '', h.text_ar, h.text_en || '', h.text_fr || '', h.grade || '', h.reference || '']);
    }
    await client.query('COMMIT');
    console.log(`✓ ${c.slug}: ${data.hadiths.length} hadiths. ${rows[0].published
      ? 'The collection is PUBLISHED: the changes are live.'
      : 'Hidden until published in the admin panel (Hadiths).'}`);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
module.exports = { check };
