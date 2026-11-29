# AgriPulse Ghana

**A Web-Based Approach to Supporting Lenders' Credit Decisions for Smallholder Farmers Using Machine
Learning Algorithms: Advancing Financial Inclusion (SDG 8.10) and Sustainable Production (SDG 12)
in Sub-Saharan Africa: A Ghana Prototype**

**Team CodeNova:** Bryan · Yasmin · Dami
10Alytics Global Hackathon 2026, Finance track (SDG 8.10 and SDG 12)

| | |
|---|---|
| Live app | https://bryanspirit.github.io/ghana-offline-maps/ |
| Pitch deck (PDF) | https://drive.google.com/file/d/1RRIfP0rBwP2qnonrV0_WGe9Ty3J6vMFn/view?usp=drivesdk |
| Demo video |https://drive.google.com/file/d/1YYJlU0g8WCT9XZQU6O8ZH5NghKBPKTHl/view?usp=drivesdk|
| Proposal |https://drive.google.com/file/d/1-T6n4g8EfoVLMicLwNmPQcL1QKIVy18H/view?usp=drivesdk|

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

## Data & models: Jupyter notebooks (server/ml)

Every number the web app shows is computed in one of six notebooks in
`server/ml/notebooks/`, one per tab plus one for the landing page. Each follows the ML lifecycle: problem
definition, data collection, preparation, EDA, feature engineering, modelling,
evaluation, interpretation, deployment and monitoring. The Node API only loads
the notebooks' output files. It computes nothing itself.

| Tab | Notebook | What it produces |
|---|---|---|
| Landing page | `00_problem_discovery.ipynb` | The problem story: Sub-Saharan Africa evidence, country typology, why Ghana, SDG impact → `src/data/landingStory.json` |
| Credit Check | `01_credit_check.ipynb` | Findex 2025 models (logistic regression vs gradient boosting), browser scorer `src/data/creditModel.json` |
| Explore Map | `02_explore_map.ipynb` | GSS census layers: population, 2010→21 growth, phones, farmers, urban, education; population pressure |
| District Insights | `03_district_insights.ipynb` | MRP district finance-access estimates, food-system pressure signal, validation |
| Lending Planner | `04_lending_planner.ipynb` | Green farm-finance opportunity score, channel/product rules `src/data/lendingRules.json`, sourced green-practice impact `src/data/practiceImpact.json` |
| Compare Countries | `05_compare_countries.ipynb` | Country indicators (Findex, IMF FAS, WDI) and the cross-country driver model |

**New collaborator? Start with [docs/DATA_ACCESS.md](docs/DATA_ACCESS.md)**: how to get each
data source (the Findex microdata needs your own free World Bank account) and rebuild everything.

`server/ml/README.md` traces each UI element to its notebook, and
`server/ml/output/lineage.json` records which notebook wrote each artifact (with a hash).

```bash
cd server/ml
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # macOS/Linux: .venv/bin/...
# Download the Findex 2025 world microdata (accept the World Bank terms) into data/raw/:
#   https://microdata.worldbank.org/index.php/catalog/7860/get-microdata
.venv/Scripts/python run_notebooks.py   # runs 01 -> 05 in order, saving outputs in the notebooks
cd .. && npm run ingest:all             # loads every notebook output into Postgres
npm run export:static                   # (API running) refresh public/static-api for the static site
```

Or open them interactively: `.venv/Scripts/jupyter lab notebooks/` (after `pip install jupyterlab`).

The raw Findex file is gitignored: the World Bank's terms forbid redistributing it. Only
aggregated, district-level outputs are committed. **[server/ml/data/README.md](server/ml/data/README.md)**
links every source, says how to download it, and lists the processed datasets that are committed.

### The trained model

The app uses four **regularised logistic regression** models trained on Findex 2025 (33,836 adults,
34 Sub-Saharan African countries). Gradient boosting was trained as a challenger but never beat logistic
regression by the required 0.01 AUC on held-out Ghanaian respondents.

| File | What it is |
|---|---|
| [`src/data/creditModel.json`](src/data/creditModel.json) | **The deployed model.** For each target: intercept (with Ghana's country effect folded in), coefficients for the 11 features, and Ghana's feature means. The browser scores a farmer with it (`src/utils/creditCheck.js`). |
| [`server/ml/output/model_card.json`](server/ml/output/model_card.json) | **The model card.** Training data, countries, features, cross-validated AUC and Brier for both models, the chosen model, Ghana drivers, poststratification assumptions and validation. |
| `server/ml/output/models/*.pkl` | The fitted scikit-learn pipelines. These are not committed: notebook 01 rebuilds them, and pickles are tied to the scikit-learn version and unsafe to load from an untrusted source. The JSON above holds the same coefficients. |

Scoring a profile with the JSON needs no Python or scikit-learn:

```
p = 1 / (1 + exp(-(intercept + Σ coef[f] × x[f])))
```

Each `x[f]` is 0 or 1: `female`, `urban`, `has_phone`, `farmer`, the age band (vs 15–24) and the education level (vs primary or less).

| Target (held-out Ghanaians) | AUC | Brier |
|---|---|---|
| Any account | 0.830 | 0.107 |
| Formal account | 0.775 | 0.185 |
| Borrowed formally | 0.677 | 0.190 |
| Digital farm information (farmers) | 0.788 | 0.122 |

### Impact

**[IMPACT.md](IMPACT.md)** gathers every impact figure in one place (grain loss avoided, water saved,
extra harvest and financial inclusion), with the method, assumptions, sources and limits.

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
