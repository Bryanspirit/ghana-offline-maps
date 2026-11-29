import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { num, readMlCsv } from './mlOutputs.js';

// Loads server/ml/output/region_agriculture.csv, written by
// server/ml/notebooks/03_district_insights.ipynb from the GSS Census of
// Agriculture. GSS publishes it only by region, so this indicator is regional
// context applied to every district in that region, not a district-measured
// figure. DistrictInsightPanel labels it that way.
const INDICATOR = {
  code: 'agricultural_household_share',
  name: 'Population in Agricultural Households (share of region)',
  unit: '%',
  category: 'agriculture',
  admin_level: 'region',
  source: 'GSS Ghana Census of Agriculture 2021 + PHC 2021',
};

/** Loads the agricultural-household share (region-level) on an open pg client. */
export const ingestAgriculture = async (client) => {
  const rows = readMlCsv('agriculture', 'agriculture');
  if (!rows) return [];

  await client.query(
    `INSERT INTO indicators (code, name, unit, category, admin_level, source)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, unit = EXCLUDED.unit`,
    [INDICATOR.code, INDICATOR.name, INDICATOR.unit, INDICATOR.category, INDICATOR.admin_level, INDICATOR.source]
  );

  for (const r of rows) {
    await client.query(
      `INSERT INTO indicator_values (indicator_code, region, year, value)
       VALUES ($1, $2, 2021, $3)
       ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year) DO UPDATE
         SET value = EXCLUDED.value`,
      [INDICATOR.code, r.region, num(r.agricultural_household_share_pct)]
    );
  }

  console.log(`[agriculture] Loaded ${rows.length} regions from the District Insights notebook output.`);
  return rows.map((r) => ({
    region: r.region,
    sharePct: num(r.agricultural_household_share_pct),
    percentile: num(r.agriculture_percentile),
  }));
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    const ranked = await ingestAgriculture(client);
    console.table(
      ranked.map((r) => ({ region: r.region, sharePct: r.sharePct.toFixed(1), percentile: r.percentile.toFixed(1) }))
    );
  } catch (err) {
    console.error('Agriculture ingestion failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
