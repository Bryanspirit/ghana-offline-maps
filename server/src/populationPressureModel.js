/** Compound annual growth rate between two population counts `years` apart, as a percentage. */
export const computeCagr = (popStart, popEnd, years) => {
  if (popStart <= 0 || years <= 0) return null;
  return ((popEnd / popStart) ** (1 / years) - 1) * 100;
};

/**
 * Ranks items by `getValue(item)` ascending and returns them with a
 * `percentile` (0-100) attached — 0 is the lowest value in the set, 100 the
 * highest. Ties share the position of their first occurrence in sort order.
 */
export const rankByPercentile = (items, getValue) => {
  const sorted = [...items].sort((a, b) => getValue(a) - getValue(b));
  return sorted.map((item, idx) => ({
    ...item,
    percentile: sorted.length > 1 ? (idx / (sorted.length - 1)) * 100 : 50,
  }));
};

export const bandForPercentile = (pct) => {
  if (pct >= 75) return 'high';
  if (pct >= 50) return 'elevated';
  if (pct >= 25) return 'moderate';
  return 'low';
};
