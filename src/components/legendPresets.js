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
