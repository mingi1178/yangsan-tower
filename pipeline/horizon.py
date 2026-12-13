"""Small, independently loadable visual context beyond the navigable 2 km square."""

import gzip
import json
import zlib

import duckdb
import numpy as np
import rasterio as rio
import shapely as sh
from PIL import Image
from rasterio.warp import Resampling, reproject, transform_bounds

from .geo import xz
from .ingest import RAW, SENTINEL, SNAP, grid, sha


def regional_asset(href):
    target = RAW / "regional.parquet"
    if not target.exists():
        if (
            not href.startswith(
                "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/"
            )
            or "'" in href
        ):
            raise ValueError("invalid regional asset")
        db = duckdb.connect()
        db.sql("LOAD httpfs")
        db.sql(f"""copy (select id, geometry, sources[1].dataset as source, height, num_floors, class, subtype
             from read_parquet('{href}') where bbox.xmin < 129.092 and bbox.xmax > 128.954
             and bbox.ymin<35.38 and bbox.ymax>35.272 order by id)
             to '{target}' (format parquet)""")
    rows = duckdb.sql(f"""select id,geometry,source,height,num_floors,class from '{target}'
                       where source in ('OpenStreetMap','doi:10.5281/zenodo.8174931')
                       order by id""").fetchall()
    silhouettes = []
    measured = 0
    originals = sh.from_wkb([r[1] for r in rows])
    polygons = sh.transform(originals, xz, interleaved=False)
    mid = sh.get_coordinates(sh.centroid(polygons))
    rects = sh.minimum_rotated_rectangle(polygons)
    for idx, (id, _, source, height, floors, kind) in enumerate(rows):
        x, z = mid[idx]
        extent = max(abs(x), abs(z))
        if extent > 5900 or extent < 1010:
            continue
        p = rects[idx]
        if p.geom_type != "Polygon":
            continue
        side = np.diff(np.asarray(p.exterior.coords), axis=0)[:2]
        lengths = np.linalg.norm(side, axis=1)
        w, d = max(lengths), min(lengths)
        if w * d < 67 or w > 207 or d < 3:
            continue
        if extent < 1002 + np.hypot(w, d) / 2:
            continue
        vec = side[lengths.argmax()]
        angle = np.arctan2(vec[1], vec[0])
        if floors or height:
            h = height or floors * 3.04
        else:
            rng = zlib.crc32(id.encode())
            h = (16 + rng % 12) * 2.94 if kind == "apartments" else 5.5 + rng % 11
        if h < 3 or h > 280 or (extent > 4200 and h < 14):
            continue
        measured += int(bool(floors or height))
        x, z = p.centroid.coords[0]
        silhouettes.append(
            [
                x,
                z,
                w * 0.93,
                d * 0.93,
                h,
                angle,
                int(source == "OpenStreetMap") + int(bool(floors or height)) * 2,
            ]
        )
    out = np.rint(np.array(silhouettes) * [4, 4, 10, 10, 10, 1000, 1]).astype("<i2")
    (SNAP / "skyline.bin.gz").write_bytes(gzip.compress(out.tobytes(), mtime=0))
    return {
        "querySha256": sha(target),
        "features": len(silhouettes),
        "heightOrFloors": measured,
    }


def regional_surface():
    target = RAW / "regional.tif"
    url = SENTINEL + "TCI.tif"
    if not target.exists():
        with (
            rio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="45"),
            rio.open(url) as src,
        ):
            w = (
                src.window(
                    *transform_bounds(4326, src.crs, 128.951, 35.27, 129.097, 35.382)
                )
                .round_offsets()
                .round_lengths()
            )
            arr = src.read(window=w)
            with rio.open(
                target,
                "w",
                driver="GTiff",
                count=3,
                width=arr.shape[2],
                height=arr.shape[1],
                dtype=arr.dtype,
                crs=src.crs,
                transform=src.window_transform(w),
            ) as f:
                f.write(arr)
    result = np.zeros((3, 1200, 1200), dtype="uint8")
    with rio.open(target) as src:
        for i in range(3):
            reproject(
                rio.band(src, i + 1),
                result[i],
                dst_crs=5187,
                dst_transform=grid(10, 1200),
                resampling=Resampling.bilinear,
            )
    (SNAP / "region.rgb.gz").write_bytes(gzip.compress(result.tobytes(), mtime=0))
    return {"url": url, "windowSha256": sha(target)}


def horizon_assets(dest):
    # A separate 10 m/pixel landscape is only visible after entering a perspective view.
    source = gzip.decompress((SNAP / "region.rgb.gz").read_bytes())
    image = np.frombuffer(source, dtype="uint8").reshape(3, 1200, 1200)
    image = np.clip(
        image.astype("float32") * 0.95 + np.array([23, 36, 27])[:, None, None], 0, 255
    )
    Image.fromarray(np.moveaxis(image.astype("uint8"), 0, 2)).save(
        dest / "region.webp", quality=71
    )
    (dest / "skyline.bin.gz").write_bytes((SNAP / "skyline.bin.gz").read_bytes())


def collect(meta):
    meta["regional"] = regional_asset(meta["overture"]["url"])
    meta["regional"]["surface"] = regional_surface()


if __name__ == "__main__":
    m = json.loads((SNAP / "sources.json").read_text())
    collect(m)
    m["files"] = {p.name: sha(p) for p in sorted(SNAP.glob("*.gz"))}
    (SNAP / "sources.json").write_text(json.dumps(m, indent=2) + "\n")
    print(m["regional"])
