import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCagr, rankByPercentile, bandForPercentile } from '../src/populationPressureModel.js';

test('computeCagr matches a known doubling over 10 years (~7.18%/yr)', () => {
  const cagr = computeCagr(100, 200, 10);
  assert.ok(Math.abs(cagr - 7.177) < 0.01, `expected ~7.177, got ${cagr}`);
});

test('computeCagr is negative for population decline', () => {
  const cagr = computeCagr(200, 100, 10);
  assert.ok(cagr < 0);
});

test('computeCagr returns null for non-positive starting population or years', () => {
  assert.equal(computeCagr(0, 100, 10), null);
  assert.equal(computeCagr(100, 100, 0), null);
});

test('rankByPercentile assigns 0 to the lowest and 100 to the highest', () => {
  const items = [{ v: 5 }, { v: 1 }, { v: 9 }];
  const ranked = rankByPercentile(items, (i) => i.v);
  const byValue = Object.fromEntries(ranked.map((r) => [r.v, r.percentile]));
  assert.equal(byValue[1], 0);
  assert.equal(byValue[9], 100);
  assert.equal(byValue[5], 50);
});

test('rankByPercentile handles a single item without dividing by zero', () => {
  const ranked = rankByPercentile([{ v: 42 }], (i) => i.v);
  assert.equal(ranked[0].percentile, 50);
});

test('bandForPercentile boundaries', () => {
  assert.equal(bandForPercentile(0), 'low');
  assert.equal(bandForPercentile(24.9), 'low');
  assert.equal(bandForPercentile(25), 'moderate');
  assert.equal(bandForPercentile(49.9), 'moderate');
  assert.equal(bandForPercentile(50), 'elevated');
  assert.equal(bandForPercentile(74.9), 'elevated');
  assert.equal(bandForPercentile(75), 'high');
  assert.equal(bandForPercentile(100), 'high');
});
