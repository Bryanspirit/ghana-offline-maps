import DistrictsData from "../geoData/District_272.json";

// Ray-casting test: does [x, y] fall inside a closed ring of [x, y] points?
export const pointInRing = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

// Inside the outer ring and outside every hole.
export const pointInPolygon = (point, rings) =>
  pointInRing(point, rings[0]) && !rings.slice(1).some((hole) => pointInRing(point, hole));

const polygonsOf = (geometry) =>
  geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : [];

/**
 * Looks a district up by its exact name (names are unique in the GeoJSON) and
 * returns it with the GeoJSON's own region spelling.
 *
 * @param {string} name
 * @returns {{name: string, region: string} | null}
 */
export const findDistrictByName = (name, collection = DistrictsData) => {
  const feature = collection.features.find((f) => f.properties.District === name);
  return feature ? { name: feature.properties.District, region: feature.properties.Region } : null;
};

/**
 * Finds the district containing a [lng, lat] point, or null if it's outside
 * Ghana's districts (e.g. offshore). Runs fully offline against the bundled GeoJSON.
 *
 * @param {[number, number]} lngLat
 * @param {object} [collection] - GeoJSON FeatureCollection; defaults to the bundled districts
 * @returns {{name: string, region: string} | null}
 */
export const findDistrictAt = (lngLat, collection = DistrictsData) => {
  for (const feature of collection.features) {
    if (polygonsOf(feature.geometry).some((rings) => pointInPolygon(lngLat, rings))) {
      return { name: feature.properties.District, region: feature.properties.Region };
    }
  }
  return null;
};
