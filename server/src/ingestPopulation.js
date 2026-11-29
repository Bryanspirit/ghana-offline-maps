import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { num, readMlCsv } from './mlOutputs.js';

// Loads server/ml/output/district_population.csv, written by
// server/ml/notebooks/02_explore_map.ipynb. That notebook pulls PHC 2010 and
// 2021 from GSS StatsBank, matches the 272 map districts to GSS labels, and
// computes the growth rate and the population-pressure percentile.
const INDICATORS = [
  {
    code: 'population_total',
    name: 'Total Population',
    unit: 'persons',
    category: 'demographic',
    admin_level: 'district',
    source: 'GSS Population & Housing Census',
  },
  {
    code: 'population_growth_cagr',
    name: 'Population Growth Rate (2010-2021 CAGR)',
    unit: '% per year',
    category: 'demographic',
    admin_level: 'district',
    source: 'GSS PHC 2010 & PHC 2021',
  },
];

const upsertIndicatorDefs = async (client) => {
  for (const ind of INDICATORS) {
    await client.query(
      `INSERT INTO indicators (code, name, unit, category, admin_level, source)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, unit = EXCLUDED.unit`,
      [ind.code, ind.name, ind.unit, ind.category, ind.admin_level, ind.source]
    );
  }
};

/** Loads population, growth and population pressure per district on an open pg client. */
export const ingestPopulation = async (client) => {
  const rows = readMlCsv('population', 'population');
  if (!rows) return { loaded: 0 };

  const { rows: districts } = await client.query('SELECT id, name, region FROM districts');
  const idByKey = new Map(districts.map((d) => [`${d.name}|${d.region}`, d.id]));

  await upsertIndicatorDefs(client);

  let loaded = 0;
  let unknown = 0;
  for (const r of rows) {
    const id = idByKey.get(`${r.name}|${r.region}`);
    if (!id) { unknown += 1; continue; }
    const cagr = num(r.cagr_pct);
    if (cagr === null) continue; // the notebook couldn't match this district in both censuses

    await client.query(`UPDATE districts SET gss_geo_area = $1 WHERE id = $2`, [r.gss_area_2021, id]);
    await client.query(
      `INSERT INTO indicator_values (indicator_code, district_id, year, value)
       VALUES ('population_total', $1, 2010, $2), ('population_total', $1, 2021, $3)
       ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year) DO UPDATE SET value = EXCLUDED.value`,
      [id, num(r.population_2010), num(r.population_2021)]
    );
    await client.query(
      `INSERT INTO indicator_values (indicator_code, district_id, year, value)
       VALUES ('population_growth_cagr', $1, 2021, $2)
       ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year) DO UPDATE SET value = EXCLUDED.value`,
      [id, cagr]
    );
    await client.query(
      `INSERT INTO predictions (district_id, model_code, score, band, inputs)
       VALUES ($1, 'population_pressure_v1', $2, $3, $4)
       ON CONFLICT (district_id, model_code) DO UPDATE
         SET score = EXCLUDED.score, band = EXCLUDED.band, inputs = EXCLUDED.inputs, computed_at = now()`,
      [
        id,
        num(r.growth_percentile),
        r.growth_band,
        JSON.stringify({
          population_2010: num(r.population_2010),
          population_2021: num(r.population_2021),
          cagr_pct: Number(cagr.toFixed(3)),
          national_percentile: Number(num(r.growth_percentile).toFixed(1)),
          source: 'GSS PHC 2010 & PHC 2021 StatsBank',
          notebook: 'server/ml/notebooks/02_explore_map.ipynb',
        }),
      ]
    );
    loaded += 1;
  }

  console.log(`[population] Loaded ${loaded} districts from the Explore Map notebook output` +
    (unknown ? ` (${unknown} rows had no matching district in the database)` : '') + '.');
  return { loaded, unknown };
};

// CLI entry point: `node src/ingestPopulation.js` runs standalone against `pool`.
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    await ingestPopulation(client);
  } catch (err) {
    console.error('Ingestion failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
