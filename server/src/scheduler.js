import cron from 'node-cron';
import { pool } from './db.js';
import { ingestAll } from './ingestAll.js';

// Cron syntax, evaluated in the container's local time. Default: daily at 03:00,
// off-peak for both the GSS API and this app's users. Override via env for testing.
const SCHEDULE = process.env.INGESTION_CRON || '0 3 * * *';

let isRunning = false;
let lastRun = null; // { startedAt, finishedAt, status: 'ok' | 'error', error? }

export const getIngestionStatus = () => ({ isRunning, lastRun });

/** Runs the full ingestion pipeline, guarding against overlapping runs (cron firing while a manual trigger is still in flight, etc). */
export const runIngestionNow = async () => {
  if (isRunning) {
    return { started: false, reason: 'Ingestion already in progress.' };
  }
  isRunning = true;
  const startedAt = new Date().toISOString();
  const client = await pool.connect();
  try {
    await ingestAll(client);
    lastRun = { startedAt, finishedAt: new Date().toISOString(), status: 'ok' };
    return { started: true, result: lastRun };
  } catch (err) {
    console.error('[scheduler] Ingestion run failed:', err);
    lastRun = { startedAt, finishedAt: new Date().toISOString(), status: 'error', error: err.message };
    return { started: true, result: lastRun };
  } finally {
    client.release();
    isRunning = false;
  }
};

export const startScheduler = () => {
  console.log(`[scheduler] Ingestion scheduled: "${SCHEDULE}" (cron syntax, container local time)`);
  cron.schedule(SCHEDULE, () => {
    console.log('[scheduler] Cron fired — starting scheduled ingestion run...');
    runIngestionNow();
  });
};
