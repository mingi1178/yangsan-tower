"""Static links and vegetation beyond the interactive square, in the tower CRS."""

import gzip
import json
from pathlib import Path

import duckdb
import numpy as np
import shapely as sh
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely.ops import substring

from .geo import load, pieces, xz
from .ingest import RAW, SNAP, fetch, pack, sha
from .streets import WIDTHS, way_dimensions
from .terrain import smooth

STAC = (
    "https://stac.overturemaps.org/2026-11-18.0/transportation/segment/00122/00122.json"
)
SIZE = 3072
M = 2.5
R = SIZE * M / 2
EXTENT = sh.box(-R, -R, R, R).difference(sh.box(-962, -962, 962, 962))
HIDDEN = {"is_tunnel", "is_disused", "is_under_construction", "is_covered"}


def sections(line, flags):
    """Respect ranges, particularly the surface approaches to long tunnels."""
    unusable = [
        f.get("between") or [0, 1]
        for f in flags or []
        if HIDDEN.intersection(f["values"])
    ]
    a = 0
    for left, right in sorted(unusable):
        if left > a:
            yield substring(line, a, left, normalized=True)
        a = max(a, right)
    if a < 1:
        yield line if a <= 0 else substring(line, a, 1, normalized=True)


def collect_roads():
    tile = fetch(RAW / "transportation-item.json", STAC)
    href = json.loads(tile.read_bytes())["assets"]["aws"]["href"]
    if (
        not href.startswith(
            "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/"
        )
        or "'" in href
    ):
        raise ValueError("Unexpected transport source")
    target = RAW / "regional-roads.parquet"
    db = duckdb.connect()
    if not target.exists():
        db.sql("LOAD httpfs")
        db.sql(f"""copy (select id, subtype, class, subclass, road_flags,rail_flags, width_rules,level_rules,sources, geometry
from read_parquet('{href}') where bbox.xmin<129.092 and bbox.xmax>128.954 and bbox.ymin<35.38 and bbox.ymax>35.272 and subtype in ('road','rail') order by id) to '{target}' (format parquet)""")
    rows = db.sql(
        f"""select id,subtype,class,subclass,coalesce(road_flags,rail_flags),sources,geometry from '{target}' order by id"""
    ).fetchall()
    lines = sh.transform(sh.from_wkb([r[-1] for r in rows]), xz, interleaved=False)
    paths = []
    widths = {
        w["id"]: way_dimensions(w["id"], w["tags"])[0]
        for w in load("map.json.gz")["way"]
        if w.get("tags", {}).get("highway") in WIDTHS
    }
    for row, line in zip(rows, lines, strict=True):
        id, kind, cls, sub, flags, sources, _ = row
        if not sources or any(
            s["dataset"] != "OpenStreetMap" or s["license"] != "ODbL-1.0"
            for s in sources
        ):
            continue
        if not EXTENT.intersects(line) or sub in (
            "driveway",
            "parking_aisle",
            "crosswalk",
            "sidewalk",
        ):
            continue
        rail = kind == "rail"
        cls = cls + "_link" if sub == "link" else cls
        width = 4.2 if rail else WIDTHS.get(cls, 10.8 if cls == "trunk" else 0)
        if width < 2.2:
            continue
        # Local way widths at the crossing take precedence over class estimates.
        for s in sources:
            ref = (s["record_id"] or "").split("@")[0]
            if ref.startswith("w") and ref[1:].isdigit() and int(ref[1:]) in widths:
                width = widths[int(ref[1:])]
                break
        for part in sections(line, flags):
            for p in pieces(part.intersection(EXTENT), "LineString"):
                if p.length < 1.5:
                    continue
                pts = np.rint(np.asarray(p.simplify(0.38).coords) * 10).astype(int)
                paths.append(
                    [id, "rail" if rail else cls, round(width, 2), pts.tolist()]
                )
    pack("regional-links.json.gz", paths)
    return {
        "url": href,
        "stac": STAC,
        "querySha256": sha(target),
        "candidates": len(rows),
        "surfaceParts": len(paths),
        "source": "OpenStreetMap",
        "license": "ODbL-1.0",
    }


def links():
    data = load("regional-links.json.gz")
    # Two samples per axis are averaged before transfer. Dark grey carriageways,
    # pale shoulders and a single thin median share an 8-bit texture.
    n = SIZE * 2
    image = Image.new("L", (n, n))
    pen = ImageDraw.Draw(image)
    for _, kind, width, points in sorted(data, key=lambda r: r[2]):
        coords = [
            tuple(p)
            for p in np.rint(np.array(points) * (0.2 / M) + SIZE).astype(int).tolist()
        ]
        pixels = max(1, round(width * 2 / M))
        rail = kind == "rail"
        if pixels >= 6 or rail:
            pen.line(coords, fill=233, width=pixels + 2, joint="curve")
        pen.line(
            coords,
            fill=133 if rail else 161 if pixels >= 5 else 107,
            width=pixels,
            joint="curve",
        )
        if pixels >= 8 or rail:
            pen.line(coords, fill=233 if rail else 203, width=1)
    return image.resize((SIZE, SIZE), Image.Resampling.BOX)


def canopy(rgb, material, roads):
    # Scatter on the first 650 m of the true-colour context, thinning with
    # distance. Omit water, mapped roads and bounding rectangles of buildings.
    sky = np.frombuffer(
        gzip.decompress((SNAP / "skyline.bin.gz").read_bytes()), dtype="<i2"
    ).reshape(-1, 7)
    width = 1440
    busy = Image.new("L", (width, width))
    draw = ImageDraw.Draw(busy)
    for x, z, w, d, _, a, _ in sky.astype(float):
        if max(abs(x), abs(z)) > 7100:
            continue
        c, s = np.cos(a / 1000), np.sin(a / 1000)
        pts = []
        for i, j in [(1, 1), (-1, 1), (-1, -1), (1, -1)]:
            u = i * (w / 20 + 3.5)
            v = j * (d / 20 + 3.5)
            pts.append(
                (
                    (x / 4 + u * c - v * s) / M + width / 2,
                    (z / 4 + u * s + v * c) / M + width / 2,
                )
            )
        draw.polygon(pts, 1)
    side = (SIZE - width) // 2
    road = nd.maximum_filter(np.asarray(roads)[side:-side, side:-side], 3)
    cover = (road == 0) & (np.asarray(busy) == 0)
    rng = np.random.default_rng(472063100)
    z, x = np.mgrid[-1670:1670:6, -1670:1670:6].astype(float)
    x += rng.uniform(-2.65, 2.65, x.shape)
    z += rng.uniform(-2.65, 2.65, z.shape)
    radius = np.maximum(abs(x), abs(z))
    i, j = np.int32(600 + z * 0.1), np.int32(600 + x * 0.1)
    r, g, b = rgb[:, i, j].astype(float)
    lush = smooth(6, 21, g - r) * smooth(4, 22, g - b) * (1 - smooth(74, 138, r))
    occupied = cover[np.int32(width / 2 + z / M), np.int32(width / 2 + x / M)]
    sample = (radius > 1003) & (material[i, j, 3] > 248) & occupied
    sample &= rng.random(x.shape) < (1 - smooth(1040, 1630, radius)) * lush * 0.73
    return np.rint(np.column_stack([x[sample], z[sample]]) * 10).astype("<i2")


def surroundings(dest: Path, rgb, material):
    image = links()
    trees = canopy(rgb, material, image)
    print("Outer vegetation", len(trees))
    for scale, suffix in [(1, ""), (2, "-low")]:
        raster = (
            image
            if scale == 1
            else image.resize((SIZE // scale, SIZE // scale), Image.Resampling.BOX)
        )
        payload = raster.tobytes() + trees[::scale].tobytes()
        (dest / ("valley" + suffix + ".bin.gz")).write_bytes(
            gzip.compress(payload, mtime=0)
        )


if __name__ == "__main__":
    meta = json.loads((SNAP / "sources.json").read_text())
    meta["regional"]["transport"] = collect_roads()
    meta["files"] = {p.name: sha(p) for p in sorted(SNAP.glob("*.gz"))}
    (SNAP / "sources.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(meta["regional"]["transport"])
