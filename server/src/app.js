import express from 'express';
import cors from 'cors';
import { pool } from './db.js';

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

// Bulk view for painting the choropleth without a round trip per district.
app.get('/api/districts/summary', asyncRoute(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT d.name, d.region, p.score, p.band
     FROM districts d
     JOIN predictions p ON p.district_id = d.id AND p.model_code = 'population_pressure_v1'`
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

  const { rows: indicatorRows } = await pool.query(
    `SELECT iv.indicator_code AS code, i.name, i.unit, i.category, i.source, iv.year, iv.value
     FROM indicator_values iv
     JOIN indicators i ON i.code = iv.indicator_code
     WHERE iv.district_id = $1
     ORDER BY i.category, iv.indicator_code, iv.year`,
    [district.id]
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
