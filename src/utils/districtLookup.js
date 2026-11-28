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

export const polygonsOf = (geometry) =>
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

// Planar ring area in km²: longitude scaled by cos(latitude) at the ring's
// centre. Accurate to well under 1% at Ghana's size and latitude.
const KM_PER_DEG = 111.32;
export const ringAreaKm2 = (ring) => {
  const lat0 = (ring.reduce((s, p) => s + p[1], 0) / ring.length) * (Math.PI / 180);
  let twice = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    twice += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(twice / 2) * KM_PER_DEG * KM_PER_DEG * Math.cos(lat0);
};

let areaCache = null;

/** Land area of a district in km², from the bundled GeoJSON (holes subtracted). */
export const districtAreaKm2 = (name, collection = DistrictsData) => {
  if (!areaCache || collection !== DistrictsData) {
    const map = new Map();
    collection.features.forEach((f) => {
      const area = polygonsOf(f.geometry).reduce(
        (sum, rings) => sum + ringAreaKm2(rings[0]) - rings.slice(1).reduce((h, r) => h + ringAreaKm2(r), 0),
        0
      );
      map.set(f.properties.District, area);
    });
    if (collection !== DistrictsData) return map.get(name) ?? null;
    areaCache = map;
  }
  return areaCache.get(name) ?? null;
};
