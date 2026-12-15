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
from .levees import BEYOND, WATER_Y, water_level
from .streets import WIDTHS, way_dimensions
from .terrain import smooth
from .transit import grove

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


# These spans are now decks over the river in world/valleyBridges.ts.
# The three parallel walks on Hag-dari include separate edges at the two
# widened outlooks. Painting any of them into the water leaves a false ford.
RIVER_DECKS = {
    "063550fc",  # Saedeul
    "eb93bcc1",  # Yeongdae
    "ccfd5727",
    "369c201c",
    "3e305d24",
    "6af612a9",
    "80985050",
    "93cf88b0",
    "ccb4f24d",
    "dbf014dd",
    "e16551ac",
    "ea80c617",
    "fba440f9",
}


def links(*, ground=False):
    data = load("regional-links.json.gz")
    # Two samples per axis are averaged before transfer. Dark grey carriageways,
    # pale shoulders and a single thin median share an 8-bit texture.
    n = SIZE * 2
    image = Image.new("L", (n, n))
    pen = ImageDraw.Draw(image)
    for uid, kind, width, points in sorted(data, key=lambda r: r[2]):
        if ground and uid[:8] in RIVER_DECKS:
            continue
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


def coverage(plans):
    # Same projected walls as the mesh. This mask is used by the tree sampler
    # and a separate texture holding soft contact shade in the near valley.
    image = Image.new("L", (SIZE, SIZE))
    draw = ImageDraw.Draw(image)
    for plan in plans:
        if not plan.intersects(EXTENT):
            continue
        for j, ring in enumerate(sh.get_rings(plan)):
            coords = list(map(tuple, np.asarray(ring.coords) / M + SIZE / 2))
            draw.polygon(coords, 0 if j else 1)
    return np.asarray(image)


def canopy(rgb, material, roads, occupied):
    # Scatter on the first 650 m of the true-colour context, thinning with
    # distance. Omit water, mapped roads and a margin around actual footprints.
    width = 1440
    side = (SIZE - width) // 2
    road = nd.maximum_filter(np.asarray(roads)[side:-side, side:-side], 3)
    busy = nd.maximum_filter(occupied[side:-side, side:-side], 5)
    cover = (road == 0) & (busy == 0)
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
    # Station planting in the surveyed forecourt. Positions along the beds
    # are approximate. Keep the asphalt and the two covered stairs clear.
    az = np.radians(106.71)
    c, s = np.cos(az), np.sin(az)
    p = np.array(
        [
            (u, v)
            for v, row in [
                (-24.1, [-39, -30, -21, -12, 12, 21, 30]),
                (-21.5, [-50, 39, 48, 60, 71]),
                (-8.5, [-91, -81, -53, 54, 63, 72, 97, 107, 119]),
                (-27, [-3, 4, -15, 50, 65, 57]),
                (-31, [-38, -30, -22, 12, 21, 30, 40]),
            ]
            for u in row
        ]
    )
    beds = p @ [[c, s], [-s, c]] + [1035.49, -948.99]
    trees = np.concatenate([np.column_stack([x[sample], z[sample]]), beds])
    return np.rint(trees * 10).astype("<i2")


def river_exclusion(profiles, xz_points):
    x, z = np.asarray(xz_points).T
    inside = np.zeros(len(x), bool)
    for (r, q), profile in zip([(-z, x), (x, z), (z, -x)], profiles, strict=True):
        marks = 1000 + np.arange(len(profile)) * 5
        a, b = np.asarray(profile)[:, :2].T * 0.1
        inside |= (
            (r >= 1000)
            & (r <= marks[-1])
            & (q > np.interp(r, marks, a) - 2.25)
            & (q < np.interp(r, marks, b) + 2.25)
        )
    return inside


def trim_verges(trees, streets, decks=()):
    # Some surveyed carriageways are wider than the source cartography and
    # the stadium cycle route has no corresponding road in the raster mask.
    index = sh.STRtree(sh.points(trees * 0.1))
    remove = np.zeros(len(trees), bool)
    # The decks beyond the seams (edgeways) leave the mapped line by up to the gap of the
    # surveyed end and are as wide as that road, so the street lines do not cover them.
    for deck in decks:
        line = sh.LineString(np.asarray(deck["points"])[:, ::2])
        remove[
            index.query(line, predicate="dwithin", distance=deck["w"] * 0.5 + 1.61)
        ] = True
    for r in streets:
        padding = 2.23 if r["k"] in (1, 2) else 1.61
        remove[
            index.query(
                sh.LineString(r["p"]),
                predicate="dwithin",
                distance=r["w"] * 0.5 + padding,
            )
        ] = True
    # Bridge decks in valleyBridges.ts have sidewalks and railings beyond
    # the width of the original basemap centrelines.
    widths = {"063550fc": 6.33, "eb93bcc1": 19.1, "ccfd5727": 6.25}
    for uid, _, _, q in load("regional-links.json.gz"):
        if uid[:8] in widths:
            line = sh.LineString(np.asarray(q) * 0.1)
            remove[index.query(line, predicate="dwithin", distance=widths[uid[:8]])] = (
                True
            )
    return trees[~remove]


def surroundings(dest: Path, rgb, material, plans, profiles, streets, decks=()):
    image = links()
    footprints = coverage(plans)
    trees = canopy(rgb, material, image, footprints)
    image = links(ground=True)
    beds = np.rint(grove(plans, streets) * 10).astype("<i2")
    occupied = sh.STRtree(sh.points(trees))
    close = occupied.query(sh.points(beds), predicate="dwithin", distance=35)[0]
    trees = np.concatenate([trees, np.delete(beds, np.unique(close), axis=0)])
    trees = trees[~river_exclusion(profiles, trees * 0.1)]
    trees = trees[~sh.intersects_xy(BEYOND, trees * 0.1)]
    trees = trim_verges(trees, streets, decks)
    # Ground-level occlusion decays within a few metres of the walls.
    # Eight-bit red is stored separately from the arterial road raster.
    margin = SIZE // 4
    contact = footprints[margin:-margin, margin:-margin].astype(np.float32)
    contact = (
        nd.gaussian_filter(contact, 1.08) * 0.71
        + nd.gaussian_filter(contact, 3.09) * 0.29
    )
    print("Outer vegetation", len(trees))
    for scale, suffix in [(1, ""), (2, "-low")]:
        raster = (
            image
            if scale == 1
            else image.resize((SIZE // scale, SIZE // scale), Image.Resampling.BOX)
        )
        shade = (
            contact
            if scale == 1
            else contact.reshape(SIZE // 4, 2, SIZE // 4, 2).mean(axis=(1, 3))
        )
        packed = (np.rint(shade * 31) * 8).astype("uint8")
        payload = raster.tobytes() + packed.tobytes() + trees[::scale].tobytes()
        (dest / ("valley" + suffix + ".bin.gz")).write_bytes(
            gzip.compress(payload, mtime=0)
        )


if __name__ == "__main__":
    meta = json.loads((SNAP / "sources.json").read_text())
    meta["regional"]["transport"] = collect_roads()
    meta["files"] = {p.name: sha(p) for p in sorted(SNAP.glob("*.gz"))}
    (SNAP / "sources.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(meta["regional"]["transport"])


def river_profiles(water):
    """Both banks and the water level in decimetres along each side of a square ring.

    The north, east and south channels are continuous across the detailed
    boundary. The west side has no outlet. Where a bend folds back across
    one cut, envelope all branches and preserve the full floodplain width.
    """
    edges = [[], [], []]
    for r in range(1000, 3041, 5):
        for side, points in enumerate(
            [
                [(-r, -r), (r, -r)],
                [(r, -r), (r, r)],
                [(r, r), (-r, r)],
            ]
        ):
            section = water.intersection(sh.LineString(points))
            q = sh.get_coordinates(section)[:, side % 2]
            if side == 2:
                q = -q
            if not len(q) or np.ptp(q) < 5:
                raise ValueError(f"Missing channel {side=} {r=}")
            lo, hi = q.min(), q.max()
            level = water_level(r, (lo + hi) / 2) if side == 1 else WATER_Y
            edges[side].append([round(float(v) * 10) for v in (lo, hi, level)])
    return edges
