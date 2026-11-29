"""Unit tests for the helpers the notebooks share.  Run:  .venv/Scripts/python -m unittest discover tests"""
import sys
import unittest
import warnings
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from agripulse_ml.matching import match_district_name  # noqa: E402
from agripulse_ml.scoring import band_for_percentile, compute_cagr, rank_by_percentile  # noqa: E402


class MatchDistrictName(unittest.TestCase):
    def test_exact_after_normalization(self):
        self.assertEqual(match_district_name("Ada East", ["Ghana", "Ada East", "Ada West"]), "Ada East")

    def test_strips_municipal_and_friends(self):
        self.assertEqual(match_district_name("Jomoro", ["Jomoro Municipal", "Ellembelle"]), "Jomoro Municipal")

    def test_whitespace_in_gss_labels(self):
        label = "       Ahanta West Municipal"
        self.assertEqual(match_district_name("Ahanta West", [label]), label)

    def test_no_substring_false_positive(self):
        # "wa" is inside "atwima", but Wa Municipal is an unrelated district.
        self.assertEqual(
            match_district_name("Atwima Nwabiagya South Municipal", ["Atwima Nwabiagya Municipal", "Wa Municipal"]),
            "Atwima Nwabiagya Municipal")

    def test_none_rather_than_guess(self):
        self.assertIsNone(match_district_name("Nonexistent District", ["Ada East", "Ada West"]))

    def test_hyphens_and_slashes(self):
        self.assertEqual(match_district_name("Prestea Huni Valley", ["Prestea/Huni Valley Municipal"]),
                         "Prestea/Huni Valley Municipal")

    def test_ambiguous_match_warns(self):
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always")
            match_district_name("Ada", ["Ada East", "Ada West"])
        self.assertTrue(any("ambiguous" in str(w.message) for w in caught))


class Scoring(unittest.TestCase):
    def test_cagr_doubling_over_ten_years(self):
        self.assertAlmostEqual(compute_cagr(100, 200, 10), 7.177, places=2)

    def test_cagr_negative_for_decline(self):
        self.assertLess(compute_cagr(200, 100, 10), 0)

    def test_cagr_none_for_bad_inputs(self):
        self.assertIsNone(compute_cagr(0, 100, 10))
        self.assertIsNone(compute_cagr(100, 100, 0))

    def test_rank_lowest_zero_highest_hundred(self):
        r = rank_by_percentile(pd.Series([5, 1, 9]))
        self.assertEqual(list(r), [50.0, 0.0, 100.0])

    def test_rank_ties_keep_input_order(self):
        self.assertEqual(list(rank_by_percentile(pd.Series([3, 3, 1]))), [50.0, 100.0, 0.0])

    def test_rank_single_item(self):
        self.assertEqual(list(rank_by_percentile(pd.Series([42]))), [50.0])

    def test_band_boundaries(self):
        cases = {0: "low", 24.9: "low", 25: "moderate", 49.9: "moderate", 50: "elevated",
                 74.9: "elevated", 75: "high", 100: "high"}
        for pct, band in cases.items():
            self.assertEqual(band_for_percentile(pct), band, pct)


if __name__ == "__main__":
    unittest.main()
