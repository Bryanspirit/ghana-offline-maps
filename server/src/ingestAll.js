import { pathToFileURL } from 'url';
import { pool } from './db.js';
import { ingestPopulation } from './ingestPopulation.js';
import { ingestAgriculture } from './ingestAgriculture.js';
import { computeFoodSecuritySignal } from './computeFoodSecuritySignal.js';
import { ingestFinanceModel } from './ingestFinanceModel.js';

/**
 * Runs the full pipeline in dependency order: raw indicators, then the composite
 * model, then the finance-access estimates (needs gss_geo_area from ingestPopulation).
 */
export const ingestAll = async (client) => {
  await ingestPopulation(client);
  await ingestAgriculture(client);
  await computeFoodSecuritySignal(client);
  await ingestFinanceModel(client);
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const client = await pool.connect();
  try {
    await ingestAll(client);
    console.log('[ingest:all] Full pipeline complete.');
  } catch (err) {
    console.error('[ingest:all] Pipeline failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
