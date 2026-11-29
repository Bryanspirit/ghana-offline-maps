import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, FINANCE_INDICATORS } from '../src/ingestFinanceModel.js';

test('parseCsv reads the pipeline output, keeping quoted commas inside area names', () => {
  const rows = parseCsv('area,is_region,account_fin_pct\r\n"Ho, West",False,61.5\nAshanti,True,70\n');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { area: 'Ho, West', is_region: 'False', account_fin_pct: '61.5' });
  assert.equal(rows[1].is_region, 'True');
});

test('every finance indicator maps to a unique code', () => {
  const codes = FINANCE_INDICATORS.map((i) => i.code);
  assert.equal(new Set(codes).size, codes.length);
});
