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
from scipy import ndimage as nd

from .district import buildings
from .geo import REGION, xz
from .ingest import RAW, SENTINEL, SNAP, grid, pack, sha
from .terrain import mask, smooth
from .valley import collect_roads, surroundings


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
    plans = []
    measured = 0
    originals = sh.from_wkb([r[1] for r in rows])
    polygons = sh.transform(originals, xz, interleaved=False)
    mid = sh.get_coordinates(sh.centroid(polygons))
    rects = sh.minimum_rotated_rectangle(polygons)
    for idx, (id, _, source, height, floors, kind) in enumerate(rows):
        x, z = mid[idx]
        extent = max(abs(x), abs(z))
        if extent > 5900 or extent < 1000:
            continue
        p = rects[idx]
        if p.geom_type != "Polygon":
            continue
        side = np.diff(np.asarray(p.exterior.coords), axis=0)[:2]
        lengths = np.linalg.norm(side, axis=1)
        w, d = max(lengths), min(lengths)
        if w * d < 67 or w > 207 or d < 3:
            continue
        original = polygons[idx]
        # Do not discard a building on the strength of its bounding
        # circle alone. Keep nearly exterior plans and clip at build time.
        if (
            extent < 1002 + np.hypot(w, d) / 2
            and original.intersection(REGION).area > 2.1
        ):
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
        parts = []
        for part in sh.get_parts(original):
            rings = [
                np.rint(np.array(r.coords[:-1]) * 10).astype(int).tolist()
                for r in sh.get_rings(part)
            ]
            parts.append(rings)
        plans.append([kind, parts])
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
    pack("regional-plans.json.gz", plans)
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


def valley_material(rgb, water):
    """Grade the satellite context and continue the two mapped channels.

    The bounds of the OSM geometry extend far beyond the cropped 2 km scene.
    Use the same distance ramp as the central water shader. Bright pixels
    crossing the river in Sentinel-2 are retained so bridges stay legible.
    The alpha channel marks water for the seasonal shader, not transparency.
    """
    river = mask(water, step=5, n=2400)
    depth = np.maximum(0, nd.distance_transform_edt(river) * 5 - 2.5)

    def average(a):
        return a.reshape(1200, 2, 1200, 2).mean(axis=(1, 3))

    cover = average(river)
    a = np.moveaxis(rgb, 0, 2).astype("float32")
    r, g, b = a.transpose(2, 0, 1)
    bridge = smooth(84, 132, np.minimum(r, g)) * smooth(43, 87, b)
    wet = cover * (1 - bridge)
    h = average(smooth(0, 30, depth)) * 0.92 / np.maximum(cover, 0.001) + 0.038
    # Retain ridges and clearings but match the foliage and lightly weathered
    # concrete of the closer model. Avoid pure white industrial roofs.
    # The brightest pixels in the survey were roofs. Where there is now
    # actual architecture, expose the pavement between and below the roofs.
    # Keep the local chroma of fields but roll off near-white metal cladding.
    grey = r * 0.28 + g * 0.59 + b * 0.13
    neutral = (81 + 86 * (1 - np.exp(-grey / 116)))[:, :, None]
    base = neutral + (a - grey[:, :, None]) * [0.43, 0.47, 0.38] + [2, 2, -1]
    base += (a * [0.79, 0.77, 0.8] + [41, 42, 38] - base) * (
        (1 - smooth(52, 116, grey)) * 0.64
    )[:, :, None]
    forest = smooth(3, 19, g - r) * (1 - smooth(65, 135, r))
    woodland = a * [0.87, 1.06, 0.75] + [45, 51, 34]
    base += (woodland - base) * forest[:, :, None]
    # Mapped grassy floodplain, fading into the true-colour context.
    banks = (1 - smooth(10, 65, nd.distance_transform_edt(cover == 0) * 10)) * (
        1 - bridge
    )
    base += (np.array([148, 169, 112]) - base) * (banks * 0.53)[:, :, None]
    channel = wet * (0.50 + h * 0.4)
    return np.clip(np.dstack([base, 255 * (1 - channel)]), 0, 255).astype("uint8")


def horizon_assets(dest, water, profiles, streets, decks=()):
    # A separate 10 m/pixel landscape is only visible after entering a perspective view.
    source = gzip.decompress((SNAP / "region.rgb.gz").read_bytes())
    image = np.frombuffer(source, dtype="uint8").reshape(3, 1200, 1200)
    material = valley_material(image, water)
    surroundings(dest, image, material, buildings(dest), profiles, streets, decks)
    Image.fromarray(material).save(dest / "region.webp", quality=85, method=5)


def collect(meta):
    meta["regional"] = regional_asset(meta["overture"]["url"])
    meta["regional"]["surface"] = regional_surface()
    meta["regional"]["transport"] = collect_roads()


if __name__ == "__main__":
    m = json.loads((SNAP / "sources.json").read_text())
    collect(m)
    m["files"] = {p.name: sha(p) for p in sorted(SNAP.glob("*.gz"))}
    (SNAP / "sources.json").write_text(json.dumps(m, indent=2) + "\n")
    print(m["regional"])
