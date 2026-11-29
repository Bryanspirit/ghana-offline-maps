# Getting the data (for collaborators)

AgriPulse uses four public data sources. You don't need any of them to **run the app**:
every number the app shows is already committed. You need them only to **re-run the
notebooks** in `server/ml/notebooks/`, for example to change a model or refresh the figures.

| Source | What it gives us | How you get it | In git? |
|---|---|---|---|
| **World Bank Global Findex 2025** (microdata) | Survey answers from ~144,000 adults: accounts, borrowing, farming, climate shocks | **Download it yourself** (free registration) | ❌ never |
| **Ghana Statistical Service StatsBank** | 2021 & 2010 census by district; Census of Agriculture | Automatic (open API) | Cached copy: no |
| **IMF Financial Access Survey** | Bank branches, ATMs, mobile-money agents | Automatic (open API) | Cached copy: no |
| **World Bank WDI** | GDP per capita | Automatic (open API) | Cached copy: no |

The notebooks' **outputs** are committed (`server/ml/output/`, `src/data/`, `public/static-api/`).
The **inputs** in `server/ml/data/raw/` and `server/ml/data/cache/` are gitignored. For each source's
link, licence and the list of committed datasets, see [server/ml/data/README.md](../server/ml/data/README.md).

---

## 1. Just want to run the app? No data needed

```bash
npm install
npm run dev               # http://localhost:5173: the landing page works straight away
```

The full app (Lending Planner, maps, Credit Check) reads from the API. Either:

- **Static mode (simplest):** `npm run build:static && npm run preview` serves the same pre-exported
  data as the live site, or
- **With the backend:** see [step 4](#4-load-the-outputs-into-the-app-optional).

---

## 2. Get the Findex 2025 microdata (needed to re-run the notebooks)

The World Bank's terms **do not allow redistributing** this file. Please don't commit it, upload
it to a shared drive, or send it in chat. Each collaborator downloads their own copy:

1. Go to **https://microdata.worldbank.org/index.php/catalog/7860/get-microdata**
2. Create a free World Bank Microdata Library account (or sign in) and accept the terms of use.
3. Download the **CSV** version of the world file.
4. Put the `.csv` (or `.dta`) file in **`server/ml/data/raw/`** (create the folder if needed).
   We use `findex_microdata_2025_labelled_update112425.csv`. Any Findex 2025 world file in that
   folder is picked up, and if there are several, the first alphabetically is used.

`server/ml/data/raw/` is gitignored, so the file can't be committed by accident. Check with
`git status` that it doesn't show up.

---

## 3. Re-run the notebooks

You need **Python 3.11+**. Everything else installs into a virtual environment:

```bash
cd server/ml
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt        # macOS/Linux: .venv/bin/pip ...

.venv/Scripts/python run_notebooks.py                # all six, in order (≈3–4 min)
.venv/Scripts/python run_notebooks.py 03 04          # or just some (by number)
.venv/Scripts/python -m unittest discover tests      # shared-code tests
```

**First run needs internet.** The notebooks pull the GSS census tables, IMF and World Bank series
and cache them in `server/ml/data/cache/` (gitignored). After that they run offline and give
the same numbers. Delete `data/cache/` to force a fresh pull.

**Order matters:** 01 trains the models, 02 builds the census layers, 03 makes the district
estimates, 04 ranks districts and sets lending rules, 05 builds the country data, and 00 (the
landing-page story) runs last because it reads all the others. `run_notebooks.py` handles this.

To open them interactively: `.venv/Scripts/pip install jupyterlab`, then
`.venv/Scripts/jupyter lab notebooks/`.

Each notebook ends with a **monitoring** cell that compares its output with what the live site
serves. Check it before committing, so you know what will change.

---

## 4. Load the outputs into the app (optional)

Only needed for the full backend (and to refresh the static site data).

```bash
docker compose up -d postgres          # Postgres on localhost:5436 (user/db: godseye)
cd server
npm install
npm run migrate                        # create tables (first time)
npm run seed:districts                 # the 272 districts (first time)
npm run ingest:all                     # load every notebook output into Postgres
npm start                              # API on http://localhost:4000

# in another terminal, from the repo root
npm run dev                            # frontend proxies /api to localhost:4000
```

To refresh the data the **live site** uses, keep the API running and then:

```bash
cd server && npm run export:static     # rewrites public/static-api/
```

---

## 5. What to commit after changing data or models

| Commit ✅ | Never commit ❌ |
|---|---|
| `server/ml/notebooks/*.ipynb` (with their outputs) | `server/ml/data/raw/` (Findex microdata) |
| `server/ml/output/*.csv`, `*.json` (incl. `lineage.json`) | `server/ml/data/cache/` (API pulls) |
| `src/data/*.json` | `server/ml/output/models/*.pkl` (rebuilt by notebook 01) |
| `public/static-api/` (after `export:static`) | `server/ml/.venv/` |

`server/ml/output/lineage.json` records which notebook produced every file the app reads.
`server/ml/README.md` traces each on-screen figure to its notebook.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `No Findex microdata found in .../data/raw` | Step 2: the file isn't in `server/ml/data/raw/` |
| A GSS/IMF/World Bank request fails or times out | Re-run; responses are cached once they succeed. Check your internet connection |
| Notebook 03 or 04 says a file is missing | Run them in order: `run_notebooks.py` (all) or `run_notebooks.py 01 02 03` |
| Lending Planner shows "Loading country data…" in `npm run dev` | The API isn't running: start it (step 4) or use static mode (step 1) |
| `pip install` fails on your Python version | Use Python 3.11–3.14 and a fresh `.venv` |

Questions: ask in the team chat before changing a model, because the live site's numbers come from these files.
