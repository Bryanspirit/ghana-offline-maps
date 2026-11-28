"""
Pulls the GSS PHC 2021 census cubes the MRP poststratification step needs and
writes them as tidy long-format CSVs in data/cache/.

Two cubes, both cross-tabulated by District x Sex x Age x Education x Locality:
  - ICT/ownmobile_table       -> population 15+ and how many own no mobile phone
  - Economic Activity/industry_table -> employed 15+ and how many work in agriculture

Those joint cross-tabs are what make poststratification possible: the model is
trained on individual Findex respondents, then applied to each census cell and
averaged with the cell's real population count as the weight.

Usage:  .venv/Scripts/python fetch_census.py
"""
from __future__ import annotations

import time
from itertools import product
from pathlib import Path

import pandas as pd
import requests

BASE = "https://statsbank.statsghana.gov.gh/api/v1/en/PHC%202021%20StatsBank"
CACHE = Path(__file__).parent / "data" / "cache"
AREA_CHUNK = 15  # areas per request — keeps each response well under the API's cell limit

EDUCATION_LEVELS = [
    "Never attended", "Nursery", "Kindergarten", "Primary", "JSS/JHS", "Middle", "SSS/SHS",
    "Secondary", "Voc/technical/commercial", "Post middle/secondary Certificate",
    "Post middle/secondary Diploma", "Tertiary/HND", "Tertiary - Bachelor's Degree",
    "Tertiary - Post graduate Certificate/Diploma", "Tertiary - Master's Degree",
    "Tertiary - PhD", "Other (specify)",
]

CUBES = {
    "ownmobile": {
        "path": "ICT/ownmobile_table.px",
        "measure_dim": "Own_functional_mobile",
        "measure_values": ["Total", "None"],
    },
    "industry": {
        "path": "Economic%20Activity/industry_table.px",
        "measure_dim": "Industry",
        "measure_values": ["Total", "Agriculture, forestry and fishing"],
    },
}


def _get(url: str, **kw) -> requests.Response:
    for attempt in range(4):
        try:
            res = requests.request(url=url, timeout=120, **kw)
            if res.status_code == 429:  # StatsBank rate-limits bursts
                time.sleep(5 * (attempt + 1))
                continue
            res.raise_for_status()
            return res
        except requests.RequestException:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"Gave up on {url}")


def jsonstat_to_frame(js: dict) -> pd.DataFrame:
    """Flattens a json-stat2 cube into one row per cell with a label column per dimension."""
    dims = js["id"]
    labels = []
    for d in dims:
        cat = js["dimension"][d]["category"]
        ordered = sorted(cat["index"].items(), key=lambda kv: kv[1])
        labels.append([cat["label"][k] for k, _ in ordered])
    values = js["value"]
    rows = [(*combo, values[i]) for i, combo in enumerate(product(*labels))]
    return pd.DataFrame(rows, columns=[*dims, "value"])


def fetch_cube(name: str, spec: dict) -> pd.DataFrame:
    meta = _get(f"{BASE}/{spec['path']}", method="GET").json()
    var = {v["code"]: v for v in meta["variables"]}
    areas = [a for a in var["Geographic_Area"]["values"] if a != "Ghana"]
    ages = [a for a in var["Age"]["values"] if a[0].isdigit() and int(a.split("-")[0].rstrip("+")) >= 15]

    frames = []
    for i in range(0, len(areas), AREA_CHUNK):
        chunk = areas[i:i + AREA_CHUNK]
        query = [
            {"code": spec["measure_dim"], "selection": {"filter": "item", "values": spec["measure_values"]}},
            {"code": "Education", "selection": {"filter": "item", "values": EDUCATION_LEVELS}},
            {"code": "Locality", "selection": {"filter": "item", "values": ["Rural", "Urban"]}},
            {"code": "Geographic_Area", "selection": {"filter": "item", "values": chunk}},
            {"code": "Sex", "selection": {"filter": "item", "values": ["Male", "Female"]}},
            {"code": "Age", "selection": {"filter": "item", "values": ages}},
        ]
        res = _get(f"{BASE}/{spec['path']}", method="POST",
                   json={"query": query, "response": {"format": "json-stat2"}})
        frames.append(jsonstat_to_frame(res.json()))
        print(f"[{name}] {min(i + AREA_CHUNK, len(areas))}/{len(areas)} areas")
        time.sleep(0.5)

    df = pd.concat(frames, ignore_index=True)
    df["value"] = pd.to_numeric(df["value"], errors="coerce").fillna(0)
    wide = df.pivot_table(
        index=["Geographic_Area", "Sex", "Age", "Education", "Locality"],
        columns=spec["measure_dim"], values="value", aggfunc="sum",
    ).reset_index()
    return wide


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, spec in CUBES.items():
        out = CACHE / f"census_{name}.csv"
        if out.exists():
            print(f"[{name}] cached at {out} — delete it to re-fetch")
            continue
        wide = fetch_cube(name, spec)
        wide.to_csv(out, index=False)
        print(f"[{name}] wrote {len(wide):,} cells -> {out}")


if __name__ == "__main__":
    main()
