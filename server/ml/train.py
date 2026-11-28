"""
Trains the finance-access models on Global Findex 2025 microdata.

Training set: every Sub-Saharan African respondent (~30k people, ~30 countries).
Each model shares its slopes (e.g. "owning a phone raises the odds of having an
account by X") across countries but gets a country intercept. With L2
regularisation that intercept is shrunk towards the regional mean, the same
partial pooling a multilevel model gives (the "M" in MRP), so Ghana's estimate
borrows strength from its neighbours without being drowned out by them.

Two model families are compared per target with 5-fold cross-validation:
  - regularised logistic regression (interpretable)
  - histogram gradient boosting (captures interactions)
The one with the better out-of-fold AUC *on Ghanaian respondents* is kept.

Usage:  .venv/Scripts/python train.py
Input:  data/raw/<Findex 2025 world microdata>.csv | .dta
Output: output/models/<target>.pkl, output/model_card.json
"""
from __future__ import annotations

import json
import os
import pickle
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from features import BASE_FEATURES, TARGETS, one_hot_design, prepare_findex

ROOT = Path(__file__).parent
RAW = ROOT / "data" / "raw"
OUT = Path(os.environ.get("ML_OUTPUT_DIR", ROOT / "output"))
FOCUS_COUNTRY = "GHA"
SEED = 42
# Browser scoring model for the Credit Check page — coefficients only, no
# respondent data, so it ships with the frontend and runs offline.
SCORING_PATH = Path(os.environ.get("SCORING_MODEL_PATH", ROOT.parent.parent / "src" / "data" / "creditModel.json"))

FEATURE_LABELS = {
    "female": "Is a woman",
    "urban": "Lives in an urban area",
    "has_phone": "Owns a mobile phone",
    "farmer": "Sells agricultural produce",
    "age_25-34": "Aged 25-34 (vs 15-24)",
    "age_35-44": "Aged 35-44 (vs 15-24)",
    "age_45-54": "Aged 45-54 (vs 15-24)",
    "age_55-64": "Aged 55-64 (vs 15-24)",
    "age_65+": "Aged 65+ (vs 15-24)",
    "educ_2": "Secondary education (vs primary or less)",
    "educ_3": "Tertiary education (vs primary or less)",
}


def load_raw() -> pd.DataFrame:
    override = os.environ.get("FINDEX_PATH")  # lets tests point at a synthetic file
    files = [Path(override)] if override else sorted([*RAW.glob("*.csv"), *RAW.glob("*.dta")])
    if not files:
        raise SystemExit(
            f"No Findex microdata found in {RAW}.\n"
            "Download the Global Findex 2025 world file from "
            "https://microdata.worldbank.org/index.php/catalog/7860/get-microdata "
            "and place the .csv or .dta in that folder."
        )
    path = files[0]
    print(f"Loading {path.name}...")
    if path.suffix == ".dta":
        return pd.read_stata(path, convert_categoricals=False)
    return pd.read_csv(path, low_memory=False, encoding_errors="replace")


def design(df: pd.DataFrame) -> pd.DataFrame:
    X = one_hot_design(df)
    X["economycode"] = df["economycode"].values
    return X


def make_models(countries: list[str]) -> dict[str, Pipeline]:
    country_enc = OneHotEncoder(categories=[countries], handle_unknown="ignore", sparse_output=False)
    logit = Pipeline([
        ("prep", ColumnTransformer([("country", country_enc, ["economycode"])], remainder="passthrough")),
        ("clf", LogisticRegression(C=1.0, max_iter=2000)),
    ])
    gbm = Pipeline([
        ("prep", ColumnTransformer(
            [("country", OneHotEncoder(categories=[countries], handle_unknown="ignore", sparse_output=False),
              ["economycode"])],
            remainder="passthrough")),
        ("clf", HistGradientBoostingClassifier(
            max_iter=300, learning_rate=0.05, max_leaf_nodes=15, l2_regularization=1.0,
            random_state=SEED)),
    ])
    return {"logistic_regression": logit, "gradient_boosting": gbm}


def weighted_auc(y, p, w) -> float | None:
    return float(roc_auc_score(y, p, sample_weight=w)) if len(np.unique(y)) == 2 else None


def evaluate(model_factory, X, y, w, is_focus) -> dict:
    """5-fold CV; returns overall and focus-country out-of-fold metrics."""
    oof = np.zeros(len(y))
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    for train_idx, test_idx in folds.split(X, y):
        m = model_factory()
        m.fit(X.iloc[train_idx], y.iloc[train_idx], clf__sample_weight=w.iloc[train_idx].values)
        oof[test_idx] = m.predict_proba(X.iloc[test_idx])[:, 1]
    f = is_focus.values
    return {
        "auc_region": weighted_auc(y, oof, w),
        "brier_region": float(brier_score_loss(y, oof, sample_weight=w)),
        "auc_ghana": weighted_auc(y[f], oof[f], w[f]),
        "brier_ghana": float(brier_score_loss(y[f], oof[f], sample_weight=w[f])) if f.any() else None,
        "ghana_observed_rate": float(np.average(y[f], weights=w[f])) if f.any() else None,
        "ghana_predicted_rate": float(np.average(oof[f], weights=w[f])) if f.any() else None,
    }


def marginal_effects(model, X_focus: pd.DataFrame, w_focus: pd.Series) -> list[dict]:
    """
    Average marginal effect per feature on Ghanaian respondents, in percentage points:
    mean P(y | feature switched on) - P(y | feature switched off), everything else as observed.
    Model-agnostic, so it reads the same for logistic regression and gradient boosting.
    """
    effects = []
    for feat in BASE_FEATURES:
        # A feature that never varies in the data (e.g. "farmer" in a model fitted
        # only on farmers) has no identifiable effect — reporting one would be noise.
        if X_focus[feat].nunique() < 2:
            continue
        on, off = X_focus.copy(), X_focus.copy()
        if feat.startswith("age_"):
            for a in [c for c in BASE_FEATURES if c.startswith("age_")]:
                on[a] = 0.0
                off[a] = 0.0
        if feat.startswith("educ_"):
            on["educ_2"] = on["educ_3"] = off["educ_2"] = off["educ_3"] = 0.0
        on[feat] = 1.0
        off[feat] = 0.0
        delta = model.predict_proba(on)[:, 1] - model.predict_proba(off)[:, 1]
        effects.append({
            "feature": feat,
            "label": FEATURE_LABELS[feat],
            "effect_pp": round(float(np.average(delta, weights=w_focus)) * 100, 1),
        })
    return sorted(effects, key=lambda e: -abs(e["effect_pp"]))


def export_logistic(model: Pipeline, focus: str, X_focus: pd.DataFrame, w_focus: pd.Series) -> dict:
    """
    Folds the focus country's intercept into the base intercept so the browser
    only needs: p = sigmoid(intercept + sum(coef_i * x_i)). Also exports the
    focus country's weighted feature means, so explanations can be phrased
    relative to the average Ghanaian adult.
    """
    clf = model.named_steps["clf"]
    names = list(model.named_steps["prep"].get_feature_names_out())
    coefs = dict(zip(names, clf.coef_[0]))
    intercept = float(clf.intercept_[0]) + float(coefs.get(f"country__economycode_{focus}", 0.0))
    return {
        "intercept": round(intercept, 6),
        "coef": {f: round(float(coefs[f"remainder__{f}"]), 6) for f in BASE_FEATURES},
        "focus_means": {f: round(float(np.average(X_focus[f], weights=w_focus)), 4) for f in BASE_FEATURES},
    }


def main() -> None:
    raw = load_raw()
    df = prepare_findex(raw)
    ssa = df[df["regionwb"].str.contains("Sub-Saharan", case=False, na=False)].copy()
    if ssa.empty:
        raise SystemExit(f"No Sub-Saharan Africa rows found. regionwb values: {df['regionwb'].unique()[:10]}")
    ssa = ssa.dropna(subset=["wgt", "female", "age_bin", "educ", "urban", "has_phone", "farmer"])
    countries = sorted(ssa["economycode"].unique())
    print(f"Training pool: {len(ssa):,} respondents across {len(countries)} Sub-Saharan African economies "
          f"({(ssa['economycode'] == FOCUS_COUNTRY).sum():,} in Ghana)")

    (OUT / "models").mkdir(parents=True, exist_ok=True)
    card = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "training_data": "World Bank Global Findex Database 2025 microdata (Sub-Saharan Africa)",
        "countries": countries,
        "focus_country": FOCUS_COUNTRY,
        "features": [{"feature": f, "label": FEATURE_LABELS[f]} for f in BASE_FEATURES],
        "targets": {},
    }

    scoring_models = {}
    for target, spec in TARGETS.items():
        sub = ssa.dropna(subset=[target])
        X, y, w = design(sub), sub[target].astype(int), sub["wgt"]
        is_focus = sub["economycode"] == FOCUS_COUNTRY
        if is_focus.sum() < 100 or y.nunique() < 2:
            print(f"[{target}] skipped — too few usable Ghana rows ({is_focus.sum()})")
            continue

        results = {}
        for name in make_models(countries):
            results[name] = evaluate(lambda n=name: make_models(countries)[n], X, y, w, is_focus)
            r = results[name]
            print(f"[{target}] {name:20s} AUC region={r['auc_region']:.3f} Ghana={r['auc_ghana']:.3f}")

        # Prefer the interpretable model unless boosting is clearly better on Ghana.
        best = "logistic_regression"
        if results["gradient_boosting"]["auc_ghana"] - results["logistic_regression"]["auc_ghana"] > 0.01:
            best = "gradient_boosting"

        final = make_models(countries)[best]
        final.fit(X, y, clf__sample_weight=w.values)
        with open(OUT / "models" / f"{target}.pkl", "wb") as fh:
            pickle.dump({"model": final, "countries": countries}, fh)

        X_focus = X[is_focus.values]
        if best == "logistic_regression":
            scoring_models[target] = export_logistic(final, FOCUS_COUNTRY, X_focus, w[is_focus.values])
        else:
            print(f"[{target}] gradient boosting chosen — not exportable to the browser scorer, skipped")
        card["targets"][target] = {
            "label": spec["label"],
            "population": spec["population"],
            "n_train": int(len(sub)),
            "n_ghana": int(is_focus.sum()),
            "chosen_model": best,
            "cv_metrics": results,
            "drivers_ghana": marginal_effects(final, X_focus, w[is_focus.values]),
        }
        print(f"[{target}] kept {best}")

    (OUT / "model_card.json").write_text(json.dumps(card, indent=2))

    scoring = {
        "generated_at": card["generated_at"],
        "source": card["training_data"],
        "focus_country": FOCUS_COUNTRY,
        "features": BASE_FEATURES,
        "feature_labels": FEATURE_LABELS,
        "targets": {t: {"label": card["targets"][t]["label"], "population": card["targets"][t]["population"],
                        "auc_ghana": round(card["targets"][t]["cv_metrics"][card["targets"][t]["chosen_model"]]["auc_ghana"], 3),
                        **v} for t, v in scoring_models.items()},
    }
    SCORING_PATH.parent.mkdir(parents=True, exist_ok=True)
    SCORING_PATH.write_text(json.dumps(scoring, indent=2))
    print(f"Wrote {SCORING_PATH}")
    print(f"Wrote {OUT / 'model_card.json'}")


if __name__ == "__main__":
    main()
