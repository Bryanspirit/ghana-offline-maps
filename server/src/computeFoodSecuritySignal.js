import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { rankByPercentile, bandForPercentile } from './populationPressureModel.js';

const MODEL_CODE = 'food_security_signal_v1';

// Composite weights. Growth pressure is a real district-level measurement;
// agricultural coverage is regional context applied to every district in
// that region, so it's deliberately weighted lower — see the methodology
// text in DistrictInsightPanel for the honesty caveat this comes with.
const GROWTH_WEIGHT = 0.6;
const AGRICULTURE_WEIGHT = 0.4;

/**
 * Combines the district-level population-growth percentile with the
 * region-level agricultural-household-share percentile into one composite
 * signal. Requires ingestPopulation and ingestAgriculture to have already
 * run — reads their outputs from indicator_values/predictions rather than
 * recomputing them.
 */
export const computeFoodSecuritySignal = async (client) => {
  console.log('[food-security] Loading population pressure per district...');
  const { rows: growthRows } = await client.query(
    `SELECT d.id AS district_id, d.region, p.score AS growth_percentile, p.inputs->>'cagr_pct' AS cagr_pct
     FROM districts d
     JOIN predictions p ON p.district_id = d.id AND p.model_code = 'population_pressure_v1'`
  );

  console.log('[food-security] Loading agricultural household share per region...');
  const { rows: agRows } = await client.query(
    `SELECT region, value FROM indicator_values WHERE indicator_code = 'agricultural_household_share' AND year = 2021`
  );
  if (agRows.length === 0) {
    console.warn('[food-security] No agricultural data found — run ingest:agriculture first. Skipping.');
    return { computed: 0 };
  }
  const agRanked = rankByPercentile(agRows, (r) => Number(r.value));
  const agPercentileByRegion = Object.fromEntries(agRanked.map((r) => [r.region, r.percentile]));

  let computed = 0;
  for (const row of growthRows) {
    const agPercentile = agPercentileByRegion[row.region];
    if (agPercentile === undefined) continue; // region has no agriculture data yet

    const growthPercentile = Number(row.growth_percentile);
    // Lower agricultural self-sufficiency (relative to other regions) reads
    // as *higher* pressure on the food system, so this inverts the percentile.
    const agriculturePressure = 100 - agPercentile;
    const compositeScore = GROWTH_WEIGHT * growthPercentile + AGRICULTURE_WEIGHT * agriculturePressure;

    await client.query(
      `INSERT INTO predictions (district_id, model_code, score, band, inputs)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (district_id, model_code) DO UPDATE
         SET score = EXCLUDED.score, band = EXCLUDED.band, inputs = EXCLUDED.inputs, computed_at = now()`,
      [
        row.district_id,
        MODEL_CODE,
        compositeScore,
        bandForPercentile(compositeScore),
        JSON.stringify({
          population_growth_percentile: Number(growthPercentile.toFixed(1)),
          population_growth_cagr_pct: row.cagr_pct ? Number(row.cagr_pct) : null,
          regional_agricultural_household_share_percentile: Number(agPercentile.toFixed(1)),
          weights: { population_growth: GROWTH_WEIGHT, agricultural_coverage: AGRICULTURE_WEIGHT },
          note: 'Agricultural share is regional context (GCA is only published at region level), applied to every district in that region — not a district-measured figure.',
        }),
      ]
    );
    computed += 1;
  }

  console.log(`[food-security] Computed composite signal for ${computed} districts.`);
  return { computed };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    await computeFoodSecuritySignal(client);
  } catch (err) {
    console.error('Food security signal computation failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
