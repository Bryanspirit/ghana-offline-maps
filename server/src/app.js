import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { startScheduler, runIngestionNow, getIngestionStatus } from './scheduler.js';
import { join } from 'path';
import { MODEL_CARD_PATH, ML_OUTPUT } from './ingestFinanceModel.js';

const app = express();
app.use(cors());
app.use(express.json());

// Express 4 doesn't catch rejections from async handlers — an unhandled
// rejection crashes the whole process on Node 20. Every route below is
// wrapped so a DB hiccup becomes a 500 response, not a dead container.
const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
}));

// Lightweight list for populating pickers/search — not the geometry, just identity.
app.get('/api/districts', asyncRoute(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, name, region, gss_geo_area IS NOT NULL AS has_data FROM districts ORDER BY region, name`
  );
  res.json(rows);
}));

// Map layers the choropleth can paint. Whitelisted so the query param can't
// be used to probe arbitrary model codes.
const MAP_MODELS = new Set(['food_security_signal_v1', 'finance_access_v1', 'green_finance_opportunity_v1']);

// Bulk view for painting the choropleth without a round trip per district.
app.get('/api/districts/summary', asyncRoute(async (req, res) => {
  const model = req.query.model || 'food_security_signal_v1';
  if (!MAP_MODELS.has(model)) {
    return res.status(400).json({ error: `Unknown model. Use one of: ${[...MAP_MODELS].join(', ')}` });
  }
  const { rows } = await pool.query(
    `SELECT d.name, d.region, p.score, p.band
     FROM districts d
     JOIN predictions p ON p.district_id = d.id AND p.model_code = $1`,
    [model]
  );
  res.json(rows);
}));

// The finance model's card: training data, CV metrics, national drivers and
// validation against Findex. Written by server/ml/notebooks/01_credit_check.ipynb + 03_district_insights.ipynb.
app.get('/api/models/finance', asyncRoute(async (_req, res) => {
  if (!existsSync(MODEL_CARD_PATH)) {
    return res.status(404).json({ error: 'Finance model has not been trained yet — run the server/ml notebooks (python run_notebooks.py).' });
  }
  res.json(JSON.parse(await readFile(MODEL_CARD_PATH, 'utf8')));
}));

// Cross-country comparison: Findex 2025 country rates + IMF FAS + World Bank
// GDP, with the cross-country driver model. Written by server/ml/notebooks/05_compare_countries.ipynb.
const COUNTRY_INDICATORS_PATH = join(ML_OUTPUT, 'country_indicators.json');
app.get('/api/countries', asyncRoute(async (_req, res) => {
  if (!existsSync(COUNTRY_INDICATORS_PATH)) {
    return res.status(404).json({ error: 'Country dataset not built yet — run server/ml/notebooks/05_compare_countries.ipynb.' });
  }
  res.json(JSON.parse(await readFile(COUNTRY_INDICATORS_PATH, 'utf8')));
}));

// District-level census indicators for the map's data layers (population,
// growth, farmers, phones...). Whitelisted: the code goes into a query.
const MAP_INDICATORS = new Set([
  'population_total', 'population_growth_cagr', 'farmer_share', 'phone_ownership',
  'urban_share', 'secondary_plus_education',
]);
app.get('/api/districts/indicator', asyncRoute(async (req, res) => {
  const { code } = req.query;
  if (!MAP_INDICATORS.has(code)) {
    return res.status(400).json({ error: `Unknown indicator. Use one of: ${[...MAP_INDICATORS].join(', ')}` });
  }
  // Latest year unless one is asked for.
  const year = Number(req.query.year) || null;
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (d.id) d.name, d.region, iv.year, iv.value::float AS value
     FROM districts d
     JOIN indicator_values iv ON iv.district_id = d.id AND iv.indicator_code = $1
     WHERE ($2::int IS NULL OR iv.year = $2)
     ORDER BY d.id, iv.year DESC`,
    [code, year]
  );
  res.json(rows);
}));

// Every district's finance estimates in one call, for the Lending Planner's
// ranked shortlist (the map summary only carries score + band).
app.get('/api/districts/finance', asyncRoute(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT d.name, d.region,
            g.score::float AS opportunity_pct, g.band AS opportunity_band,
            (g.inputs->>'reachable_unbanked_farmers')::float AS reachable_unbanked_farmers,
            (g.inputs->>'farmers_15plus')::float AS farmers,
            (g.inputs->>'farmer_digital_info_pct')::float AS farmer_digital_info_pct,
            (a.inputs->'estimated'->>'formal_account_pct')::float AS formal_account_pct,
            (a.inputs->'estimated'->>'any_account_pct')::float AS any_account_pct,
            (a.inputs->'estimated'->>'farmer_formal_account_pct')::float AS farmer_formal_account_pct,
            (a.inputs->'profile'->>'phone_ownership_pct')::float AS phone_ownership_pct,
            (a.inputs->'profile'->>'farmer_share_pct')::float AS farmer_share_pct
     FROM districts d
     JOIN predictions g ON g.district_id = d.id AND g.model_code = 'green_finance_opportunity_v1'
     JOIN predictions a ON a.district_id = d.id AND a.model_code = 'finance_access_v1'
     ORDER BY g.score DESC`
  );
  res.json(rows);
}));

app.get('/api/districts/insights', asyncRoute(async (req, res) => {
  const { name, region } = req.query;
  if (!name || !region) {
    return res.status(400).json({ error: 'name and region query params are required' });
  }

  const { rows: districtRows } = await pool.query(
    `SELECT id, name, region, gss_geo_area FROM districts WHERE name = $1 AND region = $2`,
    [name, region]
  );
  const district = districtRows[0];
  if (!district) return res.status(404).json({ error: 'District not found' });

  // Includes region-level indicators (district_id NULL) that apply to this
  // district's region as context — e.g. agricultural data, which GSS only
  // publishes at region granularity. i.admin_level tells the frontend which
  // rows are region-level so it can label them honestly rather than implying
  // they were measured at the district itself.
  const { rows: indicatorRows } = await pool.query(
    `SELECT iv.indicator_code AS code, i.name, i.unit, i.category, i.source, i.admin_level, iv.year, iv.value
     FROM indicator_values iv
     JOIN indicators i ON i.code = iv.indicator_code
     WHERE iv.district_id = $1 OR (iv.district_id IS NULL AND iv.region = $2)
     ORDER BY i.category, iv.indicator_code, iv.year`,
    [district.id, district.region]
  );

  const { rows: predictionRows } = await pool.query(
    `SELECT model_code, score, band, inputs, computed_at
     FROM predictions WHERE district_id = $1`,
    [district.id]
  );

  if (indicatorRows.length === 0 && predictionRows.length === 0) {
    return res.json({
      district,
      status: 'no_data',
      message: 'No indicators ingested yet for this district.',
      indicators: [],
      predictions: [],
    });
  }

  res.json({
    district,
    status: 'ok',
    indicators: indicatorRows,
    predictions: predictionRows,
  });
}));

app.get('/api/admin/ingestion-status', asyncRoute(async (_req, res) => {
  res.json(getIngestionStatus());
}));

// Fires ingestion in the background and returns immediately rather than
// holding the request open for the ~15-20s a full GSS pull takes — poll
// /api/admin/ingestion-status for completion. No auth: fine for local/demo
// use, but this needs to be locked down before this API is ever public.
app.post('/api/admin/ingest', asyncRoute(async (_req, res) => {
  if (getIngestionStatus().isRunning) {
    return res.status(409).json({ error: 'Ingestion already in progress.' });
  }
  runIngestionNow().catch((err) => console.error('[admin/ingest] Background run failed:', err));
  res.status(202).json({ started: true, message: 'Ingestion started — poll /api/admin/ingestion-status.' });
}));

// Express-level fallback: anything the routes' own try/catch (or asyncRoute)
// passes to next(err) lands here instead of leaking a stack trace or hanging.
app.use((err, _req, res, _next) => {
  console.error('Unhandled request error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Insights API listening on http://localhost:${PORT}`);
});

startScheduler();
