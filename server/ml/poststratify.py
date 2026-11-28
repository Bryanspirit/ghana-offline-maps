"""
Poststratification: turns the individual-level Findex models into an estimate for
every Ghanaian district (the "P" in MRP).

For each district the census gives population counts by sex x age x education x
urban/rural, plus within each cell how many own no phone and how many work in
agriculture. Every cell is split into its phone/no-phone and farmer/non-farmer
sub-groups, the model scores each sub-group, and the district estimate is the
population-weighted average.

Assumption (documented in the model card): within a census cell, phone
ownership and farming are independent. The census publishes them in separate
cubes, so their joint distribution isn't observable.

Usage:  .venv/Scripts/python poststratify.py
Input:  data/cache/census_*.csv (fetch_census.py), output/models/*.pkl (train.py)
Output: output/district_estimates.csv, output/model_card.json (validation added)
"""
from __future__ import annotations

import json
import os
import pickle
from pathlib import Path

import numpy as np
import pandas as pd

from features import CENSUS_EDUC_MAP, census_age_to_bin, one_hot_design

ROOT = Path(__file__).parent
CACHE = ROOT / "data" / "cache"
OUT = Path(os.environ.get("ML_OUTPUT_DIR", ROOT / "output"))
KEYS = ["area", "female", "age_bin", "educ", "urban"]

# The 16 regions also appear in Geographic_Area; flagged so the loader can tell
# district rows from regional roll-ups.
REGIONS = {
    "Western", "Central", "Greater Accra", "Volta", "Eastern", "Ashanti", "Western North",
    "Ahafo", "Bono", "Bono East", "Oti", "Northern", "Savannah", "North East",
    "Upper East", "Upper West",
}


def load_cells() -> pd.DataFrame:
    mob = pd.read_csv(CACHE / "census_ownmobile.csv")
    ind = pd.read_csv(CACHE / "census_industry.csv")

    def canon(df: pd.DataFrame) -> pd.DataFrame:
        out = pd.DataFrame({
            "area": df["Geographic_Area"].str.strip(),
            "female": (df["Sex"] == "Female").astype(int),
            "age_bin": df["Age"].map(census_age_to_bin),
            "educ": df["Education"].map(CENSUS_EDUC_MAP),
            "urban": (df["Locality"] == "Urban").astype(int),
        })
        return out

    m = canon(mob)
    m["pop"] = mob["Total"].values
    m["no_phone"] = mob["None"].values
    m = m.dropna(subset=["age_bin", "educ"]).groupby(KEYS, as_index=False)[["pop", "no_phone"]].sum()

    i = canon(ind)
    i["employed"] = ind["Total"].values
    i["agri"] = ind["Agriculture, forestry and fishing"].values
    i = i.dropna(subset=["age_bin", "educ"]).groupby(KEYS, as_index=False)[["employed", "agri"]].sum()

    cells = m.merge(i, on=KEYS, how="left").fillna({"employed": 0, "agri": 0})
    cells = cells[cells["pop"] > 0].copy()
    cells["p_phone"] = (1 - cells["no_phone"] / cells["pop"]).clip(0, 1)
    cells["p_farmer"] = (cells["agri"] / cells["pop"]).clip(0, 1)
    return cells


def expand(cells: pd.DataFrame) -> pd.DataFrame:
    """Splits each cell into its 4 phone x farmer sub-groups with their expected counts."""
    parts = []
    for phone in (1, 0):
        for farmer in (1, 0):
            g = cells.copy()
            g["has_phone"], g["farmer"] = phone, farmer
            pw = g["p_phone"] if phone else 1 - g["p_phone"]
            fw = g["p_farmer"] if farmer else 1 - g["p_farmer"]
            g["n"] = g["pop"] * pw * fw
            parts.append(g)
    sub = pd.concat(parts, ignore_index=True)
    return sub[sub["n"] > 0]


def main() -> None:
    card_path = OUT / "model_card.json"
    card = json.loads(card_path.read_text())
    cells = load_cells()
    sub = expand(cells)
    X = one_hot_design(sub)
    X["economycode"] = card["focus_country"]

    for target in card["targets"]:
        with open(OUT / "models" / f"{target}.pkl", "rb") as fh:
            model = pickle.load(fh)["model"]
        sub[f"p_{target}"] = model.predict_proba(X)[:, 1]

    targets = list(card["targets"])
    sub["w_farmer"] = sub["n"] * sub["farmer"]
    rows = []
    for area, g in sub.groupby("area"):
        n = g["n"].sum()
        nf = g["w_farmer"].sum()
        row = {
            "area": area,
            "is_region": area in REGIONS,
            "adults_15plus": round(n),
            "phone_ownership_pct": 100 * np.average(g["has_phone"], weights=g["n"]),
            "urban_pct": 100 * np.average(g["urban"], weights=g["n"]),
            "secondary_plus_pct": 100 * np.average(g["educ"] >= 2, weights=g["n"]),
            "female_pct": 100 * np.average(g["female"], weights=g["n"]),
            "farmers_15plus": round(nf),
            "farmer_share_pct": 100 * nf / n,
        }
        for t in targets:
            if card["targets"][t]["population"] == "adults":
                row[f"{t}_pct"] = 100 * np.average(g[f"p_{t}"], weights=g["n"])
            row[f"{t}_farmers_pct"] = 100 * np.average(g[f"p_{t}"], weights=g["w_farmer"]) if nf > 0 else None
        # Addressable market for mobile-first green agri-finance: adults who farm,
        # own a phone (reachable), but have no account at a formal institution.
        reachable_unbanked_farmers = (g["n"] * g["farmer"] * g["has_phone"] * (1 - g["p_account_fin"])).sum()
        row["reachable_unbanked_farmers"] = round(reachable_unbanked_farmers)
        row["reachable_unbanked_farmers_pct"] = 100 * reachable_unbanked_farmers / n
        rows.append(row)

    est = pd.DataFrame(rows)
    districts = est[~est["is_region"]].copy()

    # Green farm-finance opportunity: where the addressable market is largest
    # relative to the district's adults, nudged up where farmers already use
    # their phones for weather/farming info (a climate-smart readiness signal).
    def pct_rank(s: pd.Series) -> pd.Series:
        return s.rank(pct=True, method="average") * 100

    districts["green_finance_opportunity"] = (
        0.7 * pct_rank(districts["reachable_unbanked_farmers_pct"])
        + 0.3 * pct_rank(districts["farm_info_digital_farmers_pct"].fillna(0))
    )
    districts["finance_access_score"] = districts["account_fin_pct"]
    est = est.merge(districts[["area", "green_finance_opportunity", "finance_access_score"]], on="area", how="left")
    est = est.round(2)
    est.to_csv(OUT / "district_estimates.csv", index=False)

    # Validation: national roll-up of the district estimates vs. what Findex
    # measured directly for Ghana. Large gaps would mean the census and survey
    # populations don't line up.
    national = {}
    for t in targets:
        if card["targets"][t]["population"] == "adults":
            col, w = f"{t}_pct", districts["adults_15plus"]
        else:
            col, w = f"{t}_farmers_pct", districts["farmers_15plus"]
        valid = districts[col].notna()
        national[t] = {
            "population": card["targets"][t]["population"],
            "mrp_national_pct": round(float(np.average(districts.loc[valid, col], weights=w[valid])), 1),
            "findex_observed_pct": round(card["targets"][t]["cv_metrics"]["logistic_regression"]["ghana_observed_rate"] * 100, 1),
        }
    card["poststratification"] = {
        "census": "GSS 2021 Population & Housing Census (ICT ownership + industry of employment cubes)",
        "n_districts": int(len(districts)),
        "n_cells": int(len(cells)),
        "assumption": "Phone ownership and agricultural employment are independent within a census cell "
                      "(sex x age x education x urban/rural x district).",
        "farmer_definition_note": "Survey: sold agricultural produce in the past year. Census: employed in "
                                  "agriculture, forestry and fishing.",
        "national_validation": national,
    }
    card_path.write_text(json.dumps(card, indent=2))
    print(f"Wrote {len(districts)} district estimates -> {OUT / 'district_estimates.csv'}")
    for t, v in national.items():
        print(f"  {t:18s} national MRP {v['mrp_national_pct']:5.1f}%  vs Findex observed {v['findex_observed_pct']:5.1f}%")


if __name__ == "__main__":
    main()
