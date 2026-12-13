import gzip
import json
from pathlib import Path

import numpy as np
from shapely import LineString

from pipeline.valley import SIZE, M, sections

city = json.loads(gzip.decompress(Path("public/scene/city.json.gz").read_bytes()))


def test_valley_at_boundary():
    crossings = []
    for r in city["roads"]:
        if r["tunnel"] or r["width"] < 8.4:
            continue
        for x, _, z in r["points"][:: len(r["points"]) - 1]:
            if max(abs(x), abs(z)) >= 999:
                crossings.append((x, z, r["id"]))
    assert len(crossings) == 34
    assert {229543651, 672601505, 170472149, 471832255, 229418544}.issubset(
        way for _, _, way in crossings
    )
    for scale, suffix in [(1, ""), (2, "-low")]:
        n = SIZE // scale
        buf = gzip.decompress(Path(f"public/scene/valley{suffix}.bin.gz").read_bytes())
        links = np.frombuffer(buf, dtype="uint8", count=n * n).reshape(n, n)
        trees = np.frombuffer(buf, dtype="<i2", offset=n * n).reshape(-1, 2)
        assert len(trees) == 16990 // scale
        assert np.all(abs(trees).max(axis=1) > 10000)
        for x, z, way in crossings:
            i, j = int(z / (M * scale) + n / 2), int(x / (M * scale) + n / 2)
            assert links[i, j] > 38, way


def test_surface_sections():
    line = LineString([(0, 0), (100, 0)])
    flags = [
        {"values": ["is_tunnel"], "between": [0.25, 0.7]},
        {"values": ["is_under_construction"], "between": [0.1, 0.3]},
        {"values": ["is_bridge"], "between": [0.82, 0.9]},
    ]
    assert [(g.bounds[0], g.bounds[2]) for g in sections(line, flags)] == [
        (0.0, 10.0),
        (70.0, 100.0),
    ]
    flags.append({"values": ["is_disused"], "between": None})
    assert list(sections(line, flags)) == []
