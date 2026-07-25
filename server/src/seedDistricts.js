import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { pool } from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const geoPath = join(__dirname, '..', '..', 'src', 'geoData', 'District_272.json');

const districts = JSON.parse(readFileSync(geoPath, 'utf8'));

const run = async () => {
  const client = await pool.connect();
  try {
    let inserted = 0;
    for (const feature of districts.features) {
      const { District, Region } = feature.properties;
      const res = await client.query(
        `INSERT INTO districts (name, region) VALUES ($1, $2)
         ON CONFLICT (name, region) DO NOTHING`,
        [District, Region]
      );
      inserted += res.rowCount;
    }
    const { rows } = await client.query('SELECT count(*)::int AS count FROM districts');
    console.log(`Inserted ${inserted} new districts. Total in table: ${rows[0].count}`);
  } finally {
    client.release();
    await pool.end();
  }
};

run().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
