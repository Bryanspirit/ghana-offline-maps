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
  low: "Growing slower than most districts nationally.",
  moderate: "Growing near the national middle range.",
  elevated: "Growing faster than half the country's districts.",
  high: "Among the fastest-growing districts nationally — infrastructure and food-system planning may need to keep pace.",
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
