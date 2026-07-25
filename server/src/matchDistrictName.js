const STOPWORDS = new Set([
  'municipal', 'metropolitan', 'assembly', 'area', 'district',
]);

const normalize = (raw) =>
  raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')       // drop parenthetical abbreviations e.g. "(STMA)"
    .replace(/[\/\-]/g, ' ')          // hyphens/slashes -> space
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word && !STOPWORDS.has(word))
    .join(' ')
    .trim();

/**
 * Matches a district name from District_272.json against a list of GSS
 * StatsBank Geographic_Area labels. Returns the original GSS label, or null
 * if no confident match was found — callers must handle the null case
 * rather than guessing, since a wrong match silently corrupts an indicator.
 */
export const matchDistrictName = (districtName, gssGeoAreaLabels) => {
  const target = normalize(districtName);

  const exact = gssGeoAreaLabels.find((label) => normalize(label) === target);
  if (exact) return exact;

  const candidates = gssGeoAreaLabels.filter((label) => {
    const n = normalize(label);
    return n.includes(target) || target.includes(n);
  });
  if (candidates.length === 0) return null;
  if (candidates.length > 1) {
    console.warn(
      `matchDistrictName: ambiguous fuzzy match for "${districtName}" — candidates: ${candidates.join(', ')}. Using "${candidates[0]}". Verify this is correct.`
    );
  }
  return candidates[0];
};
