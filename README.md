# AgriPulse Ghana

**Live demo:** https://bryanspirit.github.io/ghana-offline-maps/ (static build, no backend; deployed by `.github/workflows/pages.yml` on every push)

**District intelligence for sustainable farm finance.** AgriPulse maps food-system pressure across
Ghana's districts. It combines population growth from the 2021 Population & Housing Census with
agricultural household data from the Ghana Census of Agriculture, so that lenders, fintechs and
planners can see which farming communities need investment most.

It is built on an offline-first map of Ghana (**React + Vite + MapLibre GL**). The full vector
basemap, 3D buildings and a searchable index of about 10,700 places (regions, districts, hospitals,
towns, neighbourhoods, villages) all work **with no internet connection and no Mapbox token**.
Tiles, fonts and icons are served locally.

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

## Finance-access model (server/ml)

AgriPulse estimates **formal financial access for every district in Ghana**, a figure no
survey measures directly, using *multilevel regression and poststratification* (MRP):

1. **Train**: models predicting formal account ownership, any account, formal borrowing and
   digital farm-information use are trained on World Bank **Global Findex 2025** microdata
   (all Sub-Saharan African respondents, with a regularised country effect for Ghana).
   Logistic regression and gradient boosting are compared with 5-fold cross-validation scored on
   Ghanaian respondents.
2. **Poststratify**: the models are applied to every sex × age × education × urban/rural ×
   phone-ownership × farming group in each district's **GSS 2021 census** population, then averaged.
3. **Score**: the *green farm-finance opportunity* ranks districts by farmers who own a phone but
   have no formal account (reachable, unbanked), weighted towards farmers already using digital
   weather and farming information.

```bash
cd server/ml
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # macOS/Linux: .venv/bin/...
# Download the Findex 2025 world microdata (accept the World Bank terms) into data/raw/:
#   https://microdata.worldbank.org/index.php/catalog/7860/get-microdata
.venv/Scripts/python fetch_census.py   # GSS census cubes -> data/cache/ (a few minutes)
.venv/Scripts/python train.py          # -> output/model_card.json (metrics, drivers)
.venv/Scripts/python poststratify.py   # -> output/district_estimates.csv
.venv/Scripts/python country_indicators.py  # -> output/country_indicators.json (Compare Countries page)
cd .. && npm run ingest:finance        # loads the estimates into Postgres
```

The raw Findex file is gitignored: the World Bank's terms forbid redistributing it. Only
aggregated, district-level outputs are committed.

## Hosting with static data (no backend)

The whole app can run as a static site: every API response is pre-exported to
JSON in `public/static-api/`, and a static build reads those files instead of
calling the API.

```bash
# 1. With the API running (cd server && npm start), refresh the exported data:
cd server && npm run export:static
# 2. Build the static flavour (uses .env.static -> VITE_STATIC_DATA=true):
cd .. && npm run build:static      # output in dist/
```

**GitHub Pages** (the live demo) builds this flavour automatically via
`.github/workflows/pages.yml`, under the `/<repo>/` sub-path (`PAGES_BASE`).
`vercel.json` is also set up for this: Vercel runs `npm run build:static`, proxies the
GSS Stats page's StatsBank calls, and serves everything else as the SPA.

**Basemap:** the full `public/ghana.pmtiles` (~226 MB) is too big for git, so the
static build uses `public/ghana-web.pmtiles` (45 MB, zoom 0-13), committed to the
repo and set via `VITE_PMTILES_URL` in `.env.static`. Zoomed right in, 3D
buildings are coarser than the full file (small buildings drop out). To
regenerate it, or to use full detail from object storage with range requests
and CORS (e.g. Cloudflare R2), see [pmtiles](https://github.com/protomaps/go-pmtiles):

```bash
pmtiles extract public/ghana.pmtiles public/ghana-web.pmtiles --maxzoom=13
```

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
