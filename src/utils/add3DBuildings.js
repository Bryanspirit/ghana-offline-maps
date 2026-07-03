/**
 * Adds height-extruded 3D buildings to a MapLibre map, sourced from the local
 * Protomaps "buildings" vector layer (which carries `height` / `min_height`).
 *
 * Buildings fade in from zoom 13 and sit just beneath the first label layer so
 * place names stay readable on top of the geometry.
 *
 * @param {import("maplibre-gl").Map} map
 */
export function add3DBuildings(map) {
  if (!map || map.getLayer("3d-buildings")) return;

  // Insert below the first symbol (label) layer to keep text on top.
  const firstSymbolId = map.getStyle().layers.find((l) => l.type === "symbol")?.id;

  map.addLayer(
    {
      id: "3d-buildings",
      source: "protomaps",
      "source-layer": "buildings",
      type: "fill-extrusion",
      minzoom: 13,
      paint: {
        // Subtle height-based shading — taller buildings read darker.
        "fill-extrusion-color": [
          "interpolate", ["linear"], ["coalesce", ["get", "height"], 6],
          0, "#eef1f6",
          12, "#dfe4ec",
          40, "#c3cbda",
          100, "#9aa6bc",
          200, "#808da3",
        ],
        "fill-extrusion-height": ["coalesce", ["get", "height"], 6],
        "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
        // Fade the extrusions in as you zoom past 13 so the transition isn't abrupt.
        "fill-extrusion-opacity": [
          "interpolate", ["linear"], ["zoom"],
          13, 0,
          13.8, 0.9,
        ],
      },
    },
    firstSymbolId
  );
}
