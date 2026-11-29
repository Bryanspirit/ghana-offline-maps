import { useEffect, useRef, useState } from "react";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import { buildOfflineStyle } from "../utils/offlineStyle";
import { add3DBuildings } from "../utils/add3DBuildings";
import { PitchToggleControl } from "../utils/pitchToggleControl";
import OfflineSearch from "../components/OfflineSearch";
import MapLegend from "../components/MapLegend";
import { generalLegendFor } from "../components/legendPresets";
import { useDistrictInsightsLayer } from "../hooks/useDistrictInsightsLayer";
import DistrictInsightPanel from "../components/DistrictInsightPanel";
import InsightLayerSwitcher from "../components/InsightLayerSwitcher";
import { DEFAULT_LAYER, INSIGHT_LAYERS } from "../utils/insightLayers";
import { findDistrictAt, findDistrictByName } from "../utils/districtLookup";
import DistrictHoverTip from "../components/DistrictHoverTip";
import AreaInsightCard from "../components/AreaInsightCard";
import { useAreaDraw } from "../hooks/useAreaDraw";
import DrawTools from "../components/DrawTools";

// Central Accra — a dense urban area so the 3D buildings are visible on load.
const ACCRA = { longitude: -0.1969, latitude: 5.5558 };

// Above this zoom the map shows 3D buildings close-up; the district
// choropleth would just be a flat color filling the screen, so it's hidden
// past this point and only appears once the user zooms out to a city/region
// overview (also where the offline search's fitBounds lands, maxZoom 12).
const DISTRICT_LAYER_MAX_ZOOM = 13;

const GeneralPurposeMap = () => {
  const mapboxgl = useMapboxGl();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  // Same district insight layers as the Insights page; null = choropleth off,
  // for browsing places and 3D buildings without the overlay.
  const [layerId, setLayerId] = useState(DEFAULT_LAYER);
  const layer = layerId ? INSIGHT_LAYERS[layerId] : null;
  const [radiusKm, setRadiusKm] = useState(10);

  useEffect(() => {
    if (mapRef.current) return;

    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: buildOfflineStyle(),
      center: [ACCRA.longitude, ACCRA.latitude],
      zoom: 15.4,
      pitch: 58,      // tilt the camera for a 3D perspective
      bearing: -20,
      minZoom: 5.9,
      maxPitch: 80,
      antialias: true // smoother edges on the extruded buildings
    });

    mapRef.current.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }));
    mapRef.current.addControl(new PitchToggleControl({ pitch: 58, bearing: -20 }));
    mapRef.current.addControl(new mapboxgl.ScaleControl({
      maxWidth: 80,
      unit: 'metric'
    }));
    mapRef.current.addControl(new mapboxgl.FullscreenControl());
    mapRef.current.addControl(new mapboxgl.GeolocateControl({
      positionOptions: {
        enableHighAccuracy: true
      },
      trackUserLocation: true,
      showUserLocationControl: true,
      showAccuracyCircle: true,
    }));

    mapRef.current.on("load", () => {
      add3DBuildings(mapRef.current);
      setMapReady(true);
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      setMapReady(false);
    }
  }, [mapboxgl]);

  const { hoverInfo, selectedDistrict, setSelectedDistrict, breaks } = useDistrictInsightsLayer(mapRef, mapReady, {
    maxzoom: DISTRICT_LAYER_MAX_ZOOM,
    model: layerId,
  });
  const draw = useAreaDraw(mapRef, mapReady, radiusKm);

  // Zoomed into 3D the district layer is hidden, so a click anywhere opens the
  // insights for whichever district that spot is in.
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return undefined;
    const onClick = (e) => {
      if (map.__drawing || map.getZoom() < DISTRICT_LAYER_MAX_ZOOM) return;
      const district = findDistrictAt([e.lngLat.lng, e.lngLat.lat]);
      if (district) setSelectedDistrict(district);
    };
    map.on("click", onClick);
    return () => map.off("click", onClick);
  }, [mapReady, setSelectedDistrict]);

  // Searching a place opens insights for the district it sits in, so you get
  // them even while zoomed into 3D, where the district choropleth is hidden.
  // A district result opens itself; a whole region has no single district.
  const showInsightsForPlace = (entry, center) => {
    if (entry.type === "Region") return;
    // District results match the GeoJSON names exactly; using the name avoids
    // the bbox centre of an oddly shaped district landing in its neighbour.
    const district =
      (entry.type === "District" && findDistrictByName(entry.name)) || findDistrictAt(center);
    if (district) setSelectedDistrict(district);
  };

  return (
    <div className="mapContainerLayout relative">
      <div className="map-container h-full w-full" ref={mapContainerRef}></div>
      <OfflineSearch mapRef={mapRef} onSelect={showInsightsForPlace} />
      <MapLegend groups={generalLegendFor(layerId, breaks)} />


      {/* Left column: area results (when drawn) above the layer + drawing controls. */}
      <div className="pointer-events-none absolute bottom-6 left-3 top-16 z-10 flex w-80 max-w-[calc(100%-1.5rem)] flex-col justify-end gap-2">
        {draw.ring && (
          <div className="pointer-events-auto min-h-0 shrink">
            <AreaInsightCard
              ring={draw.ring}
              title={draw.lastMode === "circle" ? `${radiusKm} km radius` : "Drawn area"}
              onOpenDistrict={setSelectedDistrict}
              onClear={draw.cancel}
            />
          </div>
        )}
      <div className="pointer-events-auto shrink-0 bg-slate-950/90 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 shadow-xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400 mb-1.5">District insights</p>
        <InsightLayerSwitcher value={layerId} onChange={setLayerId} allowOff />
        {layer && (
          <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
            {layer.title}. Zoom out to see districts; hover for values, click for details.
          </p>
        )}
        <DrawTools draw={draw} radiusKm={radiusKm} setRadiusKm={setRadiusKm} />
      </div>
      </div>

      {!draw.mode && <DistrictHoverTip hoverInfo={hoverInfo} layerId={layerId} />}

      <DistrictInsightPanel
        district={selectedDistrict}
        activeLayer={layerId ?? DEFAULT_LAYER}
        onClose={() => setSelectedDistrict(null)}
      />
    </div>
  )
}

export default GeneralPurposeMap
