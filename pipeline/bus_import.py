"""Extract the city's public bus stops and adjacent stop pairs. No timetable feed."""

import argparse
import csv
import json
import re
from collections import defaultdict
from pathlib import Path

from .ingest import E0, FWD, N0, SNAP, sha


def table(filename, encoding="utf-8-sig"):
    with filename.open(encoding=encoding, newline="") as src:
        rows = csv.reader(src)
        next(rows)
        yield from rows


def extract(src: Path):
    files = {
        "15156436": "15156436.csv",
        "15160339": "15160339.csv",
        "15160349": "15160349.csv",
        "15067528": "stops.csv",
    }
    stops = {}
    for code, name, flag, lon, lat in table(src / files["15156436"], "cp949"):
        if flag != "0" or "(가상)" in name:
            continue
        east, north = FWD.transform(float(lon), float(lat))
        x, z = east - E0, N0 - north
        if max(abs(x), abs(z)) > 1000:
            continue
        stops[code] = {"name": name, "xz": [round(x, 3), round(z, 3)]}
    # The national copy rounds longitudes. Verify IDs and approximate
    # coordinates against it, but retain the higher precision BIS coordinates.
    checked = set()
    for _, _, lat, lon, _, code, _, town, _ in table(src / files["15067528"], "cp949"):
        if code not in stops or "양산시" not in town:
            continue
        east, north = FWD.transform(float(lon), float(lat))
        x, z = stops[code]["xz"]
        if abs(east - E0 - x) < 10.5 and abs(N0 - north - z) < 1.3:
            checked.add(code)
    if checked != stops.keys():
        raise ValueError(f"TAGO discrepancy: {stops.keys() - checked}")
    # The source sometimes stores a month or date as a route number.
    # Advertise only plain line names seen in both public exports.
    serves = defaultdict(set)
    for start, end, _, line, _, code, _ in table(src / files["15160339"]):
        if (
            start <= "2026-06-16" <= end
            and code in stops
            and re.fullmatch(r"(순환)?\d+(?:-\d+)?[AB]?", line)
        ):
            serves[code].add(line)
    confirmed = defaultdict(set)
    pairs = defaultdict(set)
    for _, line, _, u, _, v, _, _, _ in table(src / files["15160349"]):
        if u not in serves or line not in serves[u]:
            continue
        confirmed[u].add(line)
        if v in serves and line in serves[v]:
            pairs[u, v].add(line)
    for code, row in stops.items():
        row["lines"] = sorted(
            confirmed[code], key=lambda v: (int(re.search(r"\d+", v)[0]), v)
        )
    if not all(r["lines"] for r in stops.values()):
        raise ValueError(f"unserved: {[i for i, r in stops.items() if not r['lines']]}")
    out = {
        "sha256": {n: sha(src / path) for n, path in files.items()},
        "stops": stops,
        "links": [
            [int(a), int(b), sorted(lines)] for (a, b), lines in sorted(pairs.items())
        ],
    }
    (SNAP / "bus.json").write_text(
        json.dumps(out, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    )
    print(f"{len(stops)} platforms, {len(pairs)} adjacent stop pairs")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    extract(parser.parse_args().directory)
