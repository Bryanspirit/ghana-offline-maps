"""
Shared feature definitions for the finance-access model.

Every feature here must be observable in BOTH data sources:
  - Global Findex 2025 microdata (individual survey respondents) — for training
  - GSS PHC 2021 census cross-tabs (district population cells)   — for poststratification
That constraint is what lets a model trained on ~1,000 Ghanaian (and ~30,000
Sub-Saharan African) respondents produce an estimate for every district.
"""
from __future__ import annotations

import pandas as pd

AGE_BINS = ["15-24", "25-34", "35-44", "45-54", "55-64", "65+"]
EDUC_LEVELS = [1, 2, 3]  # Findex coding: 1 primary or less, 2 secondary, 3 tertiary+

# Census "highest level attended" -> Findex 3-level education. Post-secondary
# certificates/diplomas are non-tertiary (ISCED 4) so they map to secondary.
CENSUS_EDUC_MAP = {
    "Never attended": 1, "Nursery": 1, "Kindergarten": 1, "Primary": 1, "Other (specify)": 1,
    "JSS/JHS": 2, "Middle": 2, "SSS/SHS": 2, "Secondary": 2, "Voc/technical/commercial": 2,
    "Post middle/secondary Certificate": 2, "Post middle/secondary Diploma": 2,
    "Tertiary/HND": 3, "Tertiary - Bachelor's Degree": 3,
    "Tertiary - Post graduate Certificate/Diploma": 3, "Tertiary - Master's Degree": 3,
    "Tertiary - PhD": 3,
}

# Model targets. `population` says who the question applies to: some Findex
# questions are only asked of a subgroup, and the district estimate must be
# averaged over that same subgroup.
TARGETS = {
    "account": {
        "label": "Has any account (bank or mobile money)",
        "population": "adults",
    },
    "account_fin": {
        "label": "Has an account at a formal financial institution",
        "population": "adults",
    },
    "borrowed_formal": {
        "label": "Borrowed from a bank or mobile money provider (past year)",
        "population": "adults",
    },
    # Findex only asks this of respondents who sold agricultural produce
    # (fin42 == 1), so the model — and its district estimate — covers farmers only.
    "farm_info_digital": {
        "label": "Uses phone/internet for weather or farming information",
        "population": "farmers",
    },
}

BASE_FEATURES = ["female", "urban", "has_phone", "farmer"] + \
    [f"age_{b}" for b in AGE_BINS[1:]] + ["educ_2", "educ_3"]


def age_to_bin(age: float) -> str | None:
    if pd.isna(age) or age < 15:
        return None
    edges = [25, 35, 45, 55, 65]
    for edge, label in zip(edges, AGE_BINS):
        if age < edge:
            return label
    return AGE_BINS[-1]


def census_age_to_bin(label: str) -> str | None:
    lower = int(str(label).split("-")[0].rstrip("+"))
    return age_to_bin(lower)


def one_hot_design(df: pd.DataFrame) -> pd.DataFrame:
    """Builds the model matrix from canonical columns: female, urban, has_phone, farmer, age_bin, educ."""
    X = pd.DataFrame(index=df.index)
    for col in ["female", "urban", "has_phone", "farmer"]:
        X[col] = df[col].astype(float)
    for b in AGE_BINS[1:]:  # 15-24 is the reference category
        X[f"age_{b}"] = (df["age_bin"] == b).astype(float)
    X["educ_2"] = (df["educ"] == 2).astype(float)
    X["educ_3"] = (df["educ"] == 3).astype(float)
    return X[BASE_FEATURES]


def yes(series: pd.Series) -> pd.Series:
    """Findex 1=Yes/2=No/3=DK/4=Refused -> 1/0, DK/refused/missing -> NaN."""
    s = pd.to_numeric(series, errors="coerce")
    return s.map({1: 1.0, 2: 0.0})


def prepare_findex(raw: pd.DataFrame) -> pd.DataFrame:
    """Maps raw Findex microdata columns to the canonical schema shared with the census."""
    df = pd.DataFrame(index=raw.index)
    df["economy"] = raw["economy"].astype(str)
    df["economycode"] = raw["economycode"].astype(str)
    df["regionwb"] = raw["regionwb"].astype(str)
    df["wgt"] = pd.to_numeric(raw["wgt"], errors="coerce")
    df["female"] = pd.to_numeric(raw["female"], errors="coerce").map({1: 1, 2: 0})
    df["age_bin"] = pd.to_numeric(raw["age"], errors="coerce").map(age_to_bin)
    df["educ"] = pd.to_numeric(raw["educ"], errors="coerce").where(lambda s: s.isin(EDUC_LEVELS))
    df["urban"] = pd.to_numeric(raw["urbanicity"], errors="coerce").map({1: 0, 2: 1})
    df["has_phone"] = yes(raw["con1"])
    # Farmer proxy: received a payment for selling agricultural goods in the past year.
    # The census side uses "employed in agriculture, forestry and fishing".
    # Left NaN when unknown (DK/refused, or a country that skipped the question)
    # so those rows are dropped rather than silently counted as non-farmers.
    df["farmer"] = yes(raw["fin42"])

    df["account"] = pd.to_numeric(raw["account"], errors="coerce")
    df["account_fin"] = pd.to_numeric(raw["account_fin"], errors="coerce")
    formal = yes(raw["fin22a"])
    mobile = yes(raw["fin22a_1"]) if "fin22a_1" in raw else pd.Series(0.0, index=raw.index)
    df["borrowed_formal"] = ((formal == 1) | (mobile == 1)).astype(float).where(formal.notna() | mobile.notna())
    df["farm_info_digital"] = yes(raw["fin44"])
    return df
