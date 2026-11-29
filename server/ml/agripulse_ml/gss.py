"""
Ghana Statistical Service StatsBank client (PxWeb API, json-stat2 responses).

Every response is cached under data/cache/gss/, so re-running a notebook gives
the same numbers offline. Delete the cache folder to re-pull from GSS.
"""
from __future__ import annotations

import hashlib
import json
import time
from itertools import product

import pandas as pd
import requests

from .paths import CACHE, GSS_CACHE

BASE = "https://statsbank.statsghana.gov.gh/api/v1/en"

# Tables used across the notebooks.
POPULATION_2021 = "PHC%202021%20StatsBank/Population/population_table.px"
POPULATION_2010 = "PHC2010/Population/ethnic_table.px"
AGRI_HOUSEHOLDS = "Ghana%20Census%20of%20Agriculture%20(GCA)/Socio-Demographic%20Characteristics/table_3.2.px"

# Census cubes cross-tabulated District x Sex x Age x Education x Locality,
# the cells the MRP poststratification weights by.
CENSUS_CUBES = {
    "ownmobile": {
        "path": "PHC%202021%20StatsBank/ICT/ownmobile_table.px",
        "measure_dim": "Own_functional_mobile",
        "measure_values": ["Total", "None"],
    },
    "industry": {
        "path": "PHC%202021%20StatsBank/Economic%20Activity/industry_table.px",
        "measure_dim": "Industry",
        "measure_values": ["Total", "Agriculture, forestry and fishing"],
    },
}
EDUCATION_LEVELS = [
    "Never attended", "Nursery", "Kindergarten", "Primary", "JSS/JHS", "Middle", "SSS/SHS",
    "Secondary", "Voc/technical/commercial", "Post middle/secondary Certificate",
    "Post middle/secondary Diploma", "Tertiary/HND", "Tertiary - Bachelor's Degree",
    "Tertiary - Post graduate Certificate/Diploma", "Tertiary - Master's Degree",
    "Tertiary - PhD", "Other (specify)",
]
AREA_CHUNK = 15  # areas per request, keeps each response under the API's cell limit


def _request(method: str, url: str, **kw) -> requests.Response:
    for attempt in range(4):
        try:
            res = requests.request(method, url, timeout=120, **kw)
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


def _cached(key: str, fetch) -> dict:
    GSS_CACHE.mkdir(parents=True, exist_ok=True)
    path = GSS_CACHE / f"{hashlib.sha1(key.encode()).hexdigest()[:16]}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    data = fetch()
    path.write_text(json.dumps(data), encoding="utf-8")
    return data


def metadata(table: str) -> dict:
    return _cached(f"GET {table}", lambda: _request("GET", f"{BASE}/{table}").json())


def query(table: str, selections: list[dict]) -> dict:
    body = {"query": selections, "response": {"format": "json-stat2"}}
    return _cached(f"POST {table} {json.dumps(body, sort_keys=True)}",
                   lambda: _request("POST", f"{BASE}/{table}", json=body).json())


def dimension_values(table_meta: dict, code: str) -> list[str]:
    return next(v for v in table_meta["variables"] if v["code"] == code)["values"]


def item(code: str, values: list[str]) -> dict:
    return {"code": code, "selection": {"filter": "item", "values": values}}


def extract_dimension_values(js: dict, dim_code: str) -> dict[str, float]:
    """{label -> value} for one dimension when every other dimension is pinned to a single category."""
    dims, order, sizes = js["dimension"], js["id"], js["size"]
    idx = order.index(dim_code)
    stride = 1
    for s in sizes[idx + 1:]:
        stride *= s
    cat = dims[dim_code]["category"]
    out = {}
    for key, label in cat["label"].items():
        val = js["value"][cat["index"][key] * stride]
        if val is not None:
            out[label.strip()] = val
    return out


def jsonstat_to_frame(js: dict) -> pd.DataFrame:
    """Flattens a json-stat2 cube into one row per cell, one label column per dimension."""
    labels = []
    for d in js["id"]:
        cat = js["dimension"][d]["category"]
        ordered = sorted(cat["index"].items(), key=lambda kv: kv[1])
        labels.append([cat["label"][k] for k, _ in ordered])
    rows = [(*combo, js["value"][i]) for i, combo in enumerate(product(*labels))]
    return pd.DataFrame(rows, columns=[*js["id"], "value"])


def census_cube(name: str) -> pd.DataFrame:
    """One census cube, wide: a row per (area, sex, age, education, locality), a column per measure."""
    out = CACHE / f"census_{name}.csv"
    if out.exists():
        return pd.read_csv(out)
    spec = CENSUS_CUBES[name]
    meta = metadata(spec["path"])
    areas = [a for a in dimension_values(meta, "Geographic_Area") if a != "Ghana"]
    ages = [a for a in dimension_values(meta, "Age") if a[0].isdigit() and int(a.split("-")[0].rstrip("+")) >= 15]
    frames = []
    for i in range(0, len(areas), AREA_CHUNK):
        frames.append(jsonstat_to_frame(query(spec["path"], [
            item(spec["measure_dim"], spec["measure_values"]),
            item("Education", EDUCATION_LEVELS),
            item("Locality", ["Rural", "Urban"]),
            item("Geographic_Area", areas[i:i + AREA_CHUNK]),
            item("Sex", ["Male", "Female"]),
            item("Age", ages),
        ])))
        time.sleep(0.5)
    df = pd.concat(frames, ignore_index=True)
    df["value"] = pd.to_numeric(df["value"], errors="coerce").fillna(0)
    wide = df.pivot_table(index=["Geographic_Area", "Sex", "Age", "Education", "Locality"],
                          columns=spec["measure_dim"], values="value", aggfunc="sum").reset_index()
    CACHE.mkdir(parents=True, exist_ok=True)
    wide.to_csv(out, index=False)
    return wide
