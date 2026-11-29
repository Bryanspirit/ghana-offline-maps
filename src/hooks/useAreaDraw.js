import { useCallback, useEffect, useRef, useState } from "react";
import { circleRing } from "../utils/areaInsights";

const SOURCE = "draw-area";
const EMPTY = { type: "FeatureCollection", features: [] };

/**
 * Lets the user draw an area on a MapLibre map, with no drawing library:
 *  - "polygon": click to add points; double-click, Enter, or clicking the
 *    first point finishes; Esc cancels.
 *  - "circle": click a centre; the radius is set by the caller (km).
 * Returns the finished closed ring ([lng, lat][]) for insight calculations.
 * While drawing it sets map.__drawing so other click handlers stand down.
 *
 * @param {import("react").MutableRefObject} mapRef
 * @param {boolean} ready - the map's "load" has fired
 * @param {number} radiusKm - circle radius
 */
export const useAreaDraw = (mapRef, ready, radiusKm) => {
  const [mode, setMode] = useState(null); // null | "polygon" | "circle"
  const [ring, setRing] = useState(null);
  const [vertexCount, setVertexCount] = useState(0);
  const [lastMode, setLastMode] = useState(null);
  const pointsRef = useRef([]);
  const centerRef = useRef(null);
  const hoverRef = useRef(null);
  const modeRef = useRef(null);
  modeRef.current = mode;

  const render = useCallback(() => {
    const map = mapRef.current;
    const src = map?.getSource(SOURCE);
    if (!src) return;
    const pts = pointsRef.current;
    const features = [];
    if (ring) {
      features.push({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } });
    } else if (pts.length) {
      const preview = hoverRef.current ? [...pts, hoverRef.current] : pts;
      if (preview.length >= 3) {
        features.push({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...preview, preview[0]]] } });
      }
      features.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: preview } });
      pts.forEach((p, i) => features.push({ type: "Feature", properties: { first: i === 0 }, geometry: { type: "Point", coordinates: p } }));
    }
    src.setData({ type: "FeatureCollection", features });
  }, [mapRef, ring]);

  // Source + layers, added once and drawn above everything else.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || map.getSource(SOURCE)) return;
    map.addSource(SOURCE, { type: "geojson", data: EMPTY });
    map.addLayer({ id: "draw-fill", type: "fill", source: SOURCE, filter: ["==", "$type", "Polygon"], paint: { "fill-color": "#10b981", "fill-opacity": 0.18 } });
    map.addLayer({
      id: "draw-line",
      type: "line",
      source: SOURCE,
      paint: { "line-color": "#047857", "line-width": 2.5, "line-dasharray": [2, 1] },
    });
    map.addLayer({
      id: "draw-vertex",
      type: "circle",
      source: SOURCE,
      filter: ["==", "$type", "Point"],
      paint: {
        "circle-radius": ["case", ["get", "first"], 7, 5],
        "circle-color": "#ffffff",
        "circle-stroke-color": "#047857",
        "circle-stroke-width": 2.5,
      },
    });
  }, [mapRef, ready]);

  useEffect(render, [render]);

  // Circle: recompute the ring whenever the radius changes.
  useEffect(() => {
    if (centerRef.current && !modeRef.current && ring) setRing(circleRing(centerRef.current, radiusKm));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only radius changes should redraw
  }, [radiusKm]);

  const finishPolygon = useCallback(() => {
    const pts = pointsRef.current;
    if (pts.length < 3) return;
    hoverRef.current = null;
    setRing([...pts, pts[0]]);
    setMode(null);
  }, []);

  const cancel = useCallback(() => {
    pointsRef.current = [];
    hoverRef.current = null;
    centerRef.current = null;
    setVertexCount(0);
    setMode(null);
    setRing(null);
  }, []);

  const start = useCallback((m) => {
    pointsRef.current = [];
    hoverRef.current = null;
    centerRef.current = null;
    setVertexCount(0);
    setRing(null);
    setMode(m);
    setLastMode(m);
  }, []);

  // Map interaction while a draw mode is active.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !mode) return undefined;
    map.__drawing = true;
    map.doubleClickZoom.disable();
    map.getCanvas().style.cursor = "crosshair";

    const onClick = (e) => {
      const p = [e.lngLat.lng, e.lngLat.lat];
      if (mode === "circle") {
        centerRef.current = p;
        setRing(circleRing(p, radiusKm));
        setMode(null);
        return;
      }
      const pts = pointsRef.current;
      // Clicking near the first point closes the shape.
      if (pts.length >= 3) {
        const first = map.project(pts[0]);
        if (Math.hypot(first.x - e.point.x, first.y - e.point.y) < 12) {
          finishPolygon();
          return;
        }
      }
      pointsRef.current = [...pts, p];
      setVertexCount(pointsRef.current.length);
      render();
    };
    const onMove = (e) => {
      if (mode !== "polygon" || !pointsRef.current.length) return;
      hoverRef.current = [e.lngLat.lng, e.lngLat.lat];
      render();
    };
    const onDblClick = (e) => {
      e.preventDefault();
      // The double-click's own two clicks each added a point; drop the duplicate.
      pointsRef.current = pointsRef.current.slice(0, -1);
      finishPolygon();
    };
    const onKey = (e) => {
      if (e.key === "Escape") cancel();
      if (e.key === "Enter") finishPolygon();
    };

    map.on("click", onClick);
    map.on("mousemove", onMove);
    map.on("dblclick", onDblClick);
    window.addEventListener("keydown", onKey);
    return () => {
      map.off("click", onClick);
      map.off("mousemove", onMove);
      map.off("dblclick", onDblClick);
      window.removeEventListener("keydown", onKey);
      map.getCanvas().style.cursor = "";
      map.doubleClickZoom.enable();
      // Let the click that finished drawing settle before district clicks resume.
      setTimeout(() => {
        map.__drawing = false;
      }, 0);
    };
  }, [mapRef, ready, mode, radiusKm, render, finishPolygon, cancel]);

  return { mode, lastMode, ring, vertexCount, start, finish: finishPolygon, cancel };
};
