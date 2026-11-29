// One entry per choropleth the Insights map can show. The hook, legend, hover
// tooltip and side panel all read from here so a band always means — and looks
// like — the same thing everywhere.
import { BAND_COLORS, BAND_COPY } from "./populationPressure";
import { districtAreaKm2 } from "./districtLookup";

export const BANDS = ["low", "moderate", "elevated", "high"];

// Sequential blue (one hue, light -> dark) for magnitudes; validated ramp steps.
const BLUES = { low: "#b6d5f8", moderate: "#6aabf1", elevated: "#257de0", high: "#1757ac" };

export const INSIGHT_LAYERS = {
  green_finance_opportunity_v1: {
    id: "green_finance_opportunity_v1",
    kind: "model",
    group: "Finance",
    format: (v) => `${Math.round(v)}th percentile nationally`,
    tab: "Green finance",
    title: "Green Farm-Finance Opportunity",
    blurb:
      "Where to lend first: districts with the most farmers who own a phone but have no formal account, weighted towards farmers already using digital weather and farming information.",
    bandLabel: { low: "Low", moderate: "Moderate", elevated: "Strong", high: "Top" },
    bandSuffix: "opportunity",
    colors: { low: "#e2e8f0", moderate: "#a7f3d0", elevated: "#34d399", high: "#047857" },
    copy: {
      low: "Few farmers are both reachable by phone and outside the formal financial system. Lending here is less about access.",
      moderate: "A moderate pool of reachable, unbanked farmers.",
      elevated: "A large pool of farmers who could be reached through mobile channels but lack formal finance.",
      high: "One of the strongest opportunities nationally for mobile-first green agricultural finance.",
    },
    legendHeading: "Opportunity (national percentile)",
  },
  finance_access_v1: {
    id: "finance_access_v1",
    kind: "model",
    group: "Finance",
    format: (v) => `${Math.round(v)}% have a formal account (est.)`,
    tab: "Finance access",
    title: "Formal Financial Access",
    blurb:
      "Estimated share of adults with an account at a bank or other formal institution. The model is trained on World Bank Findex 2025 survey data and applied to each district's census population.",
    bandLabel: { low: "Low", moderate: "Below avg", elevated: "Above avg", high: "High" },
    bandSuffix: "access",
    colors: { low: "#dc2626", moderate: "#f97316", elevated: "#facc15", high: "#0d9488" },
    copy: {
      low: "Among the least financially included districts in Ghana (bottom quarter).",
      moderate: "Below the national middle for formal financial access.",
      elevated: "Above the national middle for formal financial access.",
      high: "Among the most financially included districts in Ghana (top quarter).",
    },
    legendHeading: "Formal account rate (national percentile)",
  },
  food_security_signal_v1: {
    id: "food_security_signal_v1",
    kind: "model",
    group: "Finance",
    format: (v) => `${Math.round(v)}th percentile nationally`,
    tab: "Food pressure",
    title: "Food System Pressure Signal",
    blurb:
      "Population growth rate combined with the region's agricultural base, ranked against every district nationally.",
    bandLabel: { low: "Low", moderate: "Moderate", elevated: "Elevated", high: "High" },
    bandSuffix: "pressure",
    colors: BAND_COLORS,
    copy: BAND_COPY,
    legendHeading: "Food system pressure (national percentile)",
  },

  // ---- People: census indicators, banded by their real values ----
  population_density: {
    id: "population_density",
    kind: "indicator",
    group: "People",
    code: "population_total",
    year: 2021,
    tab: "Population",
    title: "Population Density",
    blurb: "People per km² in the 2021 census. Dense districts are easier and cheaper to serve with agents and branches.",
    valueOf: (row) => {
      const area = districtAreaKm2(row.name);
      return area ? row.value / area : null;
    },
    format: (v) => `${Math.round(v).toLocaleString()} people/km²`,
    breaks: "quartile",
    colors: BLUES,
    bandLabel: { low: "Sparse", moderate: "Rural", elevated: "Dense", high: "Very dense" },
    bandSuffix: "",
    legendHeading: "People per km² (2021 census)",
  },
  population_growth: {
    id: "population_growth",
    kind: "indicator",
    group: "People",
    code: "population_growth_cagr",
    tab: "Growth",
    title: "Population Growth",
    blurb: "Average yearly population change between the 2010 and 2021 censuses. Fast growth means rising demand for food and finance.",
    valueOf: (row) => row.value,
    format: (v) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}% a year`,
    // Fixed breaks: zero is meaningful (shrinking vs growing), so this is diverging.
    breaks: [0, 2, 3],
    colors: { low: "#ec4647", moderate: "#b6d5f8", elevated: "#6aabf1", high: "#1757ac" },
    bandLabel: { low: "Shrinking", moderate: "Slow", elevated: "Moderate", high: "Fast" },
    bandSuffix: "growth",
    legendHeading: "Yearly growth, 2010–2021",
  },
  farmer_share: {
    id: "farmer_share",
    kind: "indicator",
    group: "People",
    code: "farmer_share",
    tab: "Farmers",
    title: "Farming Population",
    blurb: "Share of adults (15+) employed in agriculture, forestry and fishing in the 2021 census.",
    valueOf: (row) => row.value,
    format: (v) => `${v.toFixed(0)}% of adults farm`,
    breaks: "quartile",
    colors: BLUES,
    bandLabel: { low: "Few", moderate: "Some", elevated: "Many", high: "Most" },
    bandSuffix: "farmers",
    legendHeading: "Adults working in agriculture",
  },
  phone_ownership: {
    id: "phone_ownership",
    kind: "indicator",
    group: "People",
    code: "phone_ownership",
    tab: "Phones",
    title: "Mobile Phone Ownership",
    blurb: "Share of adults (15+) who own a mobile phone, 2021 census: who can be reached by mobile money.",
    valueOf: (row) => row.value,
    format: (v) => `${v.toFixed(0)}% own a phone`,
    breaks: "quartile",
    colors: BLUES,
    bandLabel: { low: "Lowest", moderate: "Lower", elevated: "Higher", high: "Highest" },
    bandSuffix: "ownership",
    legendHeading: "Adults owning a mobile phone",
  },
};

export const LAYER_ORDER = [
  "green_finance_opportunity_v1",
  "finance_access_v1",
  "food_security_signal_v1",
  "population_density",
  "population_growth",
  "farmer_share",
  "phone_ownership",
];
export const DEFAULT_LAYER = LAYER_ORDER[0];


const quantile = (sorted, q) => {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (pos - lo);
};

/**
 * Bands an indicator layer's rows by their real values. Returns each
 * district's value and band, plus the three break points used, so the
 * legend can print actual ranges instead of percentiles.
 *
 * @returns {{byName: Record<string, {value: number, band: string}>, breaks: number[]}}
 */
export const bandIndicator = (layer, rows) => {
  const values = rows.map((r) => ({ name: r.name, value: layer.valueOf(r) })).filter((r) => r.value != null && Number.isFinite(r.value));
  const sorted = values.map((r) => r.value).sort((a, b) => a - b);
  const breaks = layer.breaks === "quartile" ? [0.25, 0.5, 0.75].map((q) => quantile(sorted, q)) : layer.breaks;
  const bandOf = (v) => BANDS[breaks.filter((b) => v >= b).length];
  return { byName: Object.fromEntries(values.map((r) => [r.name, { value: r.value, band: bandOf(r.value) }])), breaks };
};

const RANGES = { low: "0–25th", moderate: "25–50th", elevated: "50–75th", high: "75–100th" };
const short = (v) => (Math.abs(v) >= 10 ? Math.round(v).toLocaleString() : Number(v.toFixed(1)).toString());

/** Legend groups for a layer; indicator layers pass their computed breaks. */
export const legendFor = (layerId, breaks) => {
  const layer = INSIGHT_LAYERS[layerId];
  const rangeText = (band, i) => {
    if (layer.kind !== "indicator") return RANGES[band];
    if (!breaks) return "";
    if (i === 0) return `under ${short(breaks[0])}`;
    if (i === 3) return `${short(breaks[2])}+`;
    return `${short(breaks[i - 1])}–${short(breaks[i])}`;
  };
  return [
    {
      heading: layer.legendHeading,
      columns: 1,
      items: [
        ...BANDS.map((band, i) => {
          const range = rangeText(band, i);
          return { label: range ? `${layer.bandLabel[band]} (${range})` : layer.bandLabel[band], swatch: layer.colors[band] };
        }),
        { label: "No data yet", swatch: "#334155" },
      ],
    },
  ];
};
