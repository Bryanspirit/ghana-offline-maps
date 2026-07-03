/**
 * Builds src/data/searchIndex.json — the offline search index for OfflineSearch.jsx.
 *
 * Sources:
 *   - src/geoData/gh-regions.json                 (16 region polygons)
 *   - src/geoData/District_272.json               (272 district polygons)
 *   - src/geoData/hospital_locations_here.geojson (hospital points)
 *   - scripts/gh_places.json                      (OpenStreetMap places via Overpass)
 *
 * The OSM places are refreshed by re-running the query in scripts/gh_places.overpass:
 *   curl --data-urlencode "data@scripts/gh_places.overpass" \
 *        https://overpass-api.de/api/interpreter -o scripts/gh_places.json
 *
 * Run:  node scripts/buildSearchIndex.cjs
 */
const fs = require("fs");
const path = require("path");

const GEO = path.join(__dirname, "..", "src", "geoData");
const loadGeo = (f) => JSON.parse(fs.readFileSync(path.join(GEO, f), "utf8"));
const round = (n) => Math.round(n * 1e5) / 1e5;

// Flatten every [lng,lat] position out of any Polygon/MultiPolygon geometry.
function positions(geom) {
  const out = [];
  const walk = (a) => {
    if (typeof a[0] === "number") { out.push(a); return; }
    a.forEach(walk);
  };
  walk(geom.coordinates);
  return out;
}
function bbox(geom) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of positions(geom)) {
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  return [round(minX), round(minY), round(maxX), round(maxY)];
}

// OSM place=* value -> our display type + subtitle.
const PLACE_TYPE = {
  city: "Town", town: "Town",
  suburb: "Neighborhood", neighbourhood: "Neighborhood", quarter: "Neighborhood",
  village: "Village", hamlet: "Village",
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const entries = [];

// Regions (polygons)
for (const f of loadGeo("gh-regions.json").features) {
  if (!f.properties.name) continue;
  entries.push({ name: f.properties.name, type: "Region", sub: "Region of Ghana", bbox: bbox(f.geometry) });
}

// Districts (polygons)
for (const f of loadGeo("District_272.json").features) {
  const name = f.properties.District || f.properties.Label;
  if (!name) continue;
  entries.push({ name, type: "District", sub: (f.properties.Region || "") + " Region", bbox: bbox(f.geometry) });
}

// Hospitals (points)
const seenHosp = new Set();
for (const f of loadGeo("hospital_locations_here.geojson").features) {
  const name = f.properties.name;
  if (!name) continue;
  const key = name + "|" + f.geometry.coordinates.join(",");
  if (seenHosp.has(key)) continue;
  seenHosp.add(key);
  const [x, y] = f.geometry.coordinates;
  entries.push({ name, type: "Hospital", sub: f.properties.healthcare || f.properties.amenity || "health facility", center: [round(x), round(y)] });
}

// OSM places: towns, neighborhoods, villages (points)
const placesFile = path.join(__dirname, "gh_places.json");
if (fs.existsSync(placesFile)) {
  const seenPlace = new Set();
  for (const el of (JSON.parse(fs.readFileSync(placesFile, "utf8")).elements || [])) {
    const name = el.tags && el.tags.name;
    const kind = el.tags && el.tags.place;
    if (!name || !PLACE_TYPE[kind] || el.lon == null || el.lat == null) continue;
    const key = name + "|" + round(el.lon) + "," + round(el.lat);
    if (seenPlace.has(key)) continue;
    seenPlace.add(key);
    entries.push({ name, type: PLACE_TYPE[kind], sub: cap(kind), center: [round(el.lon), round(el.lat)] });
  }
} else {
  console.warn("WARN: scripts/gh_places.json not found — skipping OSM places.");
}

const outDir = path.join(__dirname, "..", "src", "data");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "searchIndex.json");
fs.writeFileSync(outFile, JSON.stringify(entries));

const counts = {};
entries.forEach((e) => { counts[e.type] = (counts[e.type] || 0) + 1; });
console.log("Wrote", entries.length, "entries ->", path.relative(process.cwd(), outFile));
console.log("By type:", JSON.stringify(counts));
console.log("File size:", (fs.statSync(outFile).size / 1024).toFixed(1), "KB");
