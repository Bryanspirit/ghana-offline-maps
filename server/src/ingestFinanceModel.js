import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { ML_FILES, ML_OUTPUT, num, parseCsv, readMlCsv, readMlJson } from './mlOutputs.js';

// Re-exported for app.js and the tests.
export { ML_OUTPUT, parseCsv };
export const ESTIMATES_PATH = ML_FILES.estimates.path;
export const MODEL_CARD_PATH = ML_FILES.modelCard.path;

const MRP_SOURCE = 'AgriPulse MRP model: World Bank Findex 2025 × GSS PHC 2021';
const CENSUS_SOURCE = 'GSS PHC 2021 (ICT + industry cubes)';

// CSV column -> indicator catalog entry. Estimated rates are dated to the
// Findex survey year (2024); census-derived shares to the census year (2021).
export const FINANCE_INDICATORS = [
  { column: 'account_fin_pct', code: 'est_formal_account', name: 'Adults with a formal financial account (estimated)', unit: '%', category: 'finance', source: MRP_SOURCE, year: 2024 },
  { column: 'account_pct', code: 'est_any_account', name: 'Adults with any account incl. mobile money (estimated)', unit: '%', category: 'finance', source: MRP_SOURCE, year: 2024 },
  { column: 'borrowed_formal_pct', code: 'est_formal_borrowing', name: 'Adults who borrowed formally in the past year (estimated)', unit: '%', category: 'finance', source: MRP_SOURCE, year: 2024 },
  { column: 'account_fin_farmers_pct', code: 'est_farmer_formal_account', name: 'Farmers with a formal financial account (estimated)', unit: '%', category: 'finance', source: MRP_SOURCE, year: 2024 },
  { column: 'farm_info_digital_farmers_pct', code: 'est_farmer_digital_info', name: 'Farmers using phone/internet for weather or farming info (estimated)', unit: '%', category: 'sustainability', source: MRP_SOURCE, year: 2024 },
  { column: 'reachable_unbanked_farmers', code: 'reachable_unbanked_farmers', name: 'Farmers with a phone but no formal account (estimated)', unit: 'people', category: 'finance', source: MRP_SOURCE, year: 2024 },
  { column: 'phone_ownership_pct', code: 'phone_ownership', name: 'Adults owning a mobile phone', unit: '%', category: 'digital', source: CENSUS_SOURCE, year: 2021 },
  { column: 'farmer_share_pct', code: 'farmer_share', name: 'Adults employed in agriculture, forestry & fishing', unit: '%', category: 'agriculture', source: CENSUS_SOURCE, year: 2021 },
  { column: 'secondary_plus_pct', code: 'secondary_plus_education', name: 'Adults with secondary education or higher', unit: '%', category: 'demographic', source: CENSUS_SOURCE, year: 2021 },
  { column: 'urban_pct', code: 'urban_share', name: 'Adults living in urban localities', unit: '%', category: 'demographic', source: CENSUS_SOURCE, year: 2021 },
];

/**
 * Loads the notebooks' district outputs into Postgres: one indicator row per
 * estimate, plus two map-ready predictions.
 *   finance_access_v1            <- district_estimates.csv  (03_district_insights.ipynb)
 *   green_finance_opportunity_v1 <- lending_opportunity.csv (04_lending_planner.ipynb)
 * Scores, percentiles, bands and the national profile are all computed in the
 * notebooks. This only joins them to districts. It's a no-op (not an error)
 * when the notebooks haven't been run yet.
 */
export const ingestFinanceModel = async (client) => {
  const estimates = readMlCsv('estimates', 'finance');
  const lending = readMlCsv('lending', 'finance');
  if (!estimates || !lending) return { loaded: 0 };
  const card = readMlJson('modelCard');
  const rows = estimates.filter((r) => r.is_region !== 'True');
  const lendingByArea = new Map(lending.map((r) => [r.area, r]));
  const national = card.national_profile;
  const greenWeights = card.green_finance_opportunity?.weights;

  const { rows: districts } = await client.query(
    `SELECT id, gss_geo_area FROM districts WHERE gss_geo_area IS NOT NULL`
  );
  const idsByArea = new Map();
  districts.forEach((d) => {
    const ids = idsByArea.get(d.gss_geo_area) || [];
    ids.push(d.id);
    idsByArea.set(d.gss_geo_area, ids);
  });

  for (const ind of FINANCE_INDICATORS) {
    await client.query(
      `INSERT INTO indicators (code, name, unit, category, admin_level, source)
       VALUES ($1, $2, $3, $4, 'district', $5)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, unit = EXCLUDED.unit,
         category = EXCLUDED.category, source = EXCLUDED.source`,
      [ind.code, ind.name, ind.unit, ind.category, ind.source]
    );
  }

  const nationalProfile = {
    phone_ownership_pct: national.phone_ownership_pct,
    urban_pct: national.urban_pct,
    secondary_plus_pct: national.secondary_plus_pct,
    farmer_share_pct: national.farmer_share_pct,
  };

  let loaded = 0;
  let unmatched = 0;
  for (const row of rows) {
    const ids = idsByArea.get(row.area);
    if (!ids) { unmatched += 1; continue; }
    const green = lendingByArea.get(row.area);

    const profile = {
      phone_ownership_pct: num(row.phone_ownership_pct),
      urban_pct: num(row.urban_pct),
      secondary_plus_pct: num(row.secondary_plus_pct),
      farmer_share_pct: num(row.farmer_share_pct),
    };

    for (const id of ids) {
      for (const ind of FINANCE_INDICATORS) {
        const value = num(row[ind.column]);
        if (value === null || Number.isNaN(value)) continue;
        await client.query(
          `INSERT INTO indicator_values (indicator_code, district_id, region, year, value)
           VALUES ($1, $2, NULL, $3, $4)
           ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year)
           DO UPDATE SET value = EXCLUDED.value, ingested_at = now()`,
          [ind.code, id, ind.year, value]
        );
      }

      const upsertPrediction = (modelCode, score, band, inputs) => client.query(
        `INSERT INTO predictions (district_id, model_code, score, band, inputs)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (district_id, model_code)
         DO UPDATE SET score = EXCLUDED.score, band = EXCLUDED.band, inputs = EXCLUDED.inputs, computed_at = now()`,
        [id, modelCode, score, band, JSON.stringify(inputs)]
      );

      // Score is the estimated formal-account rate itself (a real %), band is
      // its national percentile — "low" means low access relative to Ghana.
      await upsertPrediction('finance_access_v1', num(row.account_fin_pct), row.finance_access_band, {
        model: card.targets.account_fin?.chosen_model,
        estimated: {
          formal_account_pct: num(row.account_fin_pct),
          any_account_pct: num(row.account_pct),
          formal_borrowing_pct: num(row.borrowed_formal_pct),
          farmer_formal_account_pct: num(row.account_fin_farmers_pct),
        },
        national_percentile: num(row.finance_access_percentile),
        national_formal_account_pct: national.account_fin_pct,
        profile,
        national_profile: nationalProfile,
      });

      if (green) {
        await upsertPrediction('green_finance_opportunity_v1', num(green.green_finance_opportunity), green.green_finance_band, {
          reachable_unbanked_farmers: num(green.reachable_unbanked_farmers),
          reachable_unbanked_farmers_pct: num(green.reachable_unbanked_farmers_pct),
          farmer_digital_info_pct: num(green.farm_info_digital_farmers_pct),
          farmers_15plus: num(green.farmers_15plus),
          weights: greenWeights,
          profile,
          national_profile: nationalProfile,
        });
      }
      loaded += 1;
    }
  }
  console.log(`[finance] Loaded estimates for ${loaded} districts (${unmatched} GSS areas had no matching district).`);
  return { loaded, unmatched };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    await ingestFinanceModel(client);
  } catch (err) {
    console.error('[finance] Ingestion failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
