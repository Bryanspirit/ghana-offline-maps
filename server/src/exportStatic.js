// Exports every API response the frontend reads into static JSON files under
// public/static-api/, so the app can be hosted with no backend or database
// (frontend built with VITE_STATIC_DATA=true; see src/utils/api.js).
//
// Reads from a running API so the files are byte-for-byte what the live app
// would receive:   npm start   (in another terminal), then
//                  npm run export:static
import { mkdir, rm, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', '..', 'public', 'static-api');
const API = process.env.API_BASE || 'http://localhost:4000';

const MODELS = ['food_security_signal_v1', 'finance_access_v1', 'green_finance_opportunity_v1'];
const INDICATORS = [
  'population_total', 'population_growth_cagr', 'farmer_share', 'phone_ownership',
  'urban_share', 'secondary_plus_education',
];
const YEARS = [2010, 2021];

/** Must match slug() in src/utils/api.js. */
export const slug = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const get = async (path) => {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json();
};

const save = async (rel, data) => {
  const file = join(OUT, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
};

const main = async () => {
  await get('/api/health').catch(() => {
    throw new Error(`No API at ${API}. Start it first (npm start in server/).`);
  });
  await rm(OUT, { recursive: true, force: true });

  for (const model of MODELS) {
    await save(`districts/summary/${slug(model)}.json`, await get(`/api/districts/summary?model=${model}`));
  }
  await save('districts/finance.json', await get('/api/districts/finance'));

  for (const code of INDICATORS) {
    await save(`districts/indicator/${slug(code)}.json`, await get(`/api/districts/indicator?code=${code}`));
    for (const year of YEARS) {
      const rows = await get(`/api/districts/indicator?code=${code}&year=${year}`);
      if (rows.length) await save(`districts/indicator/${slug(code)}-${year}.json`, rows);
    }
  }

  const districts = await get('/api/districts');
  for (const d of districts) {
    const q = `name=${encodeURIComponent(d.name)}&region=${encodeURIComponent(d.region)}`;
    await save(`districts/insights/${slug(d.region)}--${slug(d.name)}.json`, await get(`/api/districts/insights?${q}`));
  }

  await save('models/finance.json', await get('/api/models/finance'));
  await save('countries.json', await get('/api/countries'));
  console.log(`[export:static] Wrote ${districts.length} district files + summaries to ${OUT}`);
};

main().catch((err) => {
  console.error('[export:static] Failed:', err.message);
  process.exitCode = 1;
});
