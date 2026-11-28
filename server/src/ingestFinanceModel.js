import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { pool } from './db.js';
import { bandForPercentile, rankByPercentile } from './populationPressureModel.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ML_OUTPUT = join(__dirname, '..', 'ml', 'output');
export const ESTIMATES_PATH = join(ML_OUTPUT, 'district_estimates.csv');
export const MODEL_CARD_PATH = join(ML_OUTPUT, 'model_card.json');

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

/** Minimal CSV parser for the pipeline's own output (no quoted commas except in area names). */
export const parseCsv = (text) => {
  const lines = text.trim().split(/\r?\n/);
  const split = (line) => {
    const out = [];
    let cur = '';
    let quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const header = split(lines[0]);
  return lines.slice(1).map((line) => Object.fromEntries(split(line).map((v, i) => [header[i], v])));
};

const num = (v) => (v === '' || v === undefined || v === null ? null : Number(v));

/**
 * Loads the ML pipeline's district estimates (server/ml/output) into Postgres:
 * one indicator row per estimate, plus two map-ready predictions —
 * finance_access_v1 and green_finance_opportunity_v1. File-based, so it's a
 * no-op (not an error) when the Python pipeline hasn't been run yet.
 */
export const ingestFinanceModel = async (client) => {
  if (!existsSync(ESTIMATES_PATH)) {
    console.warn(`[finance] ${ESTIMATES_PATH} not found — run the ML pipeline (server/ml) first. Skipping.`);
    return { loaded: 0 };
  }
  const card = JSON.parse(readFileSync(MODEL_CARD_PATH, 'utf8'));
  const rows = parseCsv(readFileSync(ESTIMATES_PATH, 'utf8')).filter((r) => r.is_region !== 'True');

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

  const national = Object.fromEntries(
    ['phone_ownership_pct', 'urban_pct', 'secondary_plus_pct', 'farmer_share_pct', 'account_fin_pct'].map((col) => {
      const total = rows.reduce((s, r) => s + num(r.adults_15plus), 0);
      const weighted = rows.reduce((s, r) => s + num(r[col]) * num(r.adults_15plus), 0);
      return [col, total ? weighted / total : null];
    })
  );

  const accessRanked = rankByPercentile(rows, (r) => num(r.account_fin_pct));
  const accessPct = new Map(accessRanked.map((r) => [r.area, r.percentile]));

  let loaded = 0;
  let unmatched = 0;
  for (const row of rows) {
    const ids = idsByArea.get(row.area);
    if (!ids) { unmatched += 1; continue; }

    const profile = {
      phone_ownership_pct: num(row.phone_ownership_pct),
      urban_pct: num(row.urban_pct),
      secondary_plus_pct: num(row.secondary_plus_pct),
      farmer_share_pct: num(row.farmer_share_pct),
    };
    const nationalProfile = {
      phone_ownership_pct: national.phone_ownership_pct,
      urban_pct: national.urban_pct,
      secondary_plus_pct: national.secondary_plus_pct,
      farmer_share_pct: national.farmer_share_pct,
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
      await upsertPrediction('finance_access_v1', num(row.account_fin_pct), bandForPercentile(accessPct.get(row.area)), {
        model: card.targets.account_fin?.chosen_model,
        estimated: {
          formal_account_pct: num(row.account_fin_pct),
          any_account_pct: num(row.account_pct),
          formal_borrowing_pct: num(row.borrowed_formal_pct),
          farmer_formal_account_pct: num(row.account_fin_farmers_pct),
        },
        national_percentile: accessPct.get(row.area),
        national_formal_account_pct: national.account_fin_pct,
        profile,
        national_profile: nationalProfile,
      });

      const opportunity = num(row.green_finance_opportunity);
      await upsertPrediction('green_finance_opportunity_v1', opportunity, bandForPercentile(opportunity), {
        reachable_unbanked_farmers: num(row.reachable_unbanked_farmers),
        reachable_unbanked_farmers_pct: num(row.reachable_unbanked_farmers_pct),
        farmer_digital_info_pct: num(row.farm_info_digital_farmers_pct),
        farmers_15plus: num(row.farmers_15plus),
        weights: { reachable_unbanked_farmers: 0.7, farmer_digital_info: 0.3 },
        profile,
        national_profile: nationalProfile,
      });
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
