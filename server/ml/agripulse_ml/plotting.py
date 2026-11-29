"""Quick district choropleths in matplotlib, drawn from the same 272 polygons the web map uses."""
from __future__ import annotations

import json

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.collections import PolyCollection

from .paths import DISTRICT_GEOJSON


def districts() -> pd.DataFrame:
    """The web map's districts, in file order: name, region, polygon rings."""
    gj = json.loads(DISTRICT_GEOJSON.read_text(encoding="utf-8"))
    return pd.DataFrame([{
        "name": f["properties"]["District"],
        "region": f["properties"]["Region"],
        "rings": f["geometry"]["coordinates"],
    } for f in gj["features"]])


def choropleth(values: pd.DataFrame, column: str, title: str, ax=None, cmap="Blues"):
    """values: a frame with name, region and `column`. Districts without a value are drawn grey."""
    geo = districts().merge(values[["name", "region", column]], on=["name", "region"], how="left")
    ax = ax or plt.subplots(figsize=(5, 6.5))[1]
    polys, vals = [], []
    for _, row in geo.iterrows():
        for ring in row["rings"][:1]:  # outer ring
            polys.append(np.asarray(ring)[:, :2])
            vals.append(row[column])
    vals = np.asarray(vals, dtype=float)
    pc = PolyCollection(polys, array=np.ma.masked_invalid(vals), cmap=cmap, edgecolors="white", linewidths=0.2)
    pc.cmap.set_bad("#d4d4d4")
    ax.add_collection(pc)
    ax.autoscale_view()
    ax.set_aspect("equal")
    ax.set_axis_off()
    ax.set_title(title)
    plt.colorbar(pc, ax=ax, shrink=0.6)
    return ax
