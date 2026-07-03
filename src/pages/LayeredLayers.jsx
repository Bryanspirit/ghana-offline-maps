import { useEffect, useRef } from "react";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import { GH_GEOLOCATION } from "../utils/key_geocodes";
import { FaHamburger } from "react-icons/fa";
import RegionsGeoData from '../geoData/gh-regions.json'
import DistrictGeoData from "../geoData/District_272.json"
import { buildOfflineStyle } from "../utils/offlineStyle";
import { add3DBuildings } from "../utils/add3DBuildings";
import { PitchToggleControl } from "../utils/pitchToggleControl";
import MapLegend from "../components/MapLegend";
import { LAYERED_LEGEND } from "../components/legendPresets";

const LayeredLayers = () => {
  const mapboxgl = useMapboxGl();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);

  useEffect(() => {
    if (mapRef.current) return;

    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: buildOfflineStyle(),
      center: [GH_GEOLOCATION.longitude, GH_GEOLOCATION.latitude],
      minZoom: 5.9,
      zoom: 6,
      maxPitch: 80,
      antialias: true,
    });

    mapRef.current.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }));
    mapRef.current.addControl(new PitchToggleControl());
    mapRef.current.addControl(new mapboxgl.ScaleControl({
      maxWidth: 80,
      unit: 'metric',
    }));

    mapRef.current.on("load", () => {
        add3DBuildings(mapRef.current);
        mapRef.current.addSource("ghana-regions-source", {
            type: "geojson",
            data: RegionsGeoData,
            generateId: true,
        });

        mapRef.current.addSource("ghana-districts-source", {
            type: "geojson",
            data: DistrictGeoData,
            generateId: true,
        });

        mapRef.current.addLayer({
            id: "ghana-regions-layer",
            type: "fill",
            source: "ghana-regions-source",
            paint: {
              "fill-color": "#34669b",
            //   "fill-opacity": 0.7
            },
          });
      
          mapRef.current.addLayer({
            id: "ghana-districts-layer",
            type: "fill",
            source: "ghana-districts-source",
            paint: {
              "fill-color": "#5692d7",
              "fill-opacity": 0.7
            },
          });

          mapRef.current.addLayer({
            id: "ghana-districts-layer-border",
            type: "line",
            source: "ghana-districts-source",
            paint: {
              "line-color": "#FFFFFF",
              "line-width": 1,
              "line-opacity": 0.7
            },
          });
          mapRef.current.addLayer({
            id: "ghana-regions-layer-border",
            type: "line",
            source: "ghana-regions-source",
            paint: {
              "line-color": "#000000",
              "line-width": 1,
            },
          });
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [mapboxgl]);

  return (
    <div className="mapContainerLayout">
      <div className="w-1/2 map-info-section">
        <h1 className="underline font-semibold text-xl">Mapbox Layered Layers Map</h1>
        <div className="mt-2">
          <p className="text-sm text-gray-500 flex items-center">
            <FaHamburger className="me-2" /> Play around with the map!
          </p>
          <p>See the layers stacked here</p>
        </div>
      </div>
      <div className="w-1/2 relative">
        <div className="map-container h-full w-full" ref={mapContainerRef}></div>
        <MapLegend groups={LAYERED_LEGEND} />
      </div>
    </div>
  );
};

export default LayeredLayers;
