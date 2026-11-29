// The API computes nothing itself. Every indicator, score and band it serves is
// read from a file written by one of the notebooks in server/ml/notebooks/,
// and output/lineage.json says which notebook. These helpers find and parse
// those files.
import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ML_OUTPUT = join(__dirname, '..', 'ml', 'output');

// file -> producing notebook (for log messages; lineage.json is the full record)
export const ML_FILES = {
  population: { path: join(ML_OUTPUT, 'district_population.csv'), notebook: '02_explore_map.ipynb' },
  estimates: { path: join(ML_OUTPUT, 'district_estimates.csv'), notebook: '03_district_insights.ipynb' },
  agriculture: { path: join(ML_OUTPUT, 'region_agriculture.csv'), notebook: '03_district_insights.ipynb' },
  foodSecurity: { path: join(ML_OUTPUT, 'food_security_signal.csv'), notebook: '03_district_insights.ipynb' },
  lending: { path: join(ML_OUTPUT, 'lending_opportunity.csv'), notebook: '04_lending_planner.ipynb' },
  modelCard: { path: join(ML_OUTPUT, 'model_card.json'), notebook: '01_credit_check.ipynb + 03_district_insights.ipynb' },
  countries: { path: join(ML_OUTPUT, 'country_indicators.json'), notebook: '05_compare_countries.ipynb' },
};

/** Minimal CSV parser for the notebooks' own output (quoted fields may contain commas). */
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

export const num = (v) => (v === '' || v === undefined || v === null ? null : Number(v));

/**
 * Reads one notebook output as rows, or returns null (with a warning naming
 * the notebook to run) when it hasn't been produced yet.
 */
export const readMlCsv = (key, tag) => {
  const { path, notebook } = ML_FILES[key];
  if (!existsSync(path)) {
    console.warn(`[${tag}] ${path} not found. Run server/ml/notebooks/${notebook} first. Skipping.`);
    return null;
  }
  return parseCsv(readFileSync(path, 'utf8'));
};

export const readMlJson = (key) => JSON.parse(readFileSync(ML_FILES[key].path, 'utf8'));
