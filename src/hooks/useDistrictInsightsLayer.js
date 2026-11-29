import { useEffect, useRef, useState } from "react";
import DistrictsData from "../geoData/District_272.json";
import { NO_DATA_COLOR } from "../utils/populationPressure";
import { INSIGHT_LAYERS, bandIndicator } from "../utils/insightLayers";
import { apiUrl } from "../utils/api";

/**
 * Adds the population-pressure district choropleth (source, fill/outline
 * layers, hover, click) to an existing MapLibre map, and manages the hover
 * tooltip + selected-district state for it. Call with `ready = true` once
 * the map's own "load" event has already fired — the hook adds its layers
 * exactly once, so it's safe to share a single map instance with other
 * layers (e.g. 3D buildings) added elsewhere.
 *
 * @param {import("react").MutableRefObject} mapRef
 * @param {boolean} ready
 * @param {object} [options]
 * @param {number} [options.maxzoom] - layer stops rendering above this zoom.
 *   Omit for "always visible" (e.g. a dedicated insights page); set it on a
 *   page that also shows close-up 3D buildings so the choropleth doesn't
 *   cover them — it fades out once the user zooms past region/district level.
 * @param {string|null} [options.model] - which INSIGHT_LAYERS entry to paint. Changing
 *   it repaints the existing layer in place; the map itself isn't rebuilt. `null`
 *   hides the choropleth (and its hover/click) without removing it.
 */
export const useDistrictInsightsLayer = (
  mapRef,
  ready,
  { maxzoom, model = "food_security_signal_v1" } = {}
) => {
  const addedRef = useRef(false);
  const hoveredIdRef = useRef(null);
  const [hoverInfo, setHoverInfo] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  // Indicator layers band by real values; the page's legend prints these breaks.
  const [breaks, setBreaks] = useState(null);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || addedRef.current) return;
    addedRef.current = true;

    map.addSource("districtsGeoData", {
      type: "geojson",
      data: DistrictsData,
      generateId: true,
    });

    map.addLayer({
      id: "districts-fill",
      type: "fill",
      source: "districtsGeoData",
      ...(maxzoom ? { maxzoom } : {}),
      paint: {
        "fill-color": NO_DATA_COLOR,
        "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.9, 0.72],
      },
    });

    map.addLayer({
      id: "districts-outline",
      type: "line",
      source: "districtsGeoData",
      ...(maxzoom ? { maxzoom } : {}),
      paint: { "line-color": "#0f172a", "line-width": 0.6, "line-opacity": 0.5 },
    });

    map.on("mousemove", "districts-fill", (e) => {
      map.getCanvas().style.cursor = "pointer";
      if (!e.features.length) return;

      if (hoveredIdRef.current !== null) {
        map.setFeatureState({ source: "districtsGeoData", id: hoveredIdRef.current }, { hover: false });
      }
      hoveredIdRef.current = e.features[0].id;
      map.setFeatureState({ source: "districtsGeoData", id: hoveredIdRef.current }, { hover: true });

      const name = e.features[0].properties.District;
      setHoverInfo({
        name,
        band: map.__bandByName?.[name],
        value: map.__valueByName?.[name],
        x: e.point.x,
        y: e.point.y,
      });
    });

    map.on("mouseleave", "districts-fill", () => {
      if (hoveredIdRef.current !== null) {
        map.setFeatureState({ source: "districtsGeoData", id: hoveredIdRef.current }, { hover: false });
      }
      hoveredIdRef.current = null;
      map.getCanvas().style.cursor = "";
      setHoverInfo(null);
    });

    // Zooming past the layer's maxzoom hides it without a mouseleave, so clear
    // the label on any camera move instead of leaving it stuck on screen.
    map.on("movestart", () => setHoverInfo(null));

    map.on("click", "districts-fill", (e) => {
      // Clicks belong to the area-drawing tool while it's active.
      if (!e.features.length || map.__drawing) return;
      const { District, Region } = e.features[0].properties;
      setSelectedDistrict({ name: District, region: Region });
    });
  }, [ready, mapRef, maxzoom]);

  // (Re)paints the choropleth for the active model. Runs after the layer-adding
  // effect above (same render), so "districts-fill" exists by the time it fires.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !map.getLayer("districts-fill")) return;
    const visibility = model ? "visible" : "none";
    map.setLayoutProperty("districts-fill", "visibility", visibility);
    map.setLayoutProperty("districts-outline", "visibility", visibility);
    setBreaks(null);
    if (!model) {
      map.__bandByName = {};
      map.__valueByName = {};
      setHoverInfo(null);
      return;
    }
    let cancelled = false;
    const layer = INSIGHT_LAYERS[model];
    const colors = layer?.colors || {};

    // Model layers come pre-banded from the API; indicator layers are banded
    // here from their real values (e.g. people per km²).
    const url =
      layer?.kind === "indicator"
        ? `/api/districts/indicator?code=${encodeURIComponent(layer.code)}${layer.year ? `&year=${layer.year}` : ""}`
        : `/api/districts/summary?model=${encodeURIComponent(model)}`;

    fetch(apiUrl(url))
      .then((res) => {
        if (!res.ok) throw new Error(`summary request failed (${res.status})`);
        return res.json();
      })
      .then((rows) => {
        if (layer?.kind !== "indicator") {
          return rows.map((r) => ({ name: r.name, band: r.band, value: Number(r.score) }));
        }
        const banded = bandIndicator(layer, rows);
        if (!cancelled) setBreaks(banded.breaks);
        return Object.entries(banded.byName).map(([name, v]) => ({ name, ...v }));
      })
      .then((summary) => {
        if (cancelled || !map.getLayer("districts-fill")) return;
        if (summary.length === 0) {
          map.setPaintProperty("districts-fill", "fill-color", NO_DATA_COLOR);
          map.__bandByName = {};
          return;
        }
        const matchExpr = ["match", ["get", "District"]];
        const seen = new Set();
        summary.forEach(({ name, band }) => {
          // A "match" expression rejects duplicate labels — two districts in
          // different regions can share a name in the GeoJSON.
          if (seen.has(name)) return;
          seen.add(name);
          matchExpr.push(name, colors[band] || NO_DATA_COLOR);
        });
        matchExpr.push(NO_DATA_COLOR);
        map.setPaintProperty("districts-fill", "fill-color", matchExpr);
        map.__bandByName = Object.fromEntries(summary.map((d) => [d.name, d.band]));
        map.__valueByName = Object.fromEntries(summary.map((d) => [d.name, d.value]));
      })
      .catch((err) => console.error("Failed to load district summary:", err));

    return () => {
      cancelled = true;
    };
  }, [ready, mapRef, model]);

  return { hoverInfo, selectedDistrict, setSelectedDistrict, breaks };
};
