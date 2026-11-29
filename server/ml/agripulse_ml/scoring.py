"""
Ranking and banding helpers shared by every district score.

rank_by_percentile and band_for_percentile reproduce exactly the rules the web
app's legends describe, so a "top quarter" band means the same thing on every
map layer.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

BANDS = ["low", "moderate", "elevated", "high"]


def compute_cagr(pop_start: float, pop_end: float, years: float) -> float | None:
    """Compound annual growth rate between two counts `years` apart, in percent."""
    if pop_start is None or pop_end is None or pop_start <= 0 or years <= 0:
        return None
    return ((pop_end / pop_start) ** (1 / years) - 1) * 100


def rank_by_percentile(values: pd.Series) -> pd.Series:
    """
    Position-based percentile, 0 for the lowest value and 100 for the highest:
    percentile = position / (n - 1) * 100 after a stable ascending sort.
    Tied values keep their input order, so each gets its own position. A
    single item gets 50.
    """
    n = len(values)
    if n <= 1:
        return pd.Series(50.0, index=values.index)
    order = np.argsort(values.to_numpy(dtype=float), kind="stable")
    pct = np.empty(n)
    pct[order] = np.arange(n) / (n - 1) * 100
    return pd.Series(pct, index=values.index)


def pct_rank(values: pd.Series) -> pd.Series:
    """Percentile rank (1/n..1, ties averaged) scaled to 0-100. Used inside composite scores."""
    return values.rank(pct=True, method="average") * 100


def band_for_percentile(pct: float) -> str:
    if pct >= 75:
        return "high"
    if pct >= 50:
        return "elevated"
    if pct >= 25:
        return "moderate"
    return "low"
