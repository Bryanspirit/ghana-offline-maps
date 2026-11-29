# AgriPulse Ghana: 2½-minute demo script

**Track:** Finance, covering financial inclusion and sustainable finance.
**Title:** *A Web-Based Approach to Supporting Lenders' Credit Decisions for Smallholder Farmers Using
Machine Learning Algorithms: Advancing Financial Inclusion (SDG 8.10) and Sustainable Production
(SDG 12) in Sub-Saharan Africa: A Ghana Prototype*
**One line:** AgriPulse shows lenders which of Africa's farmers are likely to qualify for finance and
which farm sustainably, then turns that into a lending plan.

---

## Before you present (5 minutes beforehand)

- [ ] Open the live site in a **fresh browser window**, full screen:
      https://bryanspirit.github.io/ghana-offline-maps/ (hard refresh: **Ctrl+F5**).
- [ ] On the landing page, check that **all collapsed sections are closed** (they start closed after a refresh).
- [ ] Open **View the application**, then click **Start a new plan** (top right) so no old shortlist or
      farmers show. Leave Step 1 on **Ghana**.
- [ ] Visit the Lending Planner and Credit Check once so the data is cached, then go back to the landing page.
- [ ] Browser zoom 100%. Close notifications.

---

## The script (about 2:30)

| Time | On screen | Say |
|---|---|---|
| **0:00–0:15** | Landing page, **title** at the top | "Financial institutions decide how Africa's farmers produce and invest, but they lend without seeing either inclusion or sustainability. Our question: **who qualifies, and who farms sustainably?**" |
| **0:15–0:35** | Scroll to **1 · The problem**: the three key numbers | "Across Sub-Saharan Africa only **34% of farmers** have a formal account, against **64%** elsewhere. Women and rural adults trail by **7.5** and **9.3 points**. And **35%** of adults were hit by severe weather, nearly double elsewhere." |
| **0:35–0:50** | **2 · Evidence**: expand **"Reach isn't the barrier"** (Ghana is already selected in the country explorer; point at its orange dot) | "Reach isn't the problem; visibility is. Mobile money has overtaken banks in **25 of 34** countries. Ghana is **2nd** for mobile money but **11th** for formal accounts: connected, but unbanked." |
| **0:50–1:10** | **3 · Why Ghana**: the **district map** and the **funnel** | "Ghana publishes its census by district, so we applied a model trained on **33,836** survey respondents from **34** African countries to every district. Of **3.33 million** farming adults, **1.36 million** own a phone but have no formal account: the market lenders can't see. Hover the map and it shows where they are." |
| **1:10–1:20** | **5 · Impact**: the **sacks** graphic | "And it's not just access. Hermetic storage alone saves about **198 kg** of grain per hectare each season, and drip irrigation saves about **2.8 million litres**. Every figure is sourced." |
| **1:20–1:35** | Click **View the application** → **Step 1 · Choose a market** (Ghana) | "Lenders start by choosing a market. Any of 140 countries loads as a live profile; Ghana is flagged **connected but unbanked**, with the lender takeaways generated from its own data." Click **Target Ghana's districts →**. |
| **1:35–1:50** | **Step 2**: click **Add top 10** | "One click shortlists the ten strongest districts: **184,111 farmers**, of whom **79,141** own a phone but have no formal account." Click **Next**. |
| **1:50–2:15** | **Step 3 · Assess farmers**: click **Kwame (maize)**, then **Ama (vegetables)** | "In the field, an officer assesses each farmer, offline, on the device. **Kwame** has no phone, no account and no credit history, so step one is getting connected. **Ama** uses drip irrigation, composting, improved seed and weather advice: her sustainability score is **70**, and she has an account and a repaid loan, so she qualifies for a **green asset loan**: a solar pump or drip kit." Click **Add to plan** for each. |
| **2:15–2:30** | **Step 4 · Lending plan** | "The plan writes itself: districts, the farmer pipeline, delivery channels, and the **potential resource impact**: Ama's practices alone could save about **5.6 million litres** of water and add about **1.1 tonnes** of harvest a season. **AgriPulse: find them, assess them, finance them sustainably.**" |

**If you're running short on time,** skip Step 1 of the planner (1:20–1:35): go straight from the
landing page's floating button to Step 2. The story still holds.

---

## Key numbers (all from the app)

| Figure | Value | Source |
|---|---|---|
| Farmers with a formal account, SSA vs rest of world | 34% vs 64% | Findex 2025, notebook 00 |
| Gender / urban–rural gap, SSA | 7.5 / 9.3 pts (4.9 / 4.4 elsewhere) | Findex 2025 |
| Hit by severe weather, SSA vs elsewhere | 35% vs 19% | Findex 2025 |
| Mobile money ahead of formal accounts | 25 of 34 SSA countries | Findex 2025 |
| Ghana: mobile money / formal account | 78% (2nd of 35) / 39% (11th of 35) | Findex 2025 |
| Ghana gender gap | 15.2 pts (3rd-largest in SSA) | Findex 2025 |
| Ghana farming adults → own a phone → no formal account | 3.33M → 2.58M → **1.36M** | Census × model, notebooks 02–03 |
| Top 10 districts: farmers / reachable unbanked | 184,111 / 79,141 | notebook 04 |
| Top opportunity districts | Asunafo South, Dormaa West, Bodi | notebook 04 |
| Hermetic storage: grain saved per ha per season | ≈198 kg | Dijkink et al. 2022; notebook 04 |
| Drip vs furrow irrigation: water saved per ha | ≈2.8M litres | FAO; notebook 04 |
| Model accuracy, formal account (held-out Ghanaians) | AUC 0.78 | notebook 01 |
| Model total for Ghana vs measured | 41.8% vs 38.6% | notebook 03 |

---

## Questions judges are likely to ask

**"Which model do you use?"**
Regularised logistic regression, for all four predictions. We trained gradient boosting as a challenger,
but it was only to be kept if it beat logistic regression by more than 0.01 AUC on Ghanaians. It never
did, so we kept the model we can explain and run in the browser.

**"Is the model accurate?"**
On Ghanaians it never saw in training: AUC **0.83** for any account, **0.78** for a formal account,
**0.68** for formal borrowing (our weakest) and **0.79** for digital farm information. Added up across
districts, the model gives 41.8% with a formal account against 38.6% measured by the World Bank.

**"How can you estimate districts when the survey has no districts?"**
Multilevel regression and poststratification (MRP), a standard method in survey statistics. The model
learns how access depends on age, sex, education, phone ownership, urban or rural, and farming. We then
apply it to each district's actual census population mix (18,876 census cells).

**"Where does the sustainability score come from?"**
It's a **set of lending rules we designed**, not a trained model. No public dataset scores farm practices
for credit (we checked the Findex codebook). Lenders can configure the points. The *impact* figures behind
each practice are published evidence (FAO, World Bank, Nature Food, Science). Be upfront about this;
judges respect it.

**"Does a high score mean a green loan?"**
Only together with an account and a repayment record. A farmer can reach 50 points and still be told
what's missing first, as the app shows.

**"Is it causal?"**
No. The drivers are associations. Their value is in targeting outreach, not in claiming cause.

**"How does it scale?"**
- **Other countries:** the models already cover 34 Sub-Saharan African countries, and Step 1 profiles 140.
  District targeting needs only a country's census cross-tabs.
- **Low connectivity:** the app works offline and runs on the device, which suits rural field agents.
- **Hosting:** it runs with no backend at all.

**"Can we check your numbers?"**
Yes. Every figure is reproducible in our Jupyter notebooks (linked on the landing page), and
`server/ml/output/lineage.json` records which notebook produced each file the app reads.

**"What about privacy?"**
Farmer assessments stay in the officer's browser. Raw survey microdata is never published; only
aggregated figures ship with the app.

---

## If something goes wrong

- **The page looks old or shows "This route could not load":** hard refresh (**Ctrl+F5**). The app also
  reloads itself once if a new version was published while the tab was open.
- **The map is blank:** refresh once (the basemap is still loading). Otherwise switch to the Lending
  Planner, which doesn't need the basemap.
- **Steps 2–4 are locked:** Step 1 has a country other than Ghana selected. Choose **Ghana**, or click
  **Continue with Ghana**.
- **A panel shows "No data":** use a district from the top-10 list (for example Asunafo South).
- **Live site down:** run locally with `npm run build:static && npx vite preview` and open the printed URL.
