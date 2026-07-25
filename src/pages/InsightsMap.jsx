import { useEffect, useRef, useState } from "react";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import { GH_GEOLOCATION } from "../utils/key_geocodes";
import { buildOfflineStyle } from "../utils/offlineStyle";
import MapLegend from "../components/MapLegend";
import { INSIGHTS_LEGEND } from "../components/legendPresets";
import { useDistrictInsightsLayer } from "../hooks/useDistrictInsightsLayer";
import DistrictInsightPanel from "../components/DistrictInsightPanel";
import { BAND_COLORS } from "../utils/populationPressure";

const InsightsMap = () => {
  const mapboxgl = useMapboxGl();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: buildOfflineStyle(),
      center: [GH_GEOLOCATION.longitude, GH_GEOLOCATION.latitude],
      zoom: 6.1,
      minZoom: 5.7,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl());
    map.on("load", () => setMapReady(true));

    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [mapboxgl]);

  const { hoverInfo, selectedDistrict, setSelectedDistrict } = useDistrictInsightsLayer(mapRef, mapReady);

  return (
    <div className="w-full h-screen relative">
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      <div className="absolute top-4 left-4 bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 max-w-xs z-10">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">District Insights · MVP</span>
        <h1 className="text-lg font-bold mt-0.5">Population Pressure Signal</h1>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          Click any district for its 2010→2021 population growth rate, ranked against all 272 districts nationally.
        </p>
      </div>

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

      <MapLegend groups={INSIGHTS_LEGEND} title="Legend" />

      <DistrictInsightPanel district={selectedDistrict} onClose={() => setSelectedDistrict(null)} />
    </div>
  );
};

export default InsightsMap;
