"""Photo review by stable source ID. Heights are relative to the local pavement."""

import json

import numpy as np

from .ledger import DATA, schedules


def read_survey():
    facts = json.loads(DATA.read_text())
    rows = {}
    for key, row, source in schedules():
        if key in rows:
            raise ValueError(f"Repeated building {key} in {source}")
        if "register" in row:
            ref = facts[row["register"]]
            # The cadastral record may combine several roof shapes. Keep a
            # lower wing separate when the aerial shows a step in the roof.
            for attr in ["levels", "height"]:
                if ref[attr] > 0 and attr not in row:
                    row[attr] = ref[attr]
                    if attr == "height":
                        row["measured"] = not row.get("shared")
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
        b["method"] = (
            "register"
            if row.get("measured")
            else "photo"
            if row.get("photo")
            else "estimated"
        )
    if "style" in row:
        b["finish"] = {
            "style": row["style"],
            "axis": round(np.deg2rad(row["degrees"]), 6),
            "roof": row["roof"],
        }
