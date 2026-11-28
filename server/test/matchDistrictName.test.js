import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchDistrictName } from '../src/matchDistrictName.js';

test('matches an exact name after normalization', () => {
  assert.equal(matchDistrictName('Ada East', ['Ghana', 'Ada East', 'Ada West']), 'Ada East');
});

test('strips "Municipal"/"Metropolitan"/etc. before comparing', () => {
  assert.equal(matchDistrictName('Jomoro', ['Jomoro Municipal', 'Ellembelle']), 'Jomoro Municipal');
});

test('ignores leading/trailing whitespace quirks in GSS labels', () => {
  assert.equal(matchDistrictName('Ahanta West', ['       Ahanta West Municipal']), '       Ahanta West Municipal');
});

test('does not false-positive match a short name against an unrelated longer one', () => {
  // Regression test: "wa" is a substring of "atwima", but Wa Municipal is a
  // real, unrelated district in a different region — it must not match.
  const result = matchDistrictName('Atwima Nwabiagya South Municipal', [
    'Atwima Nwabiagya Municipal',
    'Wa Municipal',
  ]);
  assert.equal(result, 'Atwima Nwabiagya Municipal');
});

test('returns null when nothing matches, rather than guessing', () => {
  assert.equal(matchDistrictName('Nonexistent District', ['Ada East', 'Ada West']), null);
});

test('handles hyphenated names', () => {
  assert.equal(
    matchDistrictName('Prestea Huni Valley', ['Prestea/Huni Valley Municipal']),
    'Prestea/Huni Valley Municipal'
  );
});
