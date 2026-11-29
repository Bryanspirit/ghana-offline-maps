"""
Data lineage: which notebook produced each artifact the web app reads.

Every notebook ends by calling record(). That writes or refreshes the
artifact's entry in output/lineage.json, with its producing notebook, inputs,
the web-app tabs that show it, a SHA-256 of the file and a timestamp. Follow
any number on screen back through that file to the notebook cell that made it.
"""
from __future__ import annotations

import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from .paths import LINEAGE, REPO_ROOT


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def git_commit() -> str | None:
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=REPO_ROOT,
                              capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def stamp(notebook: str) -> dict:
    """Small provenance block embedded inside JSON artifacts."""
    return {"notebook": f"server/ml/notebooks/{notebook}", "generated_at": now(), "git_commit": git_commit()}


def committed_version(path: Path) -> str | None:
    """The file as of the last git commit, for "did this run change what's deployed?" checks."""
    rel = Path(path).resolve().relative_to(REPO_ROOT).as_posix()
    try:
        return subprocess.run(["git", "show", f"HEAD:{rel}"], cwd=REPO_ROOT, capture_output=True,
                              check=True).stdout.decode("utf-8")
    except (OSError, subprocess.CalledProcessError):
        return None


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def record(notebook: str, artifacts: dict[str, dict]) -> dict:
    """
    artifacts: {path: {"description", "inputs": [...], "used_by": [tabs], "served_as": API path or import}}
    """
    LINEAGE.parent.mkdir(parents=True, exist_ok=True)
    lineage = json.loads(LINEAGE.read_text(encoding="utf-8")) if LINEAGE.exists() else {"artifacts": {}}
    nb = f"server/ml/notebooks/{notebook}"
    for path, meta in artifacts.items():
        p = Path(path)
        rel = p.resolve().relative_to(REPO_ROOT).as_posix()
        # An artifact can be built up by more than one notebook (the model
        # card gets its training section from one and its poststratification
        # section from another), so each notebook's contribution is kept.
        entry = lineage["artifacts"].get(rel, {})
        produced_by = {**entry.get("produced_by", {}), nb: meta}
        lineage["artifacts"][rel] = {
            "produced_by": dict(sorted(produced_by.items())),
            "sha256": _sha256(p),
            "generated_at": now(),
            "git_commit": git_commit(),
        }
    lineage["artifacts"] = dict(sorted(lineage["artifacts"].items()))
    LINEAGE.write_text(json.dumps(lineage, indent=2), encoding="utf-8")
    return lineage
