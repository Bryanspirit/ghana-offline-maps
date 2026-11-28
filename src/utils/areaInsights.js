// "Draw an area" insights: how much of each district a drawn shape covers, and
// what that means in people, farmers and unbanked farmers. Runs fully offline.
//
// Method (stated in the UI): the shape is sampled on a regular grid; each
// sample point is assigned to the district containing it. A district's share
// is the covered area / its total area, and its figures are scaled by that
// share, i.e. people are assumed to be spread evenly within each district.
import DistrictsData from "../geoData/District_272.json";
import { districtAreaKm2, pointInPolygon, pointInRing, polygonsOf, ringAreaKm2 } from "./districtLookup";

const KM_PER_DEG = 111.32;

const bboxOf = (points) => {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

const indexCache = new WeakMap();
/** Per-district bounding boxes, so each sample point only tests a few polygons. */
const indexOf = (collection) => {
  if (!indexCache.has(collection)) {
    indexCache.set(
      collection,
      collection.features.map((f) => ({
        name: f.properties.District,
        region: f.properties.Region,
        polygons: polygonsOf(f.geometry),
        bbox: bboxOf(polygonsOf(f.geometry).flatMap((rings) => rings[0])),
      }))
    );
  }
  return indexCache.get(collection);
};

/** A closed ring approximating a circle of `radiusKm` around [lng, lat]. */
export const circleRing = ([lng, lat], radiusKm, steps = 64) => {
  const dLat = radiusKm / KM_PER_DEG;
  const dLng = radiusKm / (KM_PER_DEG * Math.cos((lat * Math.PI) / 180));
  const ring = Array.from({ length: steps }, (_, i) => {
    const t = (2 * Math.PI * i) / steps;
    return [lng + dLng * Math.cos(t), lat + dLat * Math.sin(t)];
  });
  return [...ring, ring[0]];
};

/**
 * Which districts a drawn ring covers, and by how much.
 *
 * @param {Array<[number, number]>} ring - closed [lng, lat] ring
 * @returns {{areaKm2: number, districts: Array<{name: string, region: string, coveredKm2: number, share: number}>}}
 */
export const coverageOf = (ring, { samples = 4000, collection = DistrictsData, areaOf = districtAreaKm2 } = {}) => {
  const areaKm2 = ringAreaKm2(ring);
  const [minX, minY, maxX, maxY] = bboxOf(ring);
  // Grid spacing chosen so roughly `samples` points land in the bounding box.
  const step = Math.sqrt(((maxX - minX) * (maxY - minY)) / samples) || 1e-6;
  const index = indexOf(collection);
  const counts = new Map();
  let inside = 0;

  for (let y = minY + step / 2; y < maxY; y += step) {
    for (let x = minX + step / 2; x < maxX; x += step) {
      if (!pointInRing([x, y], ring)) continue;
      inside += 1;
      const hit = index.find(
        (d) =>
          x >= d.bbox[0] && x <= d.bbox[2] && y >= d.bbox[1] && y <= d.bbox[3] &&
          d.polygons.some((rings) => pointInPolygon([x, y], rings))
      );
      if (hit) counts.set(hit, (counts.get(hit) || 0) + 1);
    }
  }
  if (inside === 0) return { areaKm2, districts: [] };

  const kmPerSample = areaKm2 / inside;
  const districts = [...counts.entries()]
    .map(([d, n]) => {
      const coveredKm2 = n * kmPerSample;
      const total = areaOf(d.name, collection);
      return { name: d.name, region: d.region, coveredKm2, share: total ? Math.min(1, coveredKm2 / total) : 0 };
    })
    .sort((a, b) => b.coveredKm2 - a.coveredKm2);
  return { areaKm2, districts };
};

/**
 * Turns coverage into totals using per-district figures. Rates (formal
 * accounts, phones) are averaged weighted by the people each district
 * contributes to the area.
 */
export const summarizeArea = (coverage, dataByName) => {
  let population = 0;
  let farmers = 0;
  let reachable = 0;
  let formalWeighted = 0;
  let phoneWeighted = 0;
  let weight = 0;
  coverage.districts.forEach(({ name, share }) => {
    const d = dataByName[name];
    if (!d) return;
    const people = (d.population || 0) * share;
    population += people;
    farmers += (d.farmers || 0) * share;
    reachable += (d.reachable_unbanked_farmers || 0) * share;
    if (d.formal_account_pct != null && people > 0) {
      formalWeighted += d.formal_account_pct * people;
      phoneWeighted += (d.phone_ownership_pct || 0) * people;
      weight += people;
    }
  });
  return {
    areaKm2: coverage.areaKm2,
    population,
    density: coverage.areaKm2 > 0 ? population / coverage.areaKm2 : 0,
    farmers,
    reachableUnbanked: reachable,
    formalAccountPct: weight ? formalWeighted / weight : null,
    phoneOwnershipPct: weight ? phoneWeighted / weight : null,
  };
};
