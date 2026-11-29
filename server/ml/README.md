# server/ml: notebooks behind every number in AgriPulse

Each web-app tab has one Jupyter notebook. Each notebook follows the same ML lifecycle:
**problem definition → data collection → preparation → EDA → feature engineering → modelling →
evaluation → interpretation → deployment → monitoring**.

The Node API (`server/src`) and the frontend compute nothing themselves. They load, display, or
(for a drawn area or a plan) add up the files these notebooks write.

```
notebooks/
  00_problem_discovery.ipynb  Landing page       Sub-Saharan Africa → Ghana: evidence, typology, SDGs → landingStory.json
  01_credit_check.ipynb       Credit Check       Findex models → creditModel.json, model card, *.pkl
  02_explore_map.ipynb        Explore Map        GSS census layers, population growth & pressure
  03_district_insights.ipynb  District Insights  MRP district estimates, food-system pressure
  04_lending_planner.ipynb    Lending Planner    green farm-finance opportunity, lending rules,
                                                 sourced green-practice impact (SDG 12) → practiceImpact.json
  05_compare_countries.ipynb  Compare Countries  country indicators + driver model
agripulse_ml/                 shared code the notebooks import (paths, GSS client, census cells,
                              features, matching, scoring, lineage, plotting)
tests/                        unit tests for agripulse_ml
run_notebooks.py              runs the notebooks in dependency order, saving outputs in place
output/lineage.json           artifact → producing notebook(s), inputs, tabs, SHA-256, time
```

## Running

```bash
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt
# Findex 2025 microdata (World Bank terms forbid redistribution) → data/raw/
.venv/Scripts/python run_notebooks.py          # all, in order: 01 → 02 → 03 → 04 → 05 → 00
.venv/Scripts/python run_notebooks.py 03 04    # a subset (by number prefix)
.venv/Scripts/python -m unittest discover tests
cd .. && npm run ingest:all                    # load the outputs into Postgres
```

Dependencies: **01** trains the models that **03** applies. **02** builds the census profile and
population growth that **03** and **04** use. **03** writes the district estimates that **04**
ranks. **05** stands alone. **00** tells the whole story from the others' outputs, so it runs last. API pulls (GSS StatsBank, IMF, World Bank) are cached in
`data/cache/`, so re-runs are reproducible offline. Delete the cache to re-pull.

Each notebook's **monitoring** section diffs its output against what the deployed static
site serves (`public/static-api/`) or the last commit. You see what will change before you
export.

## Lineage: from screen to notebook

| Tab | What you see | API / import | File | Notebook |
|---|---|---|---|---|
| **Landing page** | Problem statement figures, evidence charts, why Ghana, solution metrics, SDG cards, impact | `src/data/landingStory.json` | same | 00 (reads 01–05) |
| **Lending Planner** | Ranked shortlist, green opportunity percentile & band | `/api/districts/finance` | `output/lending_opportunity.csv` | 04 |
| | Farmers, reachable unbanked, farmer & adult formal-account %, phone % | `/api/districts/finance` | `output/district_estimates.csv` | 03 (profile columns from 02) |
| | Suggested channel / entry product | `src/data/lendingRules.json` | same | 04 (business rules, labelled so) |
| | Plan summary, narrative, CSV | browser sums of the rows above | — | 03, 04 |
| | Impact panel: grain loss avoided, water saved, extra harvest | `src/data/practiceImpact.json` × practices recorded per farmer | same | 04 (sourced effect sizes) |
| | Ghana vs region benchmarks | `/api/countries` | `output/country_indicators.json` | 05 |
| | Place search | `src/data/searchIndex.json` | OpenStreetMap place names (`scripts/buildSearchIndex.cjs`) | reference data, not modelled |
| **District Insights** | Layer *Green finance* | `/api/districts/summary?model=green_finance_opportunity_v1` | `output/lending_opportunity.csv` | 04 |
| | Layer *Finance access* (estimated formal-account %, band) | `/api/districts/summary?model=finance_access_v1` | `output/district_estimates.csv` | 03 |
| | Layer *Food pressure* | `/api/districts/summary?model=food_security_signal_v1` | `output/food_security_signal.csv` | 03 (inputs from 02) |
| | Panel: estimated account / borrowing / farmer rates, reachable unbanked | `/api/districts/insights` | `output/district_estimates.csv` | 03 |
| | Panel: population 2010/2021, growth | `/api/districts/insights` | `output/district_population.csv` | 02 |
| | Panel: phones, farmers, urban, education | `/api/districts/insights` | `output/district_estimates.csv` (from `district_census_profile.csv`) | 02 |
| | Panel: regional agricultural-household share | `/api/districts/insights` | `output/region_agriculture.csv` | 03 |
| | Panel: "vs Ghana" baseline | `/api/districts/insights` | `model_card.json → national_profile` | 03 |
| | Model panel: training data, CV metrics, drivers, validation, weights | `/api/models/finance` | `output/model_card.json` | 01 (training), 03 (poststratification, food signal), 04 (green weights) |
| **Explore Map** | Layers *Population density*, *growth*, *farmers*, *phones* | `/api/districts/indicator?code=…` | `district_population.csv`, `district_estimates.csv` | 02 |
| | Finance layers & district panel | as District Insights | | 03, 04 |
| | Drawn-area card (adults, farmers, reachable unbanked, access) | `/api/districts/finance`, `…indicator?code=population_total&year=2021` | as above | 02, 03, 04 |
| | Legend breaks for indicator layers | computed in the browser from the served values | — | display only |
| **Credit Check** | P(account), P(formal account), P(borrowed), P(digital farm info), "why" factors | `src/data/creditModel.json` | same | 01 |
| | District context panel | `/api/districts/insights` | as District Insights | 02, 03 |
| | Practice list, points, evidence & sources, impact box | `src/data/practiceImpact.json` | same | 04 (points = lender policy; effects = published evidence) |
| | Product ladder | `src/utils/creditCheck.js` | — | lender rules, labelled so in the UI |
| **Compare Countries** | Every metric, ranking, regional average, driver chart | `/api/countries` | `output/country_indicators.json` | 05 |

District polygons (`src/geoData/District_272.json`) are reference geography. Notebook 02
matches their names to GSS census labels, so every census figure lands on the right polygon.

## What's committed

- `output/*.csv` and `output/*.json`: aggregates only, safe to share.
- `output/models/*.pkl`: gitignored, tied to the local scikit-learn version. Rebuilt by 01.
- `data/raw/`, `data/cache/`: gitignored (licence; regenerable).
