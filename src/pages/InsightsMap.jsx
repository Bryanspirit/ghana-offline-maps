import { useEffect, useRef, useState } from "react";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import { GH_GEOLOCATION } from "../utils/key_geocodes";
import { buildOfflineStyle } from "../utils/offlineStyle";
import MapLegend from "../components/MapLegend";
import { useDistrictInsightsLayer } from "../hooks/useDistrictInsightsLayer";
import DistrictInsightPanel from "../components/DistrictInsightPanel";
import InsightLayerSwitcher from "../components/InsightLayerSwitcher";
import { DEFAULT_LAYER, INSIGHT_LAYERS, legendFor } from "../utils/insightLayers";

const InsightsMap = () => {
  const mapboxgl = useMapboxGl();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [layerId, setLayerId] = useState(DEFAULT_LAYER);
  const layer = INSIGHT_LAYERS[layerId];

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

  const { hoverInfo, selectedDistrict, setSelectedDistrict } = useDistrictInsightsLayer(mapRef, mapReady, {
    model: layerId,
  });

  return (
    <div className="w-full h-screen relative">
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

      <div className="absolute top-4 left-4 right-4 sm:right-auto bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 sm:max-w-sm z-10">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
          AgriPulse · District Insights
        </span>
        <div className="mt-2">
          <InsightLayerSwitcher value={layerId} onChange={setLayerId} />
        </div>
        <h1 className="text-lg font-bold mt-2">{layer.title}</h1>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{layer.blurb} Click a district for details.</p>
      </div>

      {hoverInfo && (
        <div
          className="absolute z-10 bg-slate-950/95 border border-slate-700 text-slate-100 text-xs px-3 py-1.5 rounded-lg pointer-events-none shadow-xl"
          style={{ left: hoverInfo.x + 14, top: hoverInfo.y + 14 }}
        >
          <span className="font-semibold">{hoverInfo.name}</span>
          {hoverInfo.band && (
            <span className="ml-2 uppercase text-[10px] font-bold" style={{ color: layer.colors[hoverInfo.band] }}>
              {layer.bandLabel[hoverInfo.band]} {layer.bandSuffix}
            </span>
          )}
        </div>
      )}

      <MapLegend groups={legendFor(layerId)} title="Legend" />

      <DistrictInsightPanel
        district={selectedDistrict}
        activeLayer={layerId}
        onClose={() => setSelectedDistrict(null)}
      />
    </div>
  );
};

export default InsightsMap;
