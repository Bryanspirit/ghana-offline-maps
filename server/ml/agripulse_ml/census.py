"""
Census cells for poststratification (the "P" in MRP).

A cell is one district x sex x age band x education x urban/rural group with
its 15+ population, plus, inside the cell, the share owning a phone and the
share employed in agriculture. The census publishes phone ownership and
industry in separate cubes, so their joint split inside a cell is not
observable. expand() assumes they are independent within the cell.
"""
from __future__ import annotations

import pandas as pd

from .features import CENSUS_EDUC_MAP, census_age_to_bin
from .gss import census_cube

KEYS = ["area", "female", "age_bin", "educ", "urban"]

# The 16 regions also appear in Geographic_Area. Flagged so district rows can
# be told apart from regional roll-ups.
REGIONS = {
    "Western", "Central", "Greater Accra", "Volta", "Eastern", "Ashanti", "Western North",
    "Ahafo", "Bono", "Bono East", "Oti", "Northern", "Savannah", "North East",
    "Upper East", "Upper West",
}


def _canon(df: pd.DataFrame) -> pd.DataFrame:
    return pd.DataFrame({
        "area": df["Geographic_Area"].str.strip(),
        "female": (df["Sex"] == "Female").astype(int),
        "age_bin": df["Age"].map(census_age_to_bin),
        "educ": df["Education"].map(CENSUS_EDUC_MAP),
        "urban": (df["Locality"] == "Urban").astype(int),
    })


def load_cells(mob: pd.DataFrame | None = None, ind: pd.DataFrame | None = None) -> pd.DataFrame:
    mob = census_cube("ownmobile") if mob is None else mob
    ind = census_cube("industry") if ind is None else ind

    m = _canon(mob)
    m["pop"] = mob["Total"].values
    m["no_phone"] = mob["None"].values
    m = m.dropna(subset=["age_bin", "educ"]).groupby(KEYS, as_index=False)[["pop", "no_phone"]].sum()

    i = _canon(ind)
    i["employed"] = ind["Total"].values
    i["agri"] = ind["Agriculture, forestry and fishing"].values
    i = i.dropna(subset=["age_bin", "educ"]).groupby(KEYS, as_index=False)[["employed", "agri"]].sum()

    cells = m.merge(i, on=KEYS, how="left").fillna({"employed": 0, "agri": 0})
    cells = cells[cells["pop"] > 0].copy()
    cells["p_phone"] = (1 - cells["no_phone"] / cells["pop"]).clip(0, 1)
    cells["p_farmer"] = (cells["agri"] / cells["pop"]).clip(0, 1)
    return cells


def expand(cells: pd.DataFrame) -> pd.DataFrame:
    """Splits each cell into its 4 phone x farmer sub-groups with their expected counts `n`."""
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
