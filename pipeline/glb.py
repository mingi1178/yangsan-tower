"""Minimal indexed glTF writer. All vertex coordinates use metres, Y up."""

import json
import struct

import numpy as np
from pydelatin import Delatin

from .terrain import S


def save_glb(path, meshes):
    nodes = []
    mesh_defs = []
    accessors = []
    views = []
    binary = bytearray()

    def attr(a, kind):
        a = np.ascontiguousarray(a)
        views.append({"buffer": 0, "byteOffset": len(binary), "byteLength": a.nbytes})
        binary.extend(a.tobytes())
        binary.extend(b"\0" * (-len(binary) % 4))
        info = {
            "bufferView": len(views) - 1,
            "type": kind,
            "count": len(a),
            "componentType": {"f": 5126, "H": 5123, "I": 5125}[a.dtype.char],
        }
        if kind == "VEC3":
            info.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        accessors.append(info)
        return len(accessors) - 1

    for name, pts, tris, meta in meshes:
        i = len(nodes)
        nodes.append({"name": name, "mesh": i, "extras": meta})
        pos = attr(np.asarray(pts, dtype="<f4"), "VEC3")
        indices = attr(
            np.asarray(tris, dtype="<u2" if len(pts) < 65535 else "<u4").ravel(),
            "SCALAR",
        )
        mesh_defs.append(
            {"primitives": [{"attributes": {"POSITION": pos}, "indices": indices}]}
        )
    doc = {
        "asset": {"version": "2.0", "generator": "Yangsan"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": mesh_defs,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(binary)}],
    }
    data = json.dumps(doc, separators=(",", ":")).encode()
    data += b" " * (-len(data) % 4)
    path.write_bytes(
        struct.pack(
            "<4sIII4s", b"glTF", 2, 28 + len(data) + len(binary), len(data), b"JSON"
        )
        + data
        + struct.pack("<I4s", len(binary), b"BIN\0")
        + binary
    )


def terrain_glb(terrain, path):
    mesh = Delatin(terrain.h, max_error=0.035)
    ix, iz, elevation = mesh.vertices.T
    xyz = np.stack([ix * S - 1000, elevation, 1000 - iz * S], axis=1)
    save_glb(
        path, [("land", xyz, mesh.triangles, {"sourceId": "GLO-30", "gridSpacingM": S})]
    )
    return xyz, mesh.triangles


def lathe(profile, segments=64):
    faces = []
    points = []
    for j, (y, radius) in enumerate(profile):
        for i in range(segments):
            a = 2 * np.pi * i / segments
            points.append((radius * np.cos(a), y, radius * np.sin(a)))
            if j > 0:
                b = j * segments + i
                c = j * segments + (i + 1) % segments
                faces.extend([[b - segments, b, c], [b - segments, c, c - segments]])
    return points, faces


def tower_glb(path):
    # Fixed elevation datums. Added exterior details attach to these elements.
    profiles = {
        "shaft": [
            (0, 5.92),
            (31.6, 5.92),
            (32.3, 5.82),
            (105.75, 5.82),
            (105.95, 6.23),
            (106.2, 6.45),
            (109.4, 7.06),
            (110.6, 7.1),
            (111, 7.08),
            (112.12, 7.67),
        ],
        "skirt": [(111.9, 7.4), (112.2, 8.35), (112.9, 9.49), (114, 10.31)],
        "cafe": [(114, 10.31), (118.65, 12.10)],
        "belt": [(118.65, 12.10), (119.12, 12.44), (120.04, 12.55)],
        "gallery": [(120.04, 12.55), (124.62, 12.98)],
        "crown": [
            (124.62, 12.98),
            (125.04, 12.75),
            (126.7, 10.45),
            (127, 9.81),
            (127.25, 7.72),
            (128.5, 6.79),
            (129.7, 6.53),
            (130.77, 6.08),
            (131.36, 5.67),
            (134.6, 5.66),
            (135, 5.54),
            (135, 0.07),
        ],
        # Open steel lattice and radials are built over the pilot mast in the viewer.
        "spire": [
            (135, 0.32),
            (145, 0.30),
            (146, 0.26),
            (157.76, 0.18),
            (158.1, 0.085),
            (160, 0.045),
        ],
    }
    save_glb(
        path,
        [
            (
                k,
                *lathe(v, 96),
                {
                    "featureId": "tower-" + k,
                    "sourceId": "659270446",
                    "heightMethod": "official+profile",
                },
            )
            for k, v in profiles.items()
        ],
    )
