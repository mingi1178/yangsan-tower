"""Through and turning movements for the Sinju-ro / Sapryang-ro junction."""

from .city_flow import east_end
from .lanes import corner, cut, project
from .profiles import SAPRYANG, SINJU_SITE

NODE = 2380230269
SINJU = (SINJU_SITE["way"],)


def connect_district(d, route, add, entry, zone):
    origin = d.nodes[NODE]

    def split(roads, sign, offset, setback):
        p = route(roads, sign * offset)[::sign]
        s = project(p, origin)
        return (
            cut(p, b=s - setback),
            cut(p, s - setback, s + setback),
            cut(p, a=s + setback),
        )

    east, through, onward = split(SAPRYANG, 1, 2.24, 19.5)
    west, rear, out = split(SAPRYANG, -1, 2.24, 19.5)
    incoming, _, _ = split(SINJU, 1, 2.1, 20)
    _, _, north = split(SINJU, -1, 2.1, 20)
    sap = "삽량로"
    add("sap-in", east, SAPRYANG[:1], 12, ["sap-east", "sap-left"], sap)
    add("sap-east", through, SAPRYANG[:1], 12, ["sapa"], sap)
    add("sapa", onward, SAPRYANG, 12, [], sap)
    west, inward = east_end(d, route, add, entry, zone, west, onward)
    add("sapb", west, SAPRYANG, 12, ["sap-west", "sap-right"], sap)
    add("sap-west", rear, SAPRYANG[:1], 12, ["sap-out"], sap)
    add("sap-out", out, SAPRYANG[:1], 12, [], sap)
    add("sinju-se", incoming, SINJU, 10.5, ["sinju-left", "sinju-right"], "신주로")
    add("sinju-nw", north, SINJU, 10.5, [], "신주로")
    for key, a, b, to, speed, label in [
        ("sap-left", east, north, "sinju-nw", 6.0, "신주로 좌회전"),
        ("sap-right", west, north, "sinju-nw", 5.1, "신주로 우회전"),
        ("sinju-left", incoming, onward, "sapa", 6.0, "삽량로 좌회전"),
        ("sinju-right", incoming, out, "sap-out", 5.1, "삽량로 우회전"),
    ]:
        add(key, corner(a, b), SAPRYANG[:1] + SINJU, speed, [to], label)

    # BASE delivered 14.3 s here; the nominal 9.7 s overfills the signal downstream.
    entry("sap-in", 14.3)
    entry("sinju-se", 14.05)

    # Sinju-ro's zebra is set further back than the ones along Sapryang-ro.
    # Reference the painted bar, including the offset of the driving lane.
    stop = cut(route(SINJU), b=SINJU_SITE["crossings"][-2] - 4.826)[-1]
    zone(
        "sinju",
        [
            ("sap-in", -4.25, 45.6, "east"),
            ("sapb", -4.25, 45.6, "west"),
            ("sinju-se", stop, 54.8, "side"),
        ],
        [(21, "east"), (3, ""), (23, "west"), (3, ""), (17, "side"), (3, "")],
        NODE,
    )
    return inward
