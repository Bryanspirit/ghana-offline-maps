import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { num, readMlCsv, readMlJson } from './mlOutputs.js';

const MODEL_CODE = 'food_security_signal_v1';

/**
 * Loads the food-system pressure composite from
 * server/ml/output/food_security_signal.csv. The score is computed in
 * server/ml/notebooks/03_district_insights.ipynb: 0.6 × the district's
 * population-growth percentile + 0.4 × the inverted percentile of its
 * region's agricultural-household share. The weights shown in the UI come
 * from the model card, so they always match the ones used.
 */
export const computeFoodSecuritySignal = async (client) => {
  const rows = readMlCsv('foodSecurity', 'food-security');
  if (!rows) return { computed: 0 };
  const card = readMlJson('modelCard').food_security_signal ?? {};

  const { rows: districts } = await client.query('SELECT id, name, region FROM districts');
  const idByKey = new Map(districts.map((d) => [`${d.name}|${d.region}`, d.id]));

  let computed = 0;
  for (const r of rows) {
    const id = idByKey.get(`${r.name}|${r.region}`);
    if (!id) continue;
    const cagr = num(r.cagr_pct);
    await client.query(
      `INSERT INTO predictions (district_id, model_code, score, band, inputs)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (district_id, model_code) DO UPDATE
         SET score = EXCLUDED.score, band = EXCLUDED.band, inputs = EXCLUDED.inputs, computed_at = now()`,
      [
        id,
        MODEL_CODE,
        num(r.food_security_score),
        r.food_security_band,
        JSON.stringify({
          population_growth_percentile: Number(num(r.growth_percentile).toFixed(1)),
          population_growth_cagr_pct: cagr === null ? null : Number(cagr.toFixed(3)),
          regional_agricultural_household_share_percentile: Number(num(r.agriculture_percentile).toFixed(1)),
          weights: card.weights,
          note: card.note,
          notebook: 'server/ml/notebooks/03_district_insights.ipynb',
        }),
      ]
    );
    computed += 1;
  }

  console.log(`[food-security] Loaded the composite signal for ${computed} districts.`);
  return { computed };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    await computeFoodSecuritySignal(client);
  } catch (err) {
    console.error('Food security signal load failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
