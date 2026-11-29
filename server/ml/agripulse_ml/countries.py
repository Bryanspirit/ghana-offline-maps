"""
Country-level indicators shared by notebook 00 (problem discovery) and 05 (Compare Countries).

  - Findex 2025 microdata -> survey-weighted rates per economy
  - IMF Financial Access Survey (SDMX API) -> bank branches, ATMs, mobile-money agents
  - World Bank WDI API -> GDP per capita, PPP
API pulls are cached in data/cache/.
"""
from __future__ import annotations

import xml.etree.ElementTree as ET

import numpy as np
import pandas as pd
import requests

from .paths import CACHE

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



IMF_URL = "https://api.imf.org/external/sdmx/2.1/data/IMF.STA,FAS/.{indicator}.....A?startPeriod=2018"
FAS_SERIES = {  # metric -> (FAS indicator, sector, unit). PHTADLT_NUM = per 100,000 adults.
    "bank_branches_per_100k": ("FA22", "COMBANK", "PHTADLT_NUM"),
    "atms_per_100k": ("FA18", "_Z", "PHTADLT_NUM"),
    "mobile_money_agents_per_100k": ("FA5", "_Z", "PHTADLT_NUM"),
}
WB_GDP_URL = ("https://api.worldbank.org/v2/country/all/indicator/NY.GDP.PCAP.PP.KD"
              "?format=json&per_page=20000&date=2019:2024")


def _get(url):
    last = None
    for _ in range(3):
        try:
            res = requests.get(url, timeout=120, headers={"User-Agent": "Mozilla/5.0 (AgriPulse research notebook)"})
            res.raise_for_status()
            return res
        except requests.RequestException as err:
            last = err
    raise last


def fetch_fas():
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
                latest[a["COUNTRY"]] = max(obs)
        frames.append(pd.DataFrame([{"code": c, "metric": metric, "year": y, "value": v} for c, (y, v) in latest.items()]))
    df = pd.concat(frames, ignore_index=True)
    df.to_csv(cache, index=False)
    return df


def fetch_gdp():
    cache = CACHE / "wb_gdp_pc_ppp.csv"
    if cache.exists():
        return pd.read_csv(cache)
    payload = _get(WB_GDP_URL).json()
    rows = [{"code": r["countryiso3code"], "year": int(r["date"]), "gdp_pc_ppp": r["value"]}
            for r in payload[1] if r["value"] is not None and r["countryiso3code"]]
    df = pd.DataFrame(rows).sort_values("year").groupby("code").tail(1)
    df.to_csv(cache, index=False)
    return df



def yes(s):
    return pd.to_numeric(s, errors="coerce").map({1: 1.0, 2: 0.0})


def wmean(values, weights):
    m = values.notna() & weights.notna()
    if m.sum() < 30:
        return None
    return float(np.average(values[m], weights=weights[m]) * 100)


def findex_country_rates(raw):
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




def country_table(raw: pd.DataFrame) -> pd.DataFrame:
    """One row per economy: Findex rates + IMF FAS + GDP, with an `ssa` flag."""
    df = findex_country_rates(raw)
    fas = fetch_fas().pivot_table(index="code", columns="metric", values="value").reset_index()
    df = df.merge(fas, on="code", how="left").merge(fetch_gdp()[["code", "gdp_pc_ppp"]], on="code", how="left")
    df["ssa"] = df["region"].str.contains("Sub-Saharan", na=False)
    return df
