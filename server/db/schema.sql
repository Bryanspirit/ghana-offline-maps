-- Admin boundaries. Geometry itself stays in the frontend's GeoJSON (District_272.json,
-- gh-regions.json) for now; this table is the join key between that geometry and indicator data.
CREATE TABLE IF NOT EXISTS districts (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,               -- matches District_272.json properties.District
  region TEXT NOT NULL,             -- matches District_272.json properties.Region
  gss_geo_area TEXT,                -- matched name in GSS StatsBank Geographic_Area dimension, NULL if unmatched
  UNIQUE (name, region)
);

-- Catalog of every indicator we track, regardless of source or admin level it's measured at.
CREATE TABLE IF NOT EXISTS indicators (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  unit TEXT,
  category TEXT NOT NULL,           -- e.g. 'demographic', 'agriculture', 'infrastructure'
  admin_level TEXT NOT NULL,        -- 'district' | 'region' | 'national' — the true measured granularity
  source TEXT NOT NULL              -- e.g. 'GSS PHC 2021', 'GSS PHC 2010', 'World Bank'
);

-- One row per (indicator, admin unit, year). Time series lives here so trends and
-- "as of when data updates" are first-class, not an afterthought.
CREATE TABLE IF NOT EXISTS indicator_values (
  id SERIAL PRIMARY KEY,
  indicator_code TEXT NOT NULL REFERENCES indicators(code),
  district_id INTEGER REFERENCES districts(id),   -- set when admin_level = 'district'
  region TEXT,                                    -- set when admin_level = 'region' (or as regional context for a district)
  year INTEGER NOT NULL,
  value NUMERIC NOT NULL,
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A plain UNIQUE(indicator_code, district_id, region, year) doesn't work for
-- region-level rows: district_id is NULL there, and Postgres treats NULL as
-- never equal to NULL, so it wouldn't catch duplicates and ON CONFLICT
-- upserts would silently insert a new row every re-ingest. COALESCE to a
-- sentinel so the index — and ON CONFLICT targeting it — actually holds.
ALTER TABLE indicator_values DROP CONSTRAINT IF EXISTS indicator_values_indicator_code_district_id_region_year_key;
DROP INDEX IF EXISTS idx_indicator_values_unique;
CREATE UNIQUE INDEX idx_indicator_values_unique
  ON indicator_values (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year);

-- Model/composite outputs, always traceable back to the indicator versions that produced them.
CREATE TABLE IF NOT EXISTS predictions (
  id SERIAL PRIMARY KEY,
  district_id INTEGER NOT NULL REFERENCES districts(id),
  model_code TEXT NOT NULL,          -- e.g. 'population_pressure_v1'
  score NUMERIC NOT NULL,
  band TEXT NOT NULL,                -- 'low' | 'moderate' | 'elevated' | 'high'
  inputs JSONB NOT NULL,             -- indicator codes + years + values used, for provenance display
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (district_id, model_code)
);

CREATE INDEX IF NOT EXISTS idx_indicator_values_lookup ON indicator_values (indicator_code, district_id, year);
