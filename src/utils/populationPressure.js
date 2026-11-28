// Shared between InsightsMap and GeneralPurposeMap so the choropleth and the
// insight panel always agree on what a band means and looks like.

export const BAND_COLORS = {
  low: "#0d9488",
  moderate: "#eab308",
  elevated: "#f97316",
  high: "#dc2626",
};

export const NO_DATA_COLOR = "#334155";

export const BAND_COPY = {
  low: "Lower food-system pressure than most districts — population growth is modest and/or the region has a larger agricultural base.",
  moderate: "Food-system pressure near the national middle range.",
  elevated: "Higher food-system pressure than half the country's districts — fast growth, a shrinking regional agricultural base, or both.",
  high: "Among the highest food-system pressure nationally — rapid population growth combined with a region where relatively few households farm.",
};

export const fmtInt = (n) => Number(n).toLocaleString();

export const ordinal = (n) => {
  const rounded = Math.round(n);
  const mod100 = rounded % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rounded}th`;
  switch (rounded % 10) {
    case 1: return `${rounded}st`;
    case 2: return `${rounded}nd`;
    case 3: return `${rounded}rd`;
    default: return `${rounded}th`;
  }
};
