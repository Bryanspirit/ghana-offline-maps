# Datasets

This folder holds the **inputs** to the notebooks. Its two subfolders are gitignored:

| Folder | What goes in it | In git? |
|---|---|---|
| `raw/` | The World Bank Global Findex 2025 microdata, which you download yourself | ❌ Never (licence) |
| `cache/` | Copies of the open-API pulls (GSS, IMF, World Bank), written by the notebooks | ❌ No (rebuilt automatically) |

The **processed** data *is* committed, so you can inspect and reuse it without any of the inputs:

| Processed file | What it is | Notebook |
|---|---|---|
| `server/ml/output/district_estimates.csv` | Finance-access estimates for every district (MRP) | 03 |
| `server/ml/output/district_census_profile.csv` | Census profile per district: population, phones, farmers, urban, education | 02 |
| `server/ml/output/district_population.csv` | 2010 and 2021 population and growth per district | 02 |
| `server/ml/output/lending_opportunity.csv` | Green farm-finance opportunity score per district | 04 |
| `server/ml/output/food_security_signal.csv` | Food-system pressure signal per district | 03 |
| `server/ml/output/region_agriculture.csv` | Census of Agriculture, by region | 03 |
| `server/ml/output/country_indicators.json` | Country indicators (Findex, IMF FAS, WDI) | 05 |
| `server/ml/output/model_card.json` | Model card: training data, metrics, drivers, assumptions | 01, 03, 04 |
| `src/data/*.json` | What the web app reads (scorer, lending rules, impact, landing story) | 00–05 |

`server/ml/output/lineage.json` records which notebook wrote each file, with a SHA-256 hash.

---

## Sources

### 1. World Bank Global Findex 2025 (microdata): download it yourself

- **What we use:** survey answers from about 144,000 adults in 140 economies on accounts, mobile money,
  borrowing, farming and climate shocks. We train on the 34 Sub-Saharan African countries (33,836 adults).
- **Link:** https://microdata.worldbank.org/index.php/catalog/7860/get-microdata
- **How to download:**
  1. Open the link and sign in, or create a free World Bank Microdata Library account.
  2. Accept the terms of use and download the **CSV** version of the world file.
  3. Put the `.csv` (or the downloaded `.zip`) in `server/ml/data/raw/`. We use
     `findex_microdata_2025_labelled_update112425.csv`.

**Why the raw file isn't in this repository:** the World Bank's terms of use for this microdata don't allow
it to be redistributed. Each user must get it from the World Bank under those terms, so we never commit,
upload or share the file. `raw/` is gitignored so it can't be committed by accident. Only **aggregated**
results (district estimates, country rates, model coefficients) are published, and none of them identifies
an individual respondent.

### 2. Ghana Statistical Service (GSS) StatsBank: downloaded automatically

- **What we use:** the 2021 Population and Housing Census (mobile-phone ownership and industry of employment,
  by district × sex × age × education × urban/rural), 2010 census population, and the Census of Agriculture.
- **Link:** https://statsbank.statsghana.gov.gh (open API: `https://statsbank.statsghana.gov.gh/api/v1/en`)
- **How to download:** nothing to do. Notebooks 02 and 03 call the API and cache the tables in `cache/` and `cache/gss/`.

### 3. IMF Financial Access Survey (FAS): downloaded automatically

- **What we use:** commercial bank branches, ATMs and mobile-money agents per 100,000 adults.
- **Link:** https://data.imf.org/ (dataset `IMF.STA,FAS`, open SDMX API)
- **How to download:** nothing to do. Notebook 05 pulls it and caches `cache/imf_fas.csv`.

### 4. World Bank World Development Indicators (WDI): downloaded automatically

- **What we use:** GDP per capita, PPP (constant international $), indicator `NY.GDP.PCAP.PP.KD`.
- **Link:** https://data.worldbank.org/indicator/NY.GDP.PCAP.PP.KD
- **How to download:** nothing to do. Notebook 05 pulls it and caches `cache/wb_gdp_pc_ppp.csv`.

### 5. Published evidence for the impact figures

The per-practice effects (storage loss, irrigation water, yields) come from published studies, FAO and the
World Bank. Each one is listed with its link in [`src/data/practiceImpact.json`](../../../src/data/practiceImpact.json)
and explained in [`IMPACT.md`](../../../IMPACT.md).

---

## Rebuilding everything

With the Findex file in `raw/`, run all six notebooks (the first run needs internet for the API pulls):

```bash
cd server/ml
.venv/Scripts/python run_notebooks.py      # macOS/Linux: .venv/bin/python
```

Full setup steps are in [`docs/DATA_ACCESS.md`](../../../docs/DATA_ACCESS.md).
