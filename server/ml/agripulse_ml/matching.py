"""
Matches the web map's 272 district names to GSS StatsBank Geographic_Area labels.

A wrong match silently puts one district's census figures on another district's
polygon, so this returns None instead of guessing when nothing matches with
confidence, and reports ambiguous matches.
"""
from __future__ import annotations

import re
import warnings

STOPWORDS = {"municipal", "metropolitan", "assembly", "area", "district"}


def normalize_words(raw: str) -> list[str]:
    s = raw.lower()
    s = re.sub(r"\([^)]*\)", " ", s)      # drop parenthetical abbreviations e.g. "(STMA)"
    s = re.sub(r"[/\-]", " ", s)          # hyphens/slashes -> space
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return [w for w in s.split() if w and w not in STOPWORDS]


def normalize(raw: str) -> str:
    return " ".join(normalize_words(raw)).strip()


def _words_contain(longer: list[str], shorter: list[str]) -> bool:
    # Whole-word containment. Plain substring matching would match
    # "Wa Municipal" to "Atwima Nwabiagya" because "wa" occurs inside "atwima".
    return len(shorter) > 0 and all(w in longer for w in shorter)


def match_district_name(district_name: str, gss_labels: list[str]) -> str | None:
    target = normalize(district_name)
    target_words = normalize_words(district_name)

    for label in gss_labels:
        if normalize(label) == target:
            return label

    candidates = [
        label for label in gss_labels
        if _words_contain(normalize_words(label), target_words)
        or _words_contain(target_words, normalize_words(label))
    ]
    if not candidates:
        return None
    if len(candidates) > 1:
        warnings.warn(
            f'ambiguous match for "{district_name}": {", ".join(candidates)}. Using "{candidates[0]}".',
            stacklevel=2,
        )
    return candidates[0]
