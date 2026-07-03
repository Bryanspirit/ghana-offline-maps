import { useEffect, useRef } from "react";
import { useMapboxGl } from "../contexts/GlobalMapContext";
import { buildOfflineStyle } from "../utils/offlineStyle";
import { add3DBuildings } from "../utils/add3DBuildings";
import { PitchToggleControl } from "../utils/pitchToggleControl";
import OfflineSearch from "../components/OfflineSearch";
import MapLegend from "../components/MapLegend";

// Central Accra — a dense urban area so the 3D buildings are visible on load.
const ACCRA = { longitude: -0.1969, latitude: 5.5558 };

const GeneralPurposeMap = () => {
  const mapboxgl = useMapboxGl();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);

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
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    }
  }, [mapboxgl]);

  return (
    <div className="mapContainerLayout relative">
      <div className="map-container h-full w-full" ref={mapContainerRef}></div>
      <OfflineSearch mapRef={mapRef} />
      <MapLegend />
    </div>
  )
}

export default GeneralPurposeMap
