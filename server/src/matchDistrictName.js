const STOPWORDS = new Set([
  'municipal', 'metropolitan', 'assembly', 'area', 'district',
]);

const normalizeWords = (raw) =>
  raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')       // drop parenthetical abbreviations e.g. "(STMA)"
    .replace(/[\/\-]/g, ' ')          // hyphens/slashes -> space
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word && !STOPWORDS.has(word));

const normalize = (raw) => normalizeWords(raw).join(' ').trim();

// Whole-word containment: every word of `shorter` must appear as a whole
// word in `longer`. Plain substring matching (e.g. "wa".includes-style)
// false-positives on short names — "Wa Municipal" would otherwise match
// "Atwima Nwabiagya" purely because "wa" occurs inside "atwima".
const wordsContain = (longerWords, shorterWords) =>
  shorterWords.length > 0 && shorterWords.every((w) => longerWords.includes(w));

/**
 * Matches a district name from District_272.json against a list of GSS
 * StatsBank Geographic_Area labels. Returns the original GSS label, or null
 * if no confident match was found — callers must handle the null case
 * rather than guessing, since a wrong match silently corrupts an indicator.
 */
export const matchDistrictName = (districtName, gssGeoAreaLabels) => {
  const target = normalize(districtName);
  const targetWords = normalizeWords(districtName);

  const exact = gssGeoAreaLabels.find((label) => normalize(label) === target);
  if (exact) return exact;

  const candidates = gssGeoAreaLabels.filter((label) => {
    const labelWords = normalizeWords(label);
    return wordsContain(labelWords, targetWords) || wordsContain(targetWords, labelWords);
  });
  if (candidates.length === 0) return null;
  if (candidates.length > 1) {
    console.warn(
      `matchDistrictName: ambiguous fuzzy match for "${districtName}" — candidates: ${candidates.join(', ')}. Using "${candidates[0]}". Verify this is correct.`
    );
  }
  return candidates[0];
};
