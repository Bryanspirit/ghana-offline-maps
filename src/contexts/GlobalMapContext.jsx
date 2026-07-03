import { createContext, useContext } from "react"
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Protocol } from "pmtiles";

// Register the pmtiles:// protocol once so MapLibre can read local .pmtiles archives
// (served from /public) via HTTP range requests — no Mapbox account or token needed.
const pmtilesProtocol = new Protocol();
maplibregl.addProtocol("pmtiles", pmtilesProtocol.tile);

const MapboxContext = createContext(null);

// Kept the original hook name so the map pages don't need to change how they consume it.
// The value is now the MapLibre GL library rather than Mapbox GL — the APIs are compatible.
export const useMapboxGl = () => {
    const mapboxGlContext = useContext(MapboxContext);
    if (mapboxGlContext == null) throw new Error("MapboxContext must be used within a GlobalMapContext Provider!");
    return mapboxGlContext;
}

const GlobalMapContext = ({children}) => {
  return (
    <MapboxContext.Provider value={maplibregl}>
        {children}
    </MapboxContext.Provider>
  )
}

export default GlobalMapContext
