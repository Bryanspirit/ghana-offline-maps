// Legend content per map page, passed to <MapLegend groups={...} />.
// Colors mirror each page's actual layer paint properties.

const BUILDINGS = { label: "3D buildings (by height)", gradient: "linear-gradient(90deg, #eef1f6, #808da3)" };

export const BASIC_LEGEND = [
  { items: [BUILDINGS] },
];

export const ADVANCED_LEGEND = [
  {
    heading: "Earthquakes",
    items: [
      { label: "Magnitude low → high", gradient: "linear-gradient(90deg, #fff73c, #fc8d59, #b30000, #000000)" },
    ],
  },
  {
    heading: "Sample layer",
    items: [
      { label: "Districts", swatch: "#EEF1BD" },
      BUILDINGS,
    ],
  },
];

export const LAYERS_LEGEND = [
  {
    heading: "Ghana boundaries",
    items: [
      { label: "Region / District", swatch: "#34669b" },
      { label: "Hovered", swatch: "#5692d7" },
    ],
  },
  { items: [BUILDINGS] },
];

const POPULATION_PRESSURE_ITEMS = [
  { label: "Low (0–25th)", swatch: "#0d9488" },
  { label: "Moderate (25–50th)", swatch: "#eab308" },
  { label: "Elevated (50–75th)", swatch: "#f97316" },
  { label: "High (75–100th)", swatch: "#dc2626" },
  { label: "No data yet", swatch: "#334155" },
];

export const INSIGHTS_LEGEND = [
  {
    heading: "Population pressure (nat'l percentile)",
    items: POPULATION_PRESSURE_ITEMS,
    columns: 1,
  },
];

// General map: the offline-search categories plus the population-pressure
// choropleth, which only renders once you're zoomed out past building level.
export const GENERAL_LEGEND = [
  {
    heading: "Searchable places",
    items: [
      { label: "Region", color: "#059669" },
      { label: "District", color: "#0284c7" },
      { label: "Town / City", color: "#d97706" },
      { label: "Neighborhood", color: "#7c3aed" },
      { label: "Village", color: "#0d9488" },
      { label: "Hospital", color: "#e11d48" },
    ],
    columns: 2,
  },
  {
    items: [
      { label: "Selected place", marker: true },
      BUILDINGS,
    ],
  },
  {
    heading: "Population pressure · zoom out to see",
    items: POPULATION_PRESSURE_ITEMS,
    columns: 1,
  },
];

export const LAYERED_LEGEND = [
  {
    heading: "Stacked layers",
    items: [
      { label: "Regions", swatch: "#34669b" },
      { label: "Districts", swatch: "#5692d7" },
    ],
  },
  { items: [BUILDINGS] },
];
