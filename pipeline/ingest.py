"""One-shot network import. Scene rebuilds use the pinned, minimal snapshots instead."""

import argparse
import gzip
import hashlib
import json
from pathlib import Path

import duckdb
import numpy as np
import rasterio as rio
import requests
from pyproj import Transformer
from rasterio.warp import Resampling, reproject, transform_bounds

RAW = Path("data/raw")
SNAP = Path("data/snapshot")
BBOX = (129.0119, 35.3165, 129.0364, 35.3365)
OSM = "https://api.openstreetmap.org/api/0.6/map.json?bbox=" + ",".join(map(str, BBOX))
SENTINEL = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/52/S/DE/2025/8/S2B_52SDE_20250801_0_L2A/"
TILE = "https://stac.overturemaps.org/2026-11-18.0/buildings/building/00497/00497.json"
ORIGIN = (129.0242004556, 35.3264811892)
FWD = Transformer.from_crs(4326, 5187, always_xy=True)
E0, N0 = FWD.transform(*ORIGIN)


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def fetch(path, url):
    if not path.exists():
        response = requests.get(url, timeout=90)
        response.raise_for_status()
        path.write_bytes(response.content)
    return path


def pack(name, obj):
    b = json.dumps(
        obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode()
    (SNAP / name).write_bytes(gzip.compress(b, compresslevel=9, mtime=0))


def write_grid(path, grid):
    (SNAP / path).write_bytes(gzip.compress(grid.astype("<i2").tobytes(), mtime=0))


def northern_rail():
    """Small second extract for the transfer, stadium and extension of Line 2."""
    url = OSM.partition("=")[0] + "=129.0217,35.3339,129.0364,35.3469"
    raw = fetch(RAW / "north-osm.json", url)
    elements = json.loads(raw.read_bytes())["elements"]
    nodes = {e["id"]: [e["lon"], e["lat"]] for e in elements if e["type"] == "node"}
    ways = {
        164775422,
        543010455,
        810645627,
        1550491668,
        1470187753,
        1575743364,
        1575743365,
        1470187732,
        1470187733,
        1470187734,
        1470187752,
        817989699,
        1380197709,
        657287902,
        621753238,
        621753239,
        470204205,
        488866308,
        659807942,
    }
    records = {
        str(e["id"]): [nodes[i] for i in e["nodes"]]
        for e in elements
        if e["type"] == "way" and e["id"] in ways
    }
    assert set(map(int, records)) == ways
    pack("northern-rail.json.gz", records)
    return {"url": url, "sha256": sha(raw), "ways": len(records)}


def osm():
    raw = fetch(RAW / "osm.json", OSM)
    data = json.loads(raw.read_bytes())
    rows = {}
    keep = {"id", "lat", "lon", "nodes", "members", "tags"}
    for el in data["elements"]:
        # No changeset/user fields or unnecessary contacts in the snapshot.
        r = {k: v for k, v in el.items() if k in keep}
        if "tags" in r:
            r["tags"] = {
                k: v
                for k, v in el["tags"].items()
                if k
                in {
                    "name",
                    "building",
                    "building:levels",
                    "height",
                    "layer",
                    "man_made",
                    "tower:construction",
                    "natural",
                    "waterway",
                    "water",
                    "landuse",
                    "railway",
                    "leisure",
                    "sport",
                    "amenity",
                    "parking",
                    "bridge",
                    "tunnel",
                    "highway",
                    "oneway",
                    "lanes",
                    "access",
                    "footway",
                    "area",
                    "surface",
                    "junction",
                    "maxspeed",
                    "crossing",
                    "cycleway",
                    "ref",
                    "type",
                    "traffic_signals",
                    "restriction",
                }
            }
        rows.setdefault(el["type"], []).append(r)
    pack("map.json.gz", rows)
    return {"url": OSM, "sha256": sha(raw), "elements": len(data["elements"])}


def extra():
    asset = fetch(RAW / "overture-item.json", TILE)
    href = json.loads(asset.read_bytes())["assets"]["aws"]["href"]
    query = RAW / "overture.parquet"
    if not query.exists():
        if (
            not href.startswith(
                "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/"
            )
            or "'" in href
        ):
            raise ValueError("Unexpected source")
        db = duckdb.connect()
        db.sql("INSTALL httpfs; LOAD httpfs")
        db.sql(f"""copy (select id, geometry, sources, height, num_floors, class, subtype
        from read_parquet('{href}') where bbox.xmin < 129.0364 and bbox.xmax > 129.0119
        and bbox.ymin<35.3365 and bbox.ymax>35.3165 order by id)
        to '{query}' (format parquet)""")
    items = duckdb.sql(f"""select id,geometry from '{query}' where
        sources[1].dataset='doi:10.5281/zenodo.8174931' order by id""").fetchall()
    pack("extra.json.gz", [[id, g.hex()] for id, g in items])
    return {"url": href, "querySha256": sha(query), "buildings": len(items)}


def grid(step, n):
    return rio.transform.from_origin(E0 - step * n / 2, N0 + step * n / 2, step, step)


def terrain():
    # Retain a 24 km horizon around the model for ground views.
    urls = {}
    dem = np.full((801, 801), -9999, dtype=np.float32)
    for name, lon in [("dsm", 129), ("west", 128)]:
        tile = f"Copernicus_DSM_COG_10_N35_00_E{lon}_00_DEM"
        url = f"https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif"
        p = fetch(RAW / (name + ".tif"), url)
        urls[name] = {"url": url, "sha256": sha(p)}
        with rio.open(p) as src:
            reproject(
                rio.band(src, 1),
                dem,
                dst_transform=grid(30, 801),
                dst_crs=5187,
                init_dest_nodata=False,
                resampling=Resampling.bilinear,
            )
    assert np.all(np.isfinite(dem)) and dem.min() > -500
    write_grid("dem.i16.gz", np.rint(dem * 10))
    return urls


def sentinel():
    out = []
    urls = {}
    for band in ["TCI", "B04", "B08"]:
        url = SENTINEL + band + ".tif"
        p = RAW / (band + ".tif")
        if not p.exists():
            with (
                rio.Env(
                    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="45"
                ),
                rio.open(url) as src,
            ):
                b = transform_bounds(4326, src.crs, 129.0105, 35.315, 129.038, 35.338)
                w = src.window(*b).round_offsets().round_lengths()
                ar = src.read(window=w)
                with rio.open(
                    p,
                    "w",
                    driver="GTiff",
                    count=src.count,
                    width=w.width,
                    height=w.height,
                    dtype=ar.dtype,
                    crs=src.crs,
                    transform=src.window_transform(w),
                ) as dst:
                    dst.write(ar)
        urls[band] = {"url": url, "windowSha256": sha(p)}
        with rio.open(p) as src:
            for i in range(1, src.count + 1):
                a = np.zeros((221, 221), dtype=np.float32)
                reproject(
                    rio.band(src, i),
                    a,
                    dst_crs=5187,
                    dst_transform=grid(10, 221),
                    resampling=Resampling.bilinear,
                )
                out.append(a)
    # Earth Search COG reflectance already has the processing baseline offset applied.
    ndvi = (out[4] - out[3]) / np.maximum(1, out[3] + out[4])
    write_grid("vegetation.i16.gz", np.rint(ndvi * 10000))
    from PIL import Image

    Image.fromarray(np.dstack(out[:3]).astype("uint8")).save("work/ref/sentinel.png")
    return urls


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", required=True, help="UTC access date YYYY-MM-DD")
    args = parser.parse_args()
    for p in [RAW, SNAP, Path("work/ref")]:
        p.mkdir(parents=True, exist_ok=True)
    meta = {
        "retrievedAt": args.date,
        "osm": osm(),
        "north": {"retrievedAt": args.date, **northern_rail()},
        "overture": extra(),
        "copernicus": terrain(),
        "sentinel": sentinel(),
    }
    from .horizon import collect

    collect(meta)
    meta["files"] = {p.name: sha(p) for p in sorted(SNAP.glob("*.gz"))}
    (SNAP / "sources.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(meta["files"])
