# AgriPulse impact assessment

Every impact figure AgriPulse shows (in the app, the presentation and the demo video) comes from this page.
All of them are **potential** impacts: estimates built from published evidence, not results measured in the field.

**One source of truth.** The effect sizes and baselines live in
[`src/data/practiceImpact.json`](src/data/practiceImpact.json), written by notebook
[`04_lending_planner.ipynb`](server/ml/notebooks/04_lending_planner.ipynb). The app's calculations are
`practiceImpact()` in [`src/utils/creditCheck.js`](src/utils/creditCheck.js) and `summarizeImpact()` in
[`src/utils/lendingPlan.js`](src/utils/lendingPlan.js). The financial-inclusion figures come from notebooks
00–04 (see [`server/ml/output/lineage.json`](server/ml/output/lineage.json)).

---

## 1. Headline numbers

### Resource efficiency and waste (SDG 12.2, 12.3)

| Metric | Per hectare, per season | Practice | SDG |
|---|---|---|---|
| Grain loss avoided | **≈198 kg** (0.198 t) | Hermetic bags, silos or cold storage | 12.3 food loss |
| Irrigation water saved | **≈2.78 million litres** | Drip irrigation instead of furrow | 12.2 resource efficiency |
| Extra harvest, same land | 0.111 t | Weather or farming advice by phone or radio | 2.3, 12.2 |
| Extra harvest, same land | 0.111 t | Composting, cover crops or minimal tillage | 2.3, 12.2 |
| Extra harvest, same land | 0.332 t | Certified or drought-tolerant seed | 2.3, 13.1 |
| Extra harvest, same land | 0.443 t | Agroforestry or no bush burning | 2.3, 13.1 |

**Worked example (Ama, in the demo).** Ama farms 2 ha and uses drip irrigation, composting, improved seed
and weather advice:

- Water saved: 2.78M L × 2 ha = **≈5.6 million litres** a season.
- Extra harvest: (0.111 + 0.111 + 0.332) t × 2 ha = **≈1.1 tonnes** a season.
- Grain loss avoided: 0, because she doesn't use improved storage.

### Financial inclusion (SDG 8.10)

| Metric | Value | Source |
|---|---|---|
| Ghanaian farming adults who own a phone but have no formal account | **≈1.36 million** (of 3.33M farming adults) | Notebooks 02–03: census × model (MRP) |
| Districts covered by the estimates | 272 | Notebook 03 |
| Top 10 opportunity districts: farmers / reachable and unbanked | 184,111 / 79,141 | Notebook 04 |
| Countries the models already cover | 34 in Sub-Saharan Africa | Notebook 01 |

### The wider SDG picture (Sub-Saharan Africa, Findex 2025)

These baseline figures show the size of each problem AgriPulse speaks to (notebook 00, `landingStory.json`):

| SDG | Indicator | Sub-Saharan Africa | Elsewhere |
|---|---|---|---|
| 1.4 No poverty | Adults with no account | 44% | 24% |
| 2.3 Zero hunger | Farmers with a formal account | 34% | 64% |
| 5.a Gender equality | Gender gap in formal accounts | 7.5 pts (Ghana: 15.2 pts) | 4.9 pts |
| 8.10 Financial access | Bank branches per 100,000 adults | 4.7 | 17.1 |
| 10.2 Reduced inequalities | Urban–rural gap in formal accounts | 9.3 pts | 4.4 pts |
| 12.3 Food loss | Grain lost after harvest | 10–12% (APHLIS) | n/a |
| 13.1 Climate action | Adults hit by severe weather | 35% | 19% |

---

## 2. Method

**Baselines** (Ghana, applied per hectare):

| Baseline | Value | Source |
|---|---|---|
| Maize yield | 2.77 t/ha (2024) | [FAO via Our World in Data](https://ourworldindata.org/grapher/maize-yields) |
| Post-harvest storage loss | 10% of the harvest (low end of APHLIS 10–12%) | [World Bank](https://www.worldbank.org/en/programs/africa-myths-and-facts/publication/is-post-harvest-loss-significant-in-sub-saharan-africa) |
| Maize seasonal water need | 500 mm (low end of FAO's 500–800 mm) | [FAO, crop water needs](https://www.fao.org/4/s2022e/s2022e07.htm) |
| Typical farm size | 2 ha (most holdings are smaller) | [FAO, Ghana at a glance](https://www.fao.org/ghana/our-office/ghana-at-a-glance/en) |

**Formulas** (per farmer, per season; `harvest` is the officer's recorded harvest when known, otherwise
2.77 t × hectares):

- **Grain loss avoided** = harvest × 10% storage loss × 71.4% reduction.
  At 1 ha: 2.77 × 0.10 × 0.714 = **0.198 t**.
- **Water saved** = hectares × 2.78M L. A 500 mm season is 5.0M L per hectare reaching the crop. Furrow
  irrigation (~60% efficient) needs 8.33M L to deliver that, drip (~90%) needs 5.56M L, so drip saves
  **2.78M L**, about a third.
- **Extra harvest** = harvest × the practice's yield effect (4%, 4%, 12% or 16%), summed over the practices used.
- **Lending plan totals** = the sum over every assessed farmer in the plan.

**Effect sizes and their evidence:**

| Practice | Effect used | Evidence |
|---|---|---|
| Hermetic storage | −71% storage loss (4.2% → 1.2% weight loss) | [Dijkink, Broeze & Vollebregt (2022), *Frontiers in Sustainable Food Systems* 6:767089](https://www.frontiersin.org/articles/10.3389/fsufs.2022.767089) |
| Drip irrigation | ~⅓ less water (90% vs 60% efficiency) | [FAO, Irrigation Water Management: irrigation efficiencies](http://www.fao.org/4/t7202e/t7202e08.htm) |
| Digital farm advice | +4% yield | [Fabregas, Kremer & Schilbach (2019), *Science* 366(6471)](https://doi.org/10.1126/science.aay3038) |
| Conservation agriculture | +4.0% maize yield | [Corbeels et al. (2020), *Nature Food* 1:447–454](https://doi.org/10.1038/s43016-020-0114-x) |
| Drought-tolerant seed | +12% (average rainfall years) | [Boucher et al. (2019), Feed the Future Innovation Lab](https://basis.ucdavis.edu/sites/g/files/dgvnsk466/files/2019-09/MRR%20Evidence%20Insight%20-%20DTM%20results.pdf) |
| Agroforestry | +16% maize yield (median) | [Baier et al. (2023), *Frontiers in Sustainable Food Systems* 7:1167686](https://www.frontiersin.org/articles/10.3389/fsufs.2023.1167686) |

**Financial-inclusion estimates** use multilevel regression and poststratification. Logistic regression is
trained on 33,836 Findex 2025 respondents in 34 Sub-Saharan countries, then applied to 18,876 GSS 2021
census cells. Added up across districts, it gives 41.8% of Ghanaian adults with a formal account, against
38.6% measured by the World Bank. Details are in the [model card](server/ml/output/model_card.json).

---

## 3. Assumptions

1. **Maize as the reference crop.** The harvest-based figures use Ghana's average maize yield unless the officer
   records the farmer's actual harvest. Other crops, such as Ama's vegetables, will differ.
2. **Published averages apply locally.** The effects come from studies in other settings: drought-tolerant seed
   from Mozambique and Tanzania, agroforestry from a global meta-analysis, digital advice from general
   (not weather-only) advice.
3. **Water savings assume an irrigated plot switching from furrow to drip.** A rain-fed farm saves no
   irrigation water, even though the same practice option also covers rainwater harvesting and mulching.
4. **Practices are as reported.** They are recorded at assessment and not yet verified.
5. **District estimates** assume that, within a census cell, phone ownership and farming are independent
   (stated in the model card).

## 4. Limits

- **Potential, not measured.** No figure here comes from a field trial of AgriPulse. They show what the
  practices AgriPulse rewards could achieve, so they guide lending rather than report outcomes.
- **Upper bound.** Effects are added up across practices, so overlapping benefits may be counted twice.
  Portfolio totals are a ceiling.
- **Associations, not causes.** The inclusion models describe who is likely to be banked. They don't show
  that changing a feature would change access.
- **Not yet measured:** carbon emissions, income gains, loan repayment performance and gender outcomes of
  the loans themselves. These are the next metrics to track in a pilot.

## 5. How a pilot would measure it

| Metric | How to measure | SDG |
|---|---|---|
| Farmers reached who were unbanked | Accounts opened through AgriPulse referrals | 8.10 |
| Women's share of the pipeline | Sex recorded at assessment | 5.a |
| Grain loss | Before and after storage audits, % weight loss | 12.3 |
| Irrigation water | Pump hours or meter readings on financed drip kits | 12.2 |
| Yield | Officer-recorded harvest each season | 2.3 |
| Repayment | Loan book performance, green vs standard terms | 8.10 |
