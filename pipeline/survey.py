"""Photo review by stable source ID. Heights are relative to the local pavement."""

import json

import numpy as np
import shapely as sh
from shapely.affinity import rotate, translate

from .ledger import DATA, SCHEDULES, schedules

# One metre-based footprint per apartment type, including the stair cores.
# The facade roles use the same edge order when rendered in Three.js.
HOMES = json.loads((SCHEDULES / "home-plans.json").read_text())
for name in (
    "modern",
    "wolri",
    "seoksan",
    "sinju",
    "beomeo",
    "human",
    "yangju",
    "cheong",
    "jungbu",
    "outer",
):
    HOMES.update(json.loads((SCHEDULES / f"{name}-plans.json").read_text()))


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


def surveyed_shape(row, original=None):
    """Local measured plan or centred box in east/south metres."""
    if not row or "pad" not in row:
        return original
    x, z, *size = row["pad"]
    if size:
        w, d = size
        outline = sh.box(-w / 2, -d / 2, w / 2, d / 2)
    elif "home" in row:
        outline = sh.Polygon([p[:2] for p in HOMES[row["home"]]["outline"]])
    else:
        outline = sh.Polygon(row["plan"])
    if not outline.is_valid or outline.area < 1:
        raise ValueError(f"Invalid reviewed outline {row}")
    return translate(rotate(outline, row["degrees"], origin=(0, 0)), xoff=x, yoff=z)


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
    if "home" in row:
        b["home"] = {
            "key": row["home"],
            "origin": row["pad"],
            "axis": round(np.deg2rad(row["degrees"]), 6),
        }
    if "style" in row:
        b["finish"] = {
            "style": row["style"],
            "axis": round(np.deg2rad(row["degrees"]), 6),
            "roof": row["roof"],
            **{k: row[k] for k in ("front", "accent", "rise", "pilotis") if k in row},
        }
