// One entry per choropleth the Insights map can show. The hook, legend, hover
// tooltip and side panel all read from here so a band always means — and looks
// like — the same thing everywhere.
import { BAND_COLORS, BAND_COPY } from "./populationPressure";

export const INSIGHT_LAYERS = {
  green_finance_opportunity_v1: {
    id: "green_finance_opportunity_v1",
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
};

export const LAYER_ORDER = ["green_finance_opportunity_v1", "finance_access_v1", "food_security_signal_v1"];
export const DEFAULT_LAYER = LAYER_ORDER[0];

const RANGES = { low: "0–25th", moderate: "25–50th", elevated: "50–75th", high: "75–100th" };

export const legendFor = (layerId) => {
  const layer = INSIGHT_LAYERS[layerId];
  return [
    {
      heading: layer.legendHeading,
      columns: 1,
      items: [
        ...["low", "moderate", "elevated", "high"].map((band) => ({
          label: `${layer.bandLabel[band]} (${RANGES[band]})`,
          swatch: layer.colors[band],
        })),
        { label: "No data yet", swatch: "#334155" },
      ],
    },
  ];
};
