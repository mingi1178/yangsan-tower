"""Photo review by stable source ID. Heights are relative to the local pavement."""

import json
from pathlib import Path

import numpy as np


def read_survey():
    rows = {}
    for source in sorted(Path("data/overrides").glob("[0-9][0-9]-*.json")):
        for key, row in json.loads(source.read_text()).items():
            if key in rows:
                raise ValueError(f"Repeated building {key} in {source}")
            rows[key] = dict(row, group=int(source.name[:2]))
    return rows


def apply_survey(building, row, samples):
    if not row:
        return
    b = building
    b["group"] = row["group"]
    for field in ("name", "levels", "use"):
        if field in row:
            b[field] = row[field]
    if "height" in row:
        pavement = float(np.median(samples))
        # Keep the eave clear of the high side of a sloping site.
        top = max(pavement + row["height"], float(max(samples)) + 2.45)
        b["h"] = round(top, 2)
        b["base"] = round(float(min(samples)) - 0.85, 2)
        b["method"] = "photo" if row.get("photo") else "estimated"
    if "style" in row:
        b["finish"] = {
            "style": row["style"],
            "axis": round(np.deg2rad(row["degrees"]), 6),
            "roof": row["roof"],
        }
