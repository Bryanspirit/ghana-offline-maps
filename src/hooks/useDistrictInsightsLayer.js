import { useEffect, useRef, useState } from "react";
import DistrictsData from "../geoData/District_272.json";
import { BAND_COLORS, NO_DATA_COLOR } from "../utils/populationPressure";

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
 */
export const useDistrictInsightsLayer = (mapRef, ready, { maxzoom } = {}) => {
  const addedRef = useRef(false);
  const hoveredIdRef = useRef(null);
  const [hoverInfo, setHoverInfo] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);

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

    fetch("/api/districts/summary")
      .then((res) => res.json())
      .then((summary) => {
        const matchExpr = ["match", ["get", "District"]];
        summary.forEach(({ name, band }) => matchExpr.push(name, BAND_COLORS[band] || NO_DATA_COLOR));
        matchExpr.push(NO_DATA_COLOR);
        map.setPaintProperty("districts-fill", "fill-color", matchExpr);
        map.__bandByName = Object.fromEntries(summary.map((d) => [d.name, d.band]));
      })
      .catch((err) => console.error("Failed to load district summary:", err));

    map.on("mousemove", "districts-fill", (e) => {
      map.getCanvas().style.cursor = "pointer";
      if (!e.features.length) return;

      if (hoveredIdRef.current !== null) {
        map.setFeatureState({ source: "districtsGeoData", id: hoveredIdRef.current }, { hover: false });
      }
      hoveredIdRef.current = e.features[0].id;
      map.setFeatureState({ source: "districtsGeoData", id: hoveredIdRef.current }, { hover: true });

      const name = e.features[0].properties.District;
      setHoverInfo({ name, band: map.__bandByName?.[name], x: e.point.x, y: e.point.y });
    });

    map.on("mouseleave", "districts-fill", () => {
      if (hoveredIdRef.current !== null) {
        map.setFeatureState({ source: "districtsGeoData", id: hoveredIdRef.current }, { hover: false });
      }
      hoveredIdRef.current = null;
      map.getCanvas().style.cursor = "";
      setHoverInfo(null);
    });

    map.on("click", "districts-fill", (e) => {
      if (!e.features.length) return;
      const { District, Region } = e.features[0].properties;
      setSelectedDistrict({ name: District, region: Region });
    });
  }, [ready, mapRef, maxzoom]);

  return { hoverInfo, selectedDistrict, setSelectedDistrict };
};
