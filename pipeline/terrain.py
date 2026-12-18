"""Conditioned terrain. Grid index (j, i) increases south and east respectively."""

import numpy as np
import shapely as sh
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy import ndimage as nd
from shapely.ops import substring

from . import (
    fountain,
    levees,
    playfields,
    portals,
    relief,
    resident,
    road_survey,
    station,
    toll,
    walks,
)
from .geo import CREEK, REGION, RIVER, District, pieces, raster
from .levees import WATER_Y
from .profiles import CYCLEWAYS
from .relief import ORIGIN_Y, Ridge
from .streets import WALK, WIDTHS, dimensions
from .survey import read_survey, surveyed_shape

S = 2.5
N = 801


def mask(g, step=S, n=N):
    if g.is_empty:
        return np.zeros((n, n), dtype=bool)
    return rasterize(
        [(g, 1)],
        (n, n),
        transform=Affine(step, 0, -n * step / 2, 0, step, -n * step / 2),
    ).astype(bool)


def smooth(a, b, val):
    t = np.clip((val - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a * (1 - t) + b * t


def creek_outline(d):
    """Measured edges up to Seoksan Bridge, above it the mapped channel.

    Narrow necks of the mapped channel are widened a little to keep it continuous.
    """
    mapped = d.ways[CREEK].shape.union(d.ways[473814348].shape.buffer(5.5))
    return levees.channel("creek", mapped.intersection(sh.box(914, -2000, 4000, 2000)))


def water_outline(d):
    # The survey covers the model itself, the map the valley around it.
    beyond = d.ways[RIVER].shape.difference(sh.box(-1000, -1001, 1000, 1001))
    water = [
        levees.channel("river", beyond),
        creek_outline(d),
        d.ways[890956140].shape,
        d.ways[955220108].shape,
    ]
    # Keep the island and the gravel bars dry.
    return sh.union_all(water).difference(levees.REEDS.union(levees.BARS))


def canopy(ndvi):
    """Mean lift of the satellite surface over woodland and shrubs.

    Measured against the surveyed lanes on the same slope.
    """
    return np.interp(ndvi, [0.1, 0.4, 0.55, 0.8], [0.7, 1.7, 4.0, 5.5])


class Lots:
    """Level ground below each building.

    A lot takes the level of the street or the lane in front of it. The banks
    of other roads end at its edge, as they do at a retaining wall.
    """

    def __init__(self, d: District):
        survey = read_survey()
        shapes = [
            (str(w.id), surveyed_shape(survey.get(str(w.id)), w.shape))
            for w in [*d.areas.values(), *d.extra]
            if w.tags.get("building", "no") not in ("no", "roof", "construction")
            and not survey.get(str(w.id), {}).get("omit")
        ]
        shapes += [
            (key, surveyed_shape(row)) for key, row in survey.items() if row.get("add")
        ]
        shapes.append(("toll-office", toll.area(toll.SURVEY["office"])))
        shapes = [(i, g) for i, g in shapes if g.area > 12 and REGION.intersects(g)]
        self.ids, self.shapes = zip(*shapes, strict=True)
        label = rasterize(
            [(g.buffer(1.2), k + 1) for k, g in enumerate(self.shapes)],
            (N, N),
            transform=Affine(S, 0, -N * S / 2, 0, S, -N * S / 2),
            dtype="int32",
        )
        away, (j, i) = nd.distance_transform_edt(label == 0, return_indices=True)
        self.away = away * S
        self.nearest = label[j, i] - 1
        self.inside = label

    def levels(self, bank, fronts):
        index = np.arange(1, len(self.shapes) + 1)
        level = np.nan_to_num(nd.median(bank, self.inside, index))
        x, z, y, half = fronts.T
        points = sh.points(x, z)
        tree = sh.STRtree(points)
        for k, g in enumerate(self.shapes):
            if self.ids[k] in relief.LOTS:
                level[k] = relief.LOTS[self.ids[k]] - ORIGIN_Y
                continue
            if any(area.intersects(g) for area, _ in relief.YARDS):
                continue
            near = tree.query(g, predicate="dwithin", distance=20)
            gap = sh.distance(g, points[near]) - half[near]
            if len(near) and gap.min() < 9:
                level[k] = np.median(y[near][gap < gap.min() + 2.5])
        return level

    def fit(self, bank, fronts):
        level = self.levels(bank, fronts)[self.nearest]
        return mix(bank, level, 1 - smooth(1.5, 7, self.away))


class Terrain:
    def __init__(self, d: District):
        self.dsm = raster("dem", 801, 10)
        self.ndvi = raster("vegetation", 221, 10000)
        self.water = water_outline(d)
        self.wet = mask(self.water)
        distance = (
            nd.distance_transform_edt(~self.wet) - nd.distance_transform_edt(self.wet)
        ) * S
        distance = nd.gaussian_filter(distance, 1.05)
        self.distance = distance
        self.streets = relief.network(d.linear)
        z, x = (np.indices((N, N), dtype="float32") - N // 2) * S
        # Every node takes the level of the nearest water.
        j, i = nd.distance_transform_edt(
            ~self.wet, return_distances=False, return_indices=True
        )
        self.level = np.full((N, N), WATER_Y)
        self.level[self.wet] = levees.water_level(x[self.wet], z[self.wet])
        self.level = self.level[j, i]
        # Suppress high returns on roofs but preserve the eastern hillside.
        raw = self.dsm[355:446, 355:446]
        filtered = nd.gaussian_filter(nd.percentile_filter(raw, 32, size=3), 1)
        axis = np.arange(relief.COUNT) * relief.STEP - 1000
        gz, gx = np.meshgrid(axis, axis, indexing="ij")
        high = nd.map_coordinates(filtered, [gz / 30 + 45, gx / 30 + 45], order=3)
        high -= ORIGIN_Y + canopy(self.greens(gx, gz))
        open_streets = []
        served = []
        ridges = []
        for street in self.streets.values():
            way = d.linear[street.way]
            width = dimensions(way)[0]
            kind = way.tags["highway"]
            if street.grade or kind not in ("motorway", "motorway_link", "primary"):
                open_streets.append(street)
            if not kind.startswith("motorway"):
                served.append((street, width))
            # Room for the kerb and the pavement beside the carriageway.
            verge = 1.3 if kind.startswith("motorway") or width < 5 else 3.4
            for line, at, level, ends, walls in street.grounded():
                level = level - relief.BED
                # Chainages run past both ends of a stretch between bridges,
                # and shapely counts a negative one from the far end.
                inside = np.clip(at, 0, line.length)
                places = sh.get_coordinates(sh.line_interpolate_point(line, inside))
                core = road_survey.halves(way.id, places, width)
                ridges.append(
                    Ridge(line, at, level, core, verge, ends=ends, walls=walls)
                )
        ground = relief.sheet(relief.samples(open_streets), high)
        bank = nd.map_coordinates(
            ground,
            [(z + 1000) / relief.STEP, (x + 1000) / relief.STEP],
            order=3,
            mode="nearest",
        )
        lots = Lots(d)
        hold = (lots.away < 2.6) | playfields.pitches(x, z)
        lanes = self.lanes(d, relief.beds(bank, x, z, ridges))
        bank = lots.fit(bank, relief.fronts(served, lanes))
        bank = levees.fit(levees.sink(bank, x, z), x, z)
        # Join Exit 3 to the two landings without a stair across the
        # footway. The embankment at the opposite entrance stays intact.
        along, across = station.frame(x, z)
        court = smooth(18, 58, along) * (1 - smooth(111, 130, along))
        court *= smooth(-65, -48, across) * (1 - smooth(-9, -2, across))
        bank = mix(bank, station.SITE["northCourt"]["ground"], court)
        # Gangbyeon-ro 264-1 has a level entrance court and a short slope
        # down to the car park. Leave the Dabangcheon embankment in place.
        u, v = resident.frame(x, z)
        apron = smooth(-52, -26, u) * (1 - smooth(82, 95, u))
        apron *= smooth(-12, -4, v) * (1 - smooth(46, 60, v))
        bank = mix(bank, resident.FLOOR - 0.21 - 0.015 * np.maximum(-u, 0), apron)
        bank = fountain.fit(bank, x, z, smooth)
        # Terrace of the two tennis courts inside the maintenance campus.
        a = np.deg2rad(5.5)
        u = (x - 712.45) * np.cos(a) + (z - 363.17) * np.sin(a)
        v = (z - 363.17) * np.cos(a) - (x - 712.45) * np.sin(a)
        courts = smooth(66, 75, u) * (1 - smooth(112, 119, u))
        courts *= smooth(-34, -22, v) * (1 - smooth(23, 31, v))
        bank = mix(bank, 12.4, courts)
        # Set the level fields last so shoulder blending cannot tilt a pitch.
        bank = playfields.fit(bank, x, z, smooth)
        ridges += walks.ridges(d.linear)
        level = relief.beds(bank, x, z, ridges, hold)
        paths = list(self.paths(d, level))
        relief.meet(paths)
        ridges += [*self.lanes(d, level), *paths]
        bank = relief.beds(bank, x, z, ridges, hold)
        bank = relief.pave(bank, x, z, self.streets)
        bank = relief.square(bank, x, z)
        # The banks end in a steep edge at the water, but for walled inlets.
        # The creek is shallower than the river it runs into.
        open_water = self.wet & ~mask(levees.INLETS)
        away = nd.gaussian_filter(nd.distance_transform_edt(~open_water) * S, 1.05)
        rise = np.interp(away, [0, 1, 2, 3, 10], [0.15, 0.9, 1.6, 2.1, 3.4])
        rise += np.maximum(away - 10, 0) * 0.35
        bank = np.minimum(bank, self.level + rise)
        bank = relief.beds(bank, x, z, paths, hold)
        bank = levees.terrace(bank, x, z)
        # The reed island and the gravel bars stand only a little above the water.
        island = sh.contains_xy(levees.REEDS, x, z)
        bank[island] = np.minimum(bank[island], levees.ISLAND["ground"] - ORIGIN_Y)
        bars = sh.contains_xy(levees.BARS, x, z)
        bank[bars] = np.minimum(bank[bars], self.level[bars] + 0.3)
        bed = self.level - np.interp(self.level - WATER_Y, [0, 0.6], [1.45, 0.6])
        self.h = nd.gaussian_filter(np.where(self.wet, bed, bank), 0.65)
        # Narrow banks would lose their crest in the smoothing.
        self.h = relief.mounds(self.h, x, z)
        level = sh.contains_xy(levees.TERRACES, x, z)
        self.h = relief.bench(self.h, paths, self.wet | level)
        self.h = np.round(self.h, 2)
        self.h[N // 2, N // 2] = 0

    def lanes(self, d, bank):
        """Beds for yards and lanes without a survey, along the slope they cross."""
        for way in d.linear.values():
            kind = way.tags.get("highway")
            if way.id in self.streets or kind not in WIDTHS or kind in WALK:
                continue
            if way.tags.get("tunnel") == "yes":
                continue
            core = dimensions(way)[0] / 2
            for line, at, _, level in self.along(way.shape, bank):
                yield Ridge(line, at, level, core, 0.8)

    def paths(self, d, bank):
        """Level beds across the levee slopes for the surveyed riverside paths."""
        for way in walks.ways(d.linear):
            if way.id not in walks.SURFACES or way.tags["highway"] == "steps":
                continue
            grade = 0.12 if way.id in CYCLEWAYS else 0.18
            shape = walks.route(way.id, way.shape)
            for line, at, p, level in self.along(shape, bank):
                level = relief.ease(at, level, grade)
                yield Ridge(line, at, level, walks.halves(way.id, shape, p), 0.4)

    def along(self, shape, bank):
        """Places along a line every two metres with the smoothed ground there."""
        for line in pieces(shape.intersection(REGION), "LineString"):
            at = np.arange(0, line.length + 2, 2.0)
            p = sh.get_coordinates(sh.line_interpolate_point(line, at))
            level = nd.map_coordinates(
                bank, ((p[:, ::-1] + 1000) / S).T, order=1, mode="nearest"
            )
            yield line, at, p, nd.gaussian_filter1d(level, 3, mode="nearest")

    def settle(self, roads):
        """Keep the ground just below every finished carriageway."""
        z, x = (np.indices((N, N), dtype="float32") - N // 2) * S
        ridges = []
        for r in roads:
            if r["tunnel"] or not r["lanes"]:
                continue
            p = np.array(r["points"])
            free = np.zeros(len(p) - 1, dtype=bool)
            if r["raised"]:
                free = np.array(r.get("edge", [15] * len(free))) & 16 == 0
            # Runs of segments between the bridges.
            for part in np.split(
                np.arange(len(free)), np.flatnonzero(np.diff(free)) + 1
            ):
                if free[part[0]]:
                    continue
                q = p[part[0] : part[-1] + 2]
                line = sh.LineString(q[:, [0, 2]])
                at = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, [0, 2]], axis=0).T))]
                half = r["width"] / 2
                if "widths" in r:
                    half = np.array(r["widths"][part[0] : part[-1] + 2]) / 2
                # A retaining wall holds the ground behind it: the bank does not run on past the wall.
                walls = [
                    (*ends, wall[4])
                    for ends, wall in zip(
                        relief.stretches(relief.WALLS, r["id"], line),
                        relief.WALLS.get(r["id"], []),
                        strict=True,
                    )
                ]
                ridges.append(Ridge(line, at, q[:, 1] - 0.09, half, walls=walls))
        relief.clear(self.h, x, z, ridges, list(self.mouths(roads)))
        portals.pave(self.h, x, z, roads)
        portals.section(self.h, x, z, roads)
        self.h = np.round(levees.dig(self.h, x, z), 2)
        self.h[N // 2, N // 2] = 0

    def mouths(self, roads):
        """The first metres inside each underpass.

        The ground model has no hollow, so the road ends at the mouth. A bus that
        has just come out still needs a level floor below its tail.
        """
        streets = [r for r in roads if r["lanes"] > 1]
        # The tail reaches 4.9 m in. Bilinear ground there reads nodes up to
        # one cell diagonal further, so the floor runs that far as well.
        reach = 4.9 + S * np.sqrt(2)
        # A surveyed road is as wide at its end as the survey says.
        ends = [
            (r["points"][k], r.get("widths", [r["width"]] * 2)[k] / 2, r["id"], k)
            for r in streets
            if not r["tunnel"]
            for k in (0, -1)
        ]
        for r in streets:
            if not r["tunnel"]:
                continue
            p = np.array(r["points"])[:, [0, 2]]
            for inward in (p, p[::-1]):
                for (x, y, z), core, way, k in ends:
                    if np.hypot(*(inward[0] - (x, z))) < 1:
                        floor = substring(sh.LineString(inward), 0, reach)
                        # The walls of a trench go on into the tunnel. A road that starts at the mouth runs out of it,
                        # so its right is the left of the way in.
                        turn = {"right": "left", "left": "right"} if k == 0 else {}
                        walls = tuple(
                            (0, floor.length, turn.get(wall[4], wall[4]))
                            for wall in relief.WALLS.get(way, [])
                        )
                        # The cut ends with the floor, not in a ring around it.
                        yield Ridge(
                            floor,
                            np.r_[0, floor.length],
                            np.full(2, y - 0.09),
                            core,
                            ends=(False, True),
                            walls=walls,
                        )

    def height(self, x, z):
        x, z = np.broadcast_arrays(x, z)
        return nd.map_coordinates(
            self.h,
            [(z.ravel() + 1000) / S, (x.ravel() + 1000) / S],
            order=1,
            mode="nearest",
        ).reshape(x.shape)

    def greens(self, x, z):
        return nd.map_coordinates(
            self.ndvi, [z / 10 + 110, x / 10 + 110], order=1, mode="nearest"
        )
