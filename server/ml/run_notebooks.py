"""
Runs the ML notebooks in dependency order and saves their outputs in place.

    .venv/Scripts/python run_notebooks.py            # all five
    .venv/Scripts/python run_notebooks.py 03 04      # just these (by number prefix)

Order matters: 01 trains the models that 03 applies; 02 builds the census
profile and population growth that 03 and 04 use; 03 writes the district
estimates that 04 ranks. 05 is independent.
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

import nbformat
from nbclient import NotebookClient

NOTEBOOKS = Path(__file__).parent / "notebooks"
ORDER = [
    "01_credit_check.ipynb",
    "02_explore_map.ipynb",
    "03_district_insights.ipynb",
    "04_lending_planner.ipynb",
    "05_compare_countries.ipynb",
    # The problem-discovery story reads every other notebook's output, so it runs last.
    "00_problem_discovery.ipynb",
]


def run(name: str) -> None:
    path = NOTEBOOKS / name
    nb = nbformat.read(path, as_version=4)
    start = time.time()
    print(f"[run] {name} ...", flush=True)
    NotebookClient(nb, timeout=1800, kernel_name="python3",
                   resources={"metadata": {"path": str(NOTEBOOKS)}}).execute()
    nbformat.write(nb, path)
    print(f"[run] {name} done in {time.time() - start:.0f}s", flush=True)


if __name__ == "__main__":
    picked = [n for n in ORDER if not sys.argv[1:] or any(n.startswith(p) for p in sys.argv[1:])]
    for name in picked:
        run(name)
