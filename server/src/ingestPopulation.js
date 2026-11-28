import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { fetchTableMetadata, queryTable, extractDimensionValues } from './gssClient.js';
import { matchDistrictName } from './matchDistrictName.js';
import { computeCagr, rankByPercentile, bandForPercentile } from './populationPressureModel.js';

const TABLE_2021 = 'PHC%202021%20StatsBank/Population/population_table.px';
const TABLE_2010 = 'PHC2010/Population/ethnic_table.px';
const CENSUS_YEARS_APART = 2021 - 2010;

const INDICATORS = [
  {
    code: 'population_total',
    name: 'Total Population',
    unit: 'persons',
    category: 'demographic',
    admin_level: 'district',
    source: 'GSS Population & Housing Census',
  },
  {
    code: 'population_growth_cagr',
    name: 'Population Growth Rate (2010-2021 CAGR)',
    unit: '% per year',
    category: 'demographic',
    admin_level: 'district',
    source: 'GSS PHC 2010 & PHC 2021',
  },
];

const upsertIndicatorDefs = async (client) => {
  for (const ind of INDICATORS) {
    await client.query(
      `INSERT INTO indicators (code, name, unit, category, admin_level, source)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, unit = EXCLUDED.unit`,
      [ind.code, ind.name, ind.unit, ind.category, ind.admin_level, ind.source]
    );
  }
};

/** Runs the full population ingestion + population-pressure ranking on an open pg client. */
export const ingestPopulation = async (client) => {
  console.log('[population] Loading districts...');
  const { rows: districts } = await client.query('SELECT id, name, region FROM districts ORDER BY id');

  console.log('[population] Fetching GSS geographic area labels (2021 & 2010)...');
  const meta2021 = await fetchTableMetadata(TABLE_2021);
  const meta2010 = await fetchTableMetadata(TABLE_2010);
  const geo2021 = meta2021.variables.find((v) => v.code === 'Geographic_Area').values;
  const geo2010 = meta2010.variables.find((v) => v.code === 'Geographic_Area').values;

  const matched = districts.map((d) => ({
    ...d,
    label2021: matchDistrictName(d.name, geo2021),
    label2010: matchDistrictName(d.name, geo2010),
  }));

  const usable = matched.filter((d) => d.label2021 && d.label2010);
  const unmatched = matched.filter((d) => !d.label2021 || !d.label2010);
  console.log(`[population] Matched both censuses for ${usable.length}/${districts.length} districts.`);
  if (unmatched.length) {
    console.log(`[population] Unmatched (${unmatched.length}), skipped:`, unmatched.map((d) => d.name).join(', '));
  }

  console.log('[population] Querying 2021 total population...');
  const result2021 = await queryTable(TABLE_2021, [
    { code: 'Age', selection: { filter: 'item', values: ['All ages'] } },
    { code: 'Locality', selection: { filter: 'item', values: ['All Locality Types'] } },
    { code: 'Education', selection: { filter: 'item', values: ['Total'] } },
    { code: 'Sex', selection: { filter: 'item', values: ['Both sexes'] } },
    { code: 'Geographic_Area', selection: { filter: 'item', values: usable.map((d) => d.label2021) } },
  ]);
  const values2021 = extractDimensionValues(result2021, 'Geographic_Area');

  console.log('[population] Querying 2010 total population...');
  const result2010 = await queryTable(TABLE_2010, [
    { code: 'Ethnicity', selection: { filter: 'item', values: ['Total'] } },
    { code: 'Education', selection: { filter: 'item', values: ['Total'] } },
    { code: 'Locality', selection: { filter: 'item', values: ['All Locality Types'] } },
    { code: 'Sex', selection: { filter: 'item', values: ['Both sexes'] } },
    { code: 'Age', selection: { filter: 'item', values: ['All ages'] } },
    { code: 'Geographic_Area', selection: { filter: 'item', values: usable.map((d) => d.label2010) } },
  ]);
  const values2010 = extractDimensionValues(result2010, 'Geographic_Area');

  await upsertIndicatorDefs(client);

  const computed = [];
  for (const d of usable) {
    const pop2021 = values2021[d.label2021.trim()];
    const pop2010 = values2010[d.label2010.trim()];
    if (!pop2021 || !pop2010) continue;
    const cagrPct = computeCagr(pop2010, pop2021, CENSUS_YEARS_APART);
    if (cagrPct === null) continue;
    computed.push({ ...d, pop2021, pop2010, cagrPct });
  }
  console.log(`[population] Computed growth rate for ${computed.length} districts.`);

  const ranked = rankByPercentile(computed, (d) => d.cagrPct);

  for (const d of ranked) {
    await client.query(`UPDATE districts SET gss_geo_area = $1 WHERE id = $2`, [d.label2021, d.id]);
    await client.query(
      `INSERT INTO indicator_values (indicator_code, district_id, year, value)
       VALUES ('population_total', $1, 2010, $2), ('population_total', $1, 2021, $3)
       ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year) DO UPDATE SET value = EXCLUDED.value`,
      [d.id, d.pop2010, d.pop2021]
    );
    await client.query(
      `INSERT INTO indicator_values (indicator_code, district_id, year, value)
       VALUES ('population_growth_cagr', $1, 2021, $2)
       ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year) DO UPDATE SET value = EXCLUDED.value`,
      [d.id, d.cagrPct]
    );
    await client.query(
      `INSERT INTO predictions (district_id, model_code, score, band, inputs)
       VALUES ($1, 'population_pressure_v1', $2, $3, $4)
       ON CONFLICT (district_id, model_code) DO UPDATE
         SET score = EXCLUDED.score, band = EXCLUDED.band, inputs = EXCLUDED.inputs, computed_at = now()`,
      [
        d.id,
        d.percentile,
        bandForPercentile(d.percentile),
        JSON.stringify({
          population_2010: d.pop2010,
          population_2021: d.pop2021,
          cagr_pct: Number(d.cagrPct.toFixed(3)),
          national_percentile: Number(d.percentile.toFixed(1)),
          source: 'GSS PHC 2010 & PHC 2021 StatsBank',
        }),
      ]
    );
  }

  console.log('[population] Ingestion complete.');
  return { matched: usable.length, computed: computed.length, unmatched: unmatched.length };
};

// CLI entry point: `node src/ingestPopulation.js` runs standalone against `pool`.
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    await ingestPopulation(client);
  } catch (err) {
    console.error('Ingestion failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
