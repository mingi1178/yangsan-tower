"""Plan coordinates are (east, south), in metres relative to the tower."""

import gzip
import json
from dataclasses import dataclass

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Polygon, box

from .ingest import E0, FWD, N0, SNAP, sha

REGION = box(-1000, -1000, 1000, 1000)
BUFFER = box(-1100, -1100, 1100, 1100)
TOWER = 659270446
PLANT = 471335245
STATION = 355173817
PARK = 472063100
IC = 436340821
UTILITY = 659270439
RIVER = 198741462
CREEK = 473814349
RAILS = ((164775773, 1548519908), (1470187754, 1548519907))


def xz(lon, lat):
    e, n = FWD.transform(lon, lat)
    return e - E0, N0 - n


@dataclass
class Feature:
    id: int | str
    tags: dict
    shape: sh.Geometry
    refs: tuple = ()


def pieces(g, kind="Polygon"):
    if g.is_empty:
        return
    if g.geom_type == kind:
        yield g
    elif hasattr(g, "geoms"):
        for sub in g.geoms:
            yield from pieces(sub, kind)


def load(name):
    return json.loads(gzip.decompress((SNAP / name).read_bytes()))


def raster(name, n, scale):
    data = gzip.decompress((SNAP / (name + ".i16.gz")).read_bytes())
    return np.frombuffer(data, dtype="<i2").reshape(n, n).astype("float32") / scale


class District:
    def __init__(self):
        sources = json.loads((SNAP / "sources.json").read_text())
        for file, expected in sources["files"].items():
            if sha(SNAP / file) != expected:
                raise ValueError(f"Bad snapshot: {file}")
        data = load("map.json.gz")
        self.nodes = {n["id"]: xz(n["lon"], n["lat"]) for n in data["node"]}
        self.tags = {n["id"]: n["tags"] for n in data["node"] if n.get("tags")}
        self.areas = {}
        self.ways = {}
        self.linear = {}
        for w in data["way"]:
            refs = tuple(w["nodes"])
            t = w.get("tags", {})
            i = w["id"]
            points = [self.nodes[j] for j in refs]
            area = (
                len(refs) > 3
                and refs[0] == refs[-1]
                and (
                    t.get("area") == "yes"
                    or bool(
                        {
                            "building",
                            "landuse",
                            "natural",
                            "water",
                            "leisure",
                            "amenity",
                        }
                        & t.keys()
                    )
                )
            )
            g = Polygon(points).buffer(0) if area else LineString(points)
            if not BUFFER.intersects(g) or g.is_empty:
                continue
            feat = Feature(i, t, g, refs)
            self.ways[i] = feat
            if area:
                self.areas[i] = feat
            else:
                self.linear[i] = feat
        # Assemble complete multipolygons, including courtyards.
        for r in data["relation"]:
            t = r.get("tags", {})
            if t.get("type") != "multipolygon":
                continue
            parts = {"outer": [], "inner": []}
            for m in r["members"]:
                if m["type"] == "way" and m["ref"] in self.ways and m["role"] in parts:
                    g = self.ways[m["ref"]].shape
                    parts[m["role"]].append(
                        g.boundary if g.geom_type == "Polygon" else g
                    )
            if not parts["outer"]:
                continue
            g = sh.union_all(sh.get_parts(sh.polygonize(parts["outer"])))
            if parts["inner"]:
                g = g.difference(
                    sh.union_all(sh.get_parts(sh.polygonize(parts["inner"])))
                )
            if g.is_empty or not g.is_valid:
                continue
            for m in r["members"]:
                if m["role"] == "outer":
                    self.areas.pop(m["ref"], None)
            rid = "r" + str(r["id"])
            self.areas[rid] = Feature(rid, t, g)
        self.extra = []
        for i, hexwkb in load("extra.json.gz"):
            g = sh.transform(sh.from_wkb(hexwkb), xz, interleaved=False)
            if g.is_valid and g.intersects(REGION):
                self.extra.append(Feature(i, {"building": "yes"}, g))
        self.tracks = []
        for a, b in RAILS:
            left, right = self.linear[a], self.linear[b]
            assert left.refs[-1] == right.refs[0]
            self.tracks.append(
                LineString([self.nodes[n] for n in left.refs + right.refs[1:]])
            )

    def select(self, key):
        return [
            w
            for w in self.ways.values()
            if w.tags.get(key, "no") != "no" and REGION.intersects(w.shape)
        ]
