import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { fetchTableMetadata, queryTable, extractDimensionValues } from './gssClient.js';
import { matchDistrictName } from './matchDistrictName.js';
import { rankByPercentile } from './populationPressureModel.js';

// Ghana Census of Agriculture is only published at region granularity — this
// indicator applies as regional context to every district in that region,
// not a district-measured figure. See DistrictInsightPanel for how that's
// labeled in the UI.
const TABLE_AG_HOUSEHOLDS =
  'Ghana%20Census%20of%20Agriculture%20(GCA)/Socio-Demographic%20Characteristics/table_3.2.px';
const TABLE_POPULATION = 'PHC%202021%20StatsBank/Population/population_table.px';

const INDICATOR = {
  code: 'agricultural_household_share',
  name: 'Population in Agricultural Households (share of region)',
  unit: '%',
  category: 'agriculture',
  admin_level: 'region',
  source: 'GSS Ghana Census of Agriculture 2021 + PHC 2021',
};

/** Runs the agricultural-household-share ingestion (region-level) on an open pg client. */
export const ingestAgriculture = async (client) => {
  console.log('[agriculture] Fetching region labels...');
  const metaAg = await fetchTableMetadata(TABLE_AG_HOUSEHOLDS);
  const metaPop = await fetchTableMetadata(TABLE_POPULATION);
  const regionsAg = metaAg.variables.find((v) => v.code === 'Region').values.filter((r) => r !== 'Ghana');
  const geoPop = metaPop.variables.find((v) => v.code === 'Geographic_Area').values;

  // Both are official GSS region names, but match by name rather than assume
  // identical spelling — GSS labels have drifted before (see District_272 vs
  // StatsBank naming quirks already handled in matchDistrictName).
  const regionPairs = regionsAg
    .map((r) => ({ gcaLabel: r, phcLabel: matchDistrictName(r, geoPop) }))
    .filter((r) => r.phcLabel);
  console.log(`[agriculture] Matched ${regionPairs.length}/${regionsAg.length} regions.`);

  console.log('[agriculture] Querying agricultural household population...');
  const agResult = await queryTable(TABLE_AG_HOUSEHOLDS, [
    { code: 'Age_group', selection: { filter: 'item', values: ['Total'] } },
    { code: 'Locality', selection: { filter: 'item', values: ['Total'] } },
    { code: 'Sex', selection: { filter: 'item', values: ['Both Sexes'] } },
    { code: 'Region', selection: { filter: 'item', values: regionPairs.map((r) => r.gcaLabel) } },
  ]);
  const agValues = extractDimensionValues(agResult, 'Region');

  console.log('[agriculture] Querying total regional population...');
  const popResult = await queryTable(TABLE_POPULATION, [
    { code: 'Age', selection: { filter: 'item', values: ['All ages'] } },
    { code: 'Locality', selection: { filter: 'item', values: ['All Locality Types'] } },
    { code: 'Education', selection: { filter: 'item', values: ['Total'] } },
    { code: 'Sex', selection: { filter: 'item', values: ['Both sexes'] } },
    { code: 'Geographic_Area', selection: { filter: 'item', values: regionPairs.map((r) => r.phcLabel) } },
  ]);
  const popValues = extractDimensionValues(popResult, 'Geographic_Area');

  await client.query(
    `INSERT INTO indicators (code, name, unit, category, admin_level, source)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, unit = EXCLUDED.unit`,
    [INDICATOR.code, INDICATOR.name, INDICATOR.unit, INDICATOR.category, INDICATOR.admin_level, INDICATOR.source]
  );

  const computed = [];
  for (const { gcaLabel, phcLabel } of regionPairs) {
    const agPop = agValues[gcaLabel.trim()];
    const totalPop = popValues[phcLabel.trim()];
    if (!agPop || !totalPop) continue;
    // Households can include members whose primary residence classification
    // differs from the census total in edge cases — clamp defensively.
    const sharePct = Math.min((agPop / totalPop) * 100, 100);
    computed.push({ region: gcaLabel.trim(), sharePct });
  }
  console.log(`[agriculture] Computed share for ${computed.length}/${regionPairs.length} regions.`);

  for (const { region, sharePct } of computed) {
    await client.query(
      `INSERT INTO indicator_values (indicator_code, region, year, value)
       VALUES ($1, $2, 2021, $3)
       ON CONFLICT (indicator_code, COALESCE(district_id, -1), COALESCE(region, ''), year) DO UPDATE
         SET value = EXCLUDED.value`,
      [INDICATOR.code, region, sharePct]
    );
  }

  console.log('[agriculture] Ingestion complete.');
  return rankByPercentile(computed, (d) => d.sharePct);
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    const ranked = await ingestAgriculture(client);
    console.table(
      ranked.map((r) => ({ region: r.region, sharePct: r.sharePct.toFixed(1), percentile: r.percentile.toFixed(1) }))
    );
  } catch (err) {
    console.error('Agriculture ingestion failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
