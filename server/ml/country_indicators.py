"""
Cross-country comparison dataset + driver model.

Builds one row per economy in Global Findex 2025 from three sources:
  - Findex 2025 microdata (local, data/raw)  -> weighted inclusion & farming rates
  - IMF Financial Access Survey (API)        -> bank branches, ATMs, mobile-money agents
  - World Bank WDI (API)                     -> GDP per capita, PPP

Then fits a cross-country driver model: which country-level factors explain why
formal account ownership is higher in some countries than others. Standardised
linear regression, so each coefficient reads as "percentage points of formal
account ownership per one-standard-deviation increase", with bootstrap
intervals and cross-validated R².

Usage:  .venv/Scripts/python country_indicators.py
Output: output/country_indicators.json   (aggregates only — safe to commit)
"""
from __future__ import annotations

import json
import math
import os
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import requests
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import KFold, cross_val_predict

from train import load_raw

ROOT = Path(__file__).parent
OUT = Path(os.environ.get("ML_OUTPUT_DIR", ROOT / "output"))
CACHE = ROOT / "data" / "cache"
SEED = 42

IMF_URL = "https://api.imf.org/external/sdmx/2.1/data/IMF.STA,FAS/.{indicator}.....A?startPeriod=2018"
# (FAS indicator, sector, unit) -> our metric. PHTADLT_NUM = per 100,000 adults.
FAS_SERIES = {
    "bank_branches_per_100k": ("FA22", "COMBANK", "PHTADLT_NUM"),
    "atms_per_100k": ("FA18", "_Z", "PHTADLT_NUM"),
    "mobile_money_agents_per_100k": ("FA5", "_Z", "PHTADLT_NUM"),
}
WB_GDP_URL = ("https://api.worldbank.org/v2/country/all/indicator/NY.GDP.PCAP.PP.KD"
              "?format=json&per_page=20000&date=2019:2024")

# Metric catalogue the frontend renders from. `group` drives the page sections.
METRICS = {
    "account_fin": {"label": "Formal financial account", "unit": "%", "group": "access", "source": "Findex 2025"},
    "account_mob": {"label": "Mobile money account", "unit": "%", "group": "access", "source": "Findex 2025"},
    "account": {"label": "Any account", "unit": "%", "group": "access", "source": "Findex 2025"},
    "borrowed_formal": {"label": "Borrowed formally (bank or mobile money)", "unit": "%", "group": "access", "source": "Findex 2025"},
    "saved_formal": {"label": "Saved at a formal institution", "unit": "%", "group": "access", "source": "Findex 2025"},
    "gender_gap_pp": {"label": "Gender gap in formal accounts (men − women)", "unit": "pts", "group": "equity", "source": "Findex 2025"},
    "rural_gap_pp": {"label": "Urban–rural gap in formal accounts", "unit": "pts", "group": "equity", "source": "Findex 2025"},
    "farmer_share": {"label": "Adults selling agricultural produce", "unit": "%", "group": "farming", "source": "Findex 2025"},
    "farmer_account_fin": {"label": "Farmers with a formal account", "unit": "%", "group": "farming", "source": "Findex 2025"},
    "farmer_paid_digitally": {"label": "Farmers paid into an account or phone", "unit": "%", "group": "farming", "source": "Findex 2025"},
    "farmer_digital_info": {"label": "Farmers using digital weather/farming info", "unit": "%", "group": "farming", "source": "Findex 2025"},
    "climate_shock": {"label": "Hit by a natural disaster or severe weather", "unit": "%", "group": "farming", "source": "Findex 2025"},
    "food_on_credit": {"label": "Bought food on credit", "unit": "%", "group": "farming", "source": "Findex 2025"},
    "phone_ownership": {"label": "Own a mobile phone", "unit": "%", "group": "drivers", "source": "Findex 2025"},
    "secondary_plus": {"label": "Secondary education or higher", "unit": "%", "group": "drivers", "source": "Findex 2025"},
    "bank_branches_per_100k": {"label": "Bank branches per 100k adults", "unit": "per 100k", "group": "drivers", "source": "IMF FAS"},
    "atms_per_100k": {"label": "ATMs per 100k adults", "unit": "per 100k", "group": "drivers", "source": "IMF FAS"},
    "mobile_money_agents_per_100k": {"label": "Mobile-money agents per 100k adults", "unit": "per 100k", "group": "drivers", "source": "IMF FAS"},
    "gdp_pc_ppp": {"label": "GDP per capita (PPP, constant 2021 $)", "unit": "$", "group": "drivers", "source": "World Bank WDI"},
}

# Driver model inputs. Skewed counts enter as logs; labels say so.
DRIVERS = {
    "log_gdp_pc": ("gdp_pc_ppp", np.log, "Income (log GDP per capita)"),
    "log_branches": ("bank_branches_per_100k", np.log1p, "Bank branches (log, per 100k adults)"),
    "phone_ownership": ("phone_ownership", None, "Mobile phone ownership"),
    "secondary_plus": ("secondary_plus", None, "Secondary education or higher"),
}


def yes(s: pd.Series) -> pd.Series:
    return pd.to_numeric(s, errors="coerce").map({1: 1.0, 2: 0.0})


def wmean(values: pd.Series, weights: pd.Series) -> float | None:
    m = values.notna() & weights.notna()
    if m.sum() < 30:  # too few answers to report a rate
        return None
    return float(np.average(values[m], weights=weights[m]) * 100)


def findex_country_rates(raw: pd.DataFrame) -> pd.DataFrame:
    w = pd.to_numeric(raw["wgt"], errors="coerce")
    female = pd.to_numeric(raw["female"], errors="coerce") == 1
    urban = pd.to_numeric(raw["urbanicity"], errors="coerce")
    farmer = yes(raw["fin42"])
    formal_borrow = (yes(raw["fin22a"]) == 1) | (yes(raw["fin22a_1"]) == 1)
    d = pd.DataFrame({
        "economy": raw["economy"], "economycode": raw["economycode"], "regionwb": raw["regionwb"], "w": w,
        "account": pd.to_numeric(raw["account"], errors="coerce"),
        "account_fin": pd.to_numeric(raw["account_fin"], errors="coerce"),
        "account_mob": pd.to_numeric(raw["account_mob"], errors="coerce"),
        "borrowed_formal": formal_borrow.astype(float).where(raw["fin22a"].notna()),
        "saved_formal": yes(raw["fin17a"]),
        "phone_ownership": yes(raw["con1"]),
        "secondary_plus": (pd.to_numeric(raw["educ"], errors="coerce") >= 2).astype(float).where(raw["educ"].notna()),
        "farmer": farmer,
        "farmer_paid_digitally": ((yes(raw["fin43a"]) == 1) | (yes(raw["fin43b"]) == 1)).astype(float).where(farmer == 1),
        "farmer_digital_info": yes(raw["fin44"]).where(farmer == 1),
        "climate_shock": yes(raw["fin24c"]),
        "food_on_credit": yes(raw["fin22f"]),
        "female": female, "urban": urban,
    })

    rows = []
    for (code, economy, region), g in d.groupby(["economycode", "economy", "regionwb"]):
        gw = g["w"]
        farmers = g["farmer"] == 1
        men, women = ~g["female"], g["female"]
        towns, rural = g["urban"] == 2, g["urban"] == 1
        row = {"code": code, "name": economy, "region": region, "n": int(len(g))}
        for col in ["account", "account_fin", "account_mob", "borrowed_formal", "saved_formal", "phone_ownership",
                    "secondary_plus", "climate_shock", "food_on_credit"]:
            row[col] = wmean(g[col], gw)
        row["farmer_share"] = wmean(g["farmer"], gw)
        row["farmer_account_fin"] = wmean(g.loc[farmers, "account_fin"], gw[farmers])
        row["farmer_paid_digitally"] = wmean(g["farmer_paid_digitally"], gw)
        row["farmer_digital_info"] = wmean(g["farmer_digital_info"], gw)
        m, f = wmean(g.loc[men, "account_fin"], gw[men]), wmean(g.loc[women, "account_fin"], gw[women])
        row["gender_gap_pp"] = m - f if m is not None and f is not None else None
        u, r = wmean(g.loc[towns, "account_fin"], gw[towns]), wmean(g.loc[rural, "account_fin"], gw[rural])
        row["rural_gap_pp"] = u - r if u is not None and r is not None else None
        rows.append(row)
    return pd.DataFrame(rows)


def _get(url: str) -> requests.Response:
    last = None
    for _ in range(3):
        try:
            res = requests.get(url, timeout=120, headers={"User-Agent": "Mozilla/5.0 (AgriPulse research script)"})
            res.raise_for_status()
            return res
        except requests.RequestException as err:
            last = err
    raise last


def fetch_fas() -> pd.DataFrame:
    """Latest value (2018+) per country for each FAS series; cached to data/cache."""
    cache = CACHE / "imf_fas.csv"
    if cache.exists():
        return pd.read_csv(cache)
    frames = []
    for metric, (indicator, sector, unit) in FAS_SERIES.items():
        root = ET.fromstring(_get(IMF_URL.format(indicator=indicator)).content)
        latest = {}
        for s in root.iter():
            if not s.tag.endswith("Series"):
                continue
            a = s.attrib
            if a.get("SECTOR") != sector or a.get("TYPE_OF_TRANSFORMATION") != unit or a.get("SEX") != "_T":
                continue
            obs = [(int(o.attrib["TIME_PERIOD"]), float(o.attrib["OBS_VALUE"]))
                   for o in s if o.attrib.get("OBS_VALUE") not in (None, "", "NaN")]
            if obs:
                latest[a["COUNTRY"]] = max(obs)  # (year, value) of the most recent observation
        frames.append(pd.DataFrame(
            [{"code": c, "metric": metric, "year": y, "value": v} for c, (y, v) in latest.items()]))
        print(f"[imf] {metric}: {len(latest)} countries")
    df = pd.concat(frames, ignore_index=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    df.to_csv(cache, index=False)
    return df


def fetch_gdp() -> pd.DataFrame:
    cache = CACHE / "wb_gdp_pc_ppp.csv"
    if cache.exists():
        return pd.read_csv(cache)
    payload = _get(WB_GDP_URL).json()
    rows = [{"code": r["countryiso3code"], "year": int(r["date"]), "gdp_pc_ppp": r["value"]}
            for r in payload[1] if r["value"] is not None and r["countryiso3code"]]
    df = pd.DataFrame(rows).sort_values("year").groupby("code").tail(1)
    CACHE.mkdir(parents=True, exist_ok=True)
    df.to_csv(cache, index=False)
    print(f"[wb] GDP per capita: {len(df)} countries")
    return df


def fit_drivers(df: pd.DataFrame, target: str) -> dict:
    X = pd.DataFrame({k: (fn(df[src]) if fn else df[src]) for k, (src, fn, _) in DRIVERS.items()})
    data = pd.concat([X, df[target].rename("y")], axis=1).replace([np.inf, -np.inf], np.nan).dropna()
    Xs = (data[list(DRIVERS)] - data[list(DRIVERS)].mean()) / data[list(DRIVERS)].std()
    y = data["y"]

    model = LinearRegression().fit(Xs, y)
    pred = cross_val_predict(LinearRegression(), Xs, y, cv=KFold(5, shuffle=True, random_state=SEED))
    cv_r2 = 1 - ((y - pred) ** 2).sum() / ((y - y.mean()) ** 2).sum()

    rng = np.random.default_rng(SEED)
    boots = []
    for _ in range(500):
        idx = rng.integers(0, len(y), len(y))
        boots.append(LinearRegression().fit(Xs.iloc[idx], y.iloc[idx]).coef_)
    lo, hi = np.percentile(boots, [5, 95], axis=0)

    effects = [{
        "driver": k, "label": DRIVERS[k][2],
        "effect_pp": round(float(c), 1), "ci90": [round(float(a), 1), round(float(b), 1)],
    } for k, c, a, b in zip(DRIVERS, model.coef_, lo, hi)]
    return {
        "target": target, "target_label": METRICS[target]["label"],
        "n_countries": int(len(y)), "cv_r2": round(float(cv_r2), 2),
        "effects": sorted(effects, key=lambda e: -abs(e["effect_pp"])),
        "note": "Effect of a one-standard-deviation increase in each factor, holding the others fixed "
                "(standardised linear regression across countries; 90% bootstrap interval). "
                "Associations, not proven causes.",
    }


def clean(v):
    if v is None or (isinstance(v, float) and (math.isnan(v) or math.isinf(v))):
        return None
    return round(float(v), 2) if isinstance(v, (float, np.floating)) else v


def main() -> None:
    raw = load_raw()
    df = findex_country_rates(raw)
    fas = fetch_fas().pivot_table(index="code", columns="metric", values="value").reset_index()
    df = df.merge(fas, on="code", how="left").merge(fetch_gdp()[["code", "gdp_pc_ppp"]], on="code", how="left")
    df["ssa"] = df["region"].str.contains("Sub-Saharan", na=False)

    # Population-weighted averages would need adult population; Findex reports
    # simple country averages for regional aggregates, so do the same.
    def avg(sub):
        return {m: clean(sub[m].mean()) for m in METRICS if m in sub}

    out = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sources": {
            "Findex 2025": "World Bank Global Findex Database 2025 microdata (weighted country rates)",
            "IMF FAS": "IMF Financial Access Survey, most recent year 2018 or later",
            "World Bank WDI": "GDP per capita, PPP (constant 2021 international $), most recent year 2019–2024",
        },
        "metrics": METRICS,
        "aggregates": {"world": avg(df), "ssa": avg(df[df["ssa"]])},
        "drivers": {t: fit_drivers(df, t) for t in ["account_fin", "account_mob"]},
        "countries": [{k: clean(v) for k, v in r.items()} for r in df.to_dict("records")],
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "country_indicators.json").write_text(json.dumps(out, indent=1))
    gha = df[df["code"] == "GHA"].iloc[0]
    print(f"Wrote {len(df)} economies ({int(df['ssa'].sum())} in Sub-Saharan Africa)")
    print(f"Ghana formal {gha.account_fin:.1f}% | mobile {gha.account_mob:.1f}% | branches {gha.get('bank_branches_per_100k')}")
    for t, d in out["drivers"].items():
        print(f"[drivers:{t}] n={d['n_countries']} CV R²={d['cv_r2']}",
              [(e['label'], e['effect_pp'], e['ci90']) for e in d["effects"]])


if __name__ == "__main__":
    main()
