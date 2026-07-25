import { useEffect, useRef, useState } from "react";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import { buildOfflineStyle } from "../utils/offlineStyle";
import { add3DBuildings } from "../utils/add3DBuildings";
import { PitchToggleControl } from "../utils/pitchToggleControl";
import OfflineSearch from "../components/OfflineSearch";
import MapLegend from "../components/MapLegend";
import { GENERAL_LEGEND } from "../components/legendPresets";
import { useDistrictInsightsLayer } from "../hooks/useDistrictInsightsLayer";
import DistrictInsightPanel from "../components/DistrictInsightPanel";
import { BAND_COLORS } from "../utils/populationPressure";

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

  const { hoverInfo, selectedDistrict, setSelectedDistrict } = useDistrictInsightsLayer(mapRef, mapReady, {
    maxzoom: DISTRICT_LAYER_MAX_ZOOM,
  });

  return (
    <div className="mapContainerLayout relative">
      <div className="map-container h-full w-full" ref={mapContainerRef}></div>
      <OfflineSearch mapRef={mapRef} />
      <MapLegend groups={GENERAL_LEGEND} />

      {hoverInfo && (
        <div
          className="absolute z-10 bg-slate-950/95 border border-slate-700 text-slate-100 text-xs px-3 py-1.5 rounded-lg pointer-events-none shadow-xl"
          style={{ left: hoverInfo.x + 14, top: hoverInfo.y + 14 }}
        >
          <span className="font-semibold">{hoverInfo.name}</span>
          {hoverInfo.band && (
            <span className="ml-2 uppercase text-[10px] font-bold" style={{ color: BAND_COLORS[hoverInfo.band] }}>
              {hoverInfo.band}
            </span>
          )}
        </div>
      )}

      <DistrictInsightPanel district={selectedDistrict} onClose={() => setSelectedDistrict(null)} />
    </div>
  )
}

export default GeneralPurposeMap
