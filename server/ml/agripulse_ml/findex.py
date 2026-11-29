"""Loads the World Bank Global Findex 2025 microdata (individual survey respondents)."""
from __future__ import annotations

import os
from pathlib import Path

import pandas as pd

from .paths import RAW

FINDEX_URL = "https://microdata.worldbank.org/index.php/catalog/7860/get-microdata"


def load_raw() -> pd.DataFrame:
    override = os.environ.get("FINDEX_PATH")  # lets tests point at a synthetic file
    files = [Path(override)] if override else sorted([*RAW.glob("*.csv"), *RAW.glob("*.dta")])
    if not files:
        raise SystemExit(
            f"No Findex microdata found in {RAW}.\n"
            f"Download the Global Findex 2025 world file from {FINDEX_URL} "
            "and place the .csv or .dta in that folder."
        )
    path = files[0]
    if path.suffix == ".dta":
        return pd.read_stata(path, convert_categoricals=False)
    return pd.read_csv(path, low_memory=False, encoding_errors="replace")
