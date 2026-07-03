# Ghana Offline Maps

An offline-first interactive map of Ghana built with **React + Vite + MapLibre GL**. It renders
a full vector basemap, 3D buildings, and a searchable index of ~10,700 places (regions, districts,
hospitals, towns, neighbourhoods, villages) **with no internet connection and no Mapbox token** —
all tiles, fonts, and icons are served locally.

## Tech stack

- **React 18 + Vite** — app + dev server
- **MapLibre GL JS** — open-source map renderer (no token required)
- **PMTiles** — single-file vector basemap read via HTTP range requests
- **Protomaps basemaps** — style + fonts + sprites (all self-hosted in `public/`)
- **Tailwind CSS** — styling

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

### ⚠️ The basemap file is not in git

`public/ghana.pmtiles` (~226 MB) is **gitignored** to keep the repo lean, so after a fresh clone
the maps will be blank until you regenerate it. It needs the internet **once**:

```bash
# 1. Download the extractor CLI: https://github.com/protomaps/go-pmtiles/releases
# 2. Extract Ghana's tiles from the global Protomaps basemap into public/:
pmtiles extract https://demo-bucket.protomaps.com/v4.pmtiles public/ghana.pmtiles \
  --bbox=-3.30,4.55,1.30,11.25
```

After that the app runs fully offline.

## Search index

Search reads a prebuilt index at `src/data/searchIndex.json`. To rebuild it (e.g. after changing
the data), see `scripts/buildSearchIndex.cjs`:

```bash
# Optional: refresh OSM place names (needs internet)
curl --data-urlencode "data@scripts/gh_places.overpass" \
  https://overpass-api.de/api/interpreter -o scripts/gh_places.json

node scripts/buildSearchIndex.cjs
```

## Project layout

```
public/
  ghana.pmtiles            # offline vector basemap (gitignored — regenerate)
  basemaps-assets/         # local fonts (glyphs) + icon sprites
src/
  contexts/GlobalMapContext.jsx   # provides MapLibre + registers pmtiles:// protocol
  utils/offlineStyle.js           # builds the local MapLibre style
  utils/add3DBuildings.js         # 3D building extrusions
  utils/pitchToggleControl.js     # 2D/3D toggle control
  components/OfflineSearch.jsx     # offline search box
  components/MapLegend.jsx         # legend overlay
  data/searchIndex.json           # prebuilt search index
  pages/                          # the map pages
scripts/
  buildSearchIndex.cjs            # regenerates the search index
```

## Available scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run preview` — preview the production build
- `npm run lint` — run ESLint
