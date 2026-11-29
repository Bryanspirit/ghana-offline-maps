"""
Every file the notebooks read or write, in one place.

The web app never computes a number itself. It reads one of the DEPLOYED
artifacts below, and each artifact is written by exactly one notebook. That
mapping lives in lineage.py and is written to output/lineage.json.
"""
from __future__ import annotations

import os
from pathlib import Path

ML_ROOT = Path(__file__).resolve().parent.parent          # server/ml
REPO_ROOT = ML_ROOT.parent.parent                          # repository root
NOTEBOOKS = ML_ROOT / "notebooks"

RAW = ML_ROOT / "data" / "raw"          # Findex microdata (not redistributable, gitignored)
CACHE = ML_ROOT / "data" / "cache"      # API pulls (GSS, IMF, World Bank), gitignored, regenerable
GSS_CACHE = CACHE / "gss"

OUT = Path(os.environ.get("ML_OUTPUT_DIR", ML_ROOT / "output"))
MODELS = OUT / "models"

# Reference geography the web app draws: the 272 district polygons. The
# notebooks match these names to GSS census labels so every census figure
# lands on the right polygon.
DISTRICT_GEOJSON = REPO_ROOT / "src" / "geoData" / "District_272.json"

# Artifacts the frontend imports directly (bundled, no API needed).
WEB_DATA = REPO_ROOT / "src" / "data"
CREDIT_MODEL_JSON = Path(os.environ.get("SCORING_MODEL_PATH", WEB_DATA / "creditModel.json"))
LENDING_RULES_JSON = WEB_DATA / "lendingRules.json"
PRACTICE_IMPACT_JSON = WEB_DATA / "practiceImpact.json"

# Artifacts the Node API loads into Postgres / serves as files.
MODEL_CARD = OUT / "model_card.json"
DISTRICT_POPULATION = OUT / "district_population.csv"
DISTRICT_CENSUS_PROFILE = OUT / "district_census_profile.csv"
DISTRICT_ESTIMATES = OUT / "district_estimates.csv"
REGION_AGRICULTURE = OUT / "region_agriculture.csv"
FOOD_SECURITY = OUT / "food_security_signal.csv"
LENDING_OPPORTUNITY = OUT / "lending_opportunity.csv"
COUNTRY_INDICATORS = OUT / "country_indicators.json"
LINEAGE = OUT / "lineage.json"

# What the deployed static site currently serves, for regression checks.
STATIC_API = REPO_ROOT / "public" / "static-api"


def ensure_dirs() -> None:
    for d in (CACHE, GSS_CACHE, OUT, MODELS, WEB_DATA):
        d.mkdir(parents=True, exist_ok=True)
