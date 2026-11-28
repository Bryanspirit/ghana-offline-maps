# AgriPulse Ghana: 2-minute demo script

**Track:** Finance, covering financial inclusion and sustainable finance.
**One line:** AgriPulse shows fintechs where Ghana's reachable but unbanked farmers are, what to offer
each one, and how to make sustainable farming the route to better credit.

---

## Before you present (5 minutes beforehand)

- [ ] Open the hosted site (or `npm run dev`) in a **fresh browser window** at full screen.
- [ ] Open **Lending Planner → "Start a new plan"** (top right) so no old shortlist or test farmers show.
- [ ] Visit each page once so the maps and data are cached: Lending Planner, Explore Map, Credit Check,
      Compare Countries.
- [ ] Have two tabs ready: **Tab 1** `/plan` and **Tab 2** `/general-map`.
- [ ] Browser zoom at 100%. Close notifications.

---

## The script (about 2:00)

| Time | On screen | Say |
|---|---|---|
| **0:00–0:15** | Landing page | "In Ghana, **81% of adults have some account**, mostly mobile money, but only **39% have a formal one**. Farmers are reachable on their phones yet invisible to lenders, and lenders have no way to reward farming that saves water and soil. AgriPulse fixes both." |
| **0:15–0:30** | Click **Start a lending plan** (Step 1: Understand the market) | "We trained a machine-learning model on **33,836 World Bank Findex 2025** survey respondents across Sub-Saharan Africa. Ghana's mobile money is second-highest in the region, at **78%**, but formal access lags. Across 140 countries, **mobile money spreads where bank branches are scarce**, so it's the channel for rural farmers." |
| **0:30–0:55** | **Next: Target districts.** Point at the mini-map, then click **Add top 10** | "Then we did something no survey can: we applied the model to **every district's 2021 census population** to estimate financial access for all 272 districts. Darker green is where reachable, unbanked farmers are concentrated. One click shortlists the top 10: **79,141 farmers who own a phone but have no formal account**." |
| **0:55–1:15** | **Tab 2 (Explore Map).** Zoom out a little, click **◎ Radius (10 km)**, then click a town | "A lender can also ask about any place. Draw a 10 km radius around a branch and AgriPulse estimates the people, farmers and unbanked farmers inside it, and which districts it covers. One click adds them to the plan." |
| **1:15–1:40** | **Tab 1, Next: Assess farmers.** Click **Kwame**, then **Ama** | "In the field, an officer assesses each farmer. It runs **offline, on the device; nothing is sent or stored**. Kwame has no phone, so step one is getting connected. Ama farms with drip irrigation, composting and improved seed: her **sustainability score is 70**, which unlocks a **green asset loan** for a solar pump or storage. **Sustainable practice becomes the route to better credit.**" Click **Add to plan** for each. |
| **1:40–1:55** | **Next: Lending plan** | "The plan writes itself: districts, the farmer pipeline by product, delivery channels, and a summary ready for the credit committee, which you can print or export." |
| **1:55–2:00** | Stay on the plan | "AgriPulse: **find them, assess them, finance them sustainably.**" |

**If you're running short on time,** skip the Explore Map radius (0:55–1:15). The story still holds.

---

## Key numbers (all from the app)

| Figure | Value | Source |
|---|---|---|
| Ghanaian adults with any account / a formal account | 81% / 39% | Findex 2025 |
| Ghana's mobile money ownership (rank in Sub-Saharan Africa) | 78% (2nd of 34) | Findex 2025 |
| Gender gap in formal accounts | 15 points (regional average 7) | Findex 2025 |
| Farmers with a phone but no formal account, all districts | ~1.35 million | AgriPulse model |
| Top 10 opportunity districts: farmers / reachable unbanked | 184,111 / 79,141 | AgriPulse model |
| Top opportunity districts | Asunafo South, Dormaa West, Bodi | AgriPulse model |
| Model accuracy on held-out Ghanaians (formal account) | AUC 0.78 | 5-fold cross-validation |
| Model total for Ghana vs measured | 41.8% vs 38.6% | Validation |

---

## Questions judges are likely to ask

**"Is the model accurate?"**
On Ghanaians it never saw in training, it ranks who has a formal account correctly 78% of the time (AUC
0.78). Added up across all districts, it gives 41.8% nationally against 38.6% measured by the World Bank.

**"How can you estimate district-level access when the survey has no districts?"**
We use multilevel regression and poststratification (MRP), a standard method in survey statistics. The
model learns how access depends on age, sex, education, phone ownership, urban or rural, and farming. We
then apply it to each district's actual census population mix.

**"Where does the sustainability score come from?"**
It's a **set of lending rules we designed**, not a trained model. No public dataset scores farm practices
for credit. Lenders can configure the points. The next step is to calibrate it on real repayment data from
a partner lender. Be upfront about this; judges respect it.

**"Is it causal?"**
No. The drivers are associations. Their value is in targeting outreach, not in claiming cause.

**"How does it scale?"**
- **Other countries:** the model already covers 34 Sub-Saharan African countries. Adding a country needs
  only its census tables.
- **Low connectivity:** the app works offline and runs on the device, which suits rural field agents.
- **Hosting:** it can run with no backend at all.

**"What about privacy?"**
Farmer assessments stay in the officer's browser. Raw survey microdata is never published; only
aggregated figures ship with the app.

---

## If something goes wrong

- **The map is blank:** refresh once (the basemap is still loading). Otherwise switch to the Lending
  Planner, which doesn't need the basemap.
- **A panel shows "No data":** use a district from the top-10 list (for example Asunafo South).
- **Live site down:** run locally with `npm run build:static && npx vite preview` and open the printed URL.
