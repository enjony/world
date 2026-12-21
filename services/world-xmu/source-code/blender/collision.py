"""Export four world-space static triangle colliders from the saved sandbox.

blender -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
    --python-exit-code 1 -P source-code/blender/collision.py
Append -- --check to validate without writing. No bpy scene or datablock edits.
"""

import hashlib
import itertools
import json
import math
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "models/xmu-sandbox.blend"
OUTPUT = ROOT / "models/terrain-collision.glb"
ASTRA = ROOT / "artifacts/rebuild/astra"
REPORT = ASTRA / "physics.json"
ROUTES = ASTRA / "terrain.json"
SURVEY = ROOT / "data/osm/siming.json"
PARTS = {
    "campus-relief": "山体",
    "wulao-ridge": "五老峰",
    "land": "思明及海韵 · 地坪",
    "furong-floor": "vault",
}
UP = Vector((0, 1, 0))
DOWN = -UP


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def geometry(name):
    """Bake the complete object and parent transform, then rotate ENU to Y-up."""
    obj = bpy.context.scene.objects[PARTS[name]]
    mesh = obj.data
    require(obj.type == "MESH" and not obj.modifiers, f"Expected final mesh {name}")
    verts = np.empty(3 * len(mesh.vertices), np.float32)
    mesh.vertices.foreach_get("co", verts)
    transform = np.asarray(obj.matrix_world)
    p = (
        np.einsum("ij,nj->ni", transform[:3, :3], verts.reshape(-1, 3))
        + transform[:3, 3]
    )
    if name == "furong-floor":
        # The other faces of vault are the lining. Only the horizontal deck
        # belongs in the terrain, so keep its top and close the underside.
        floor = [f for f in mesh.polygons if f.normal.z > 0.99999]
        require(
            len(floor) == 1 and len(floor[0].vertices) == 4, "Unexpected vault deck"
        )
        top = p[list(floor[0].vertices)]
        require(
            np.max(np.abs(top[:, 2] - 0.012)) < 0.001, "Unexpected Furong deck height"
        )
        p = np.vstack([top, top - [0, 0, 0.18]])
        faces = [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6)]
        for j in range(4):
            k = (j + 1) % 4
            faces.extend([(j, j + 4, k), (k, j + 4, k + 4)])
        tri = np.asarray(faces, dtype="<u4")
    elif name == "land":
        # Older site files have inward skirt winding. Normalize the copied
        # faces, retaining all measured vertices and the original datablock.
        bm = bmesh.new()
        try:
            bm.from_mesh(mesh)
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            tri = np.asarray(
                [[v.vert.index for v in face] for face in bm.calc_loop_triangles()],
                dtype="<u4",
            )
        finally:
            bm.free()
    else:
        mesh.calc_loop_triangles()
        indices = np.empty(3 * len(mesh.loop_triangles), dtype="<i4")
        mesh.loop_triangles.foreach_get("vertices", indices)
        tri = indices.reshape(-1, 3).astype("<u4")
    return (p[:, [0, 2, 1]] * [1, 1, -1]).astype("<f4"), tri


def export(path, digest):
    """Preserve shared indices, with no visual attributes or normal seams."""
    doc = {
        "asset": {
            "version": "2.0",
            "generator": "Siming static collision",
            "copyright": "© OpenStreetMap contributors (ODbL), Mapzen terrain tiles (USGS and NOAA)",
        },
        "scene": 0,
        "scenes": [
            {
                "nodes": list(range(len(PARTS))),
                "extras": {
                    "sourceSHA256": digest,
                    "units": "metres",
                    "axes": "east,up,south",
                },
            }
        ],
        "nodes": [],
        "meshes": [],
        "accessors": [],
        "bufferViews": [],
    }
    buf = bytearray()

    def add(data, positions):
        view = len(doc["bufferViews"])
        doc["bufferViews"].append(
            {
                "buffer": 0,
                "target": 34962 if positions else 34963,
                "byteOffset": len(buf),
                "byteLength": data.nbytes,
            }
        )
        item = {
            "bufferView": view,
            "componentType": 5126 if positions else 5125,
            "count": len(data) if positions else data.size,
            "type": "VEC3" if positions else "SCALAR",
        }
        if positions:
            item.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        doc["accessors"].append(item)
        buf.extend(data.tobytes())
        return len(doc["accessors"]) - 1

    for name, source in PARTS.items():
        verts, tri = geometry(name)
        primitive = {
            "attributes": {"POSITION": add(verts, True)},
            "indices": add(tri, False),
            "mode": 4,
        }
        doc["nodes"].append(
            {
                "name": name,
                "mesh": len(doc["meshes"]),
                "extras": {
                    "sourceObject": source,
                    "collisionShape": "trimesh",
                    "static": True,
                },
            }
        )
        doc["meshes"].append({"name": name, "primitives": [primitive]})
    doc["buffers"] = [{"byteLength": len(buf)}]
    schema = json.dumps(
        doc, ensure_ascii=False, allow_nan=False, separators=(",", ":")
    ).encode()
    schema += b" " * (-len(schema) % 4)
    path.write_bytes(
        struct.pack(
            "<4sIII4s", b"glTF", 2, 28 + len(schema) + len(buf), len(schema), b"JSON"
        )
        + schema
        + struct.pack("<I4s", len(buf), b"BIN\0")
        + buf
    )


def load(path, digest):
    """Read the actual .glb bytes back, independent of Blender's mesh data."""
    raw = path.read_bytes()
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", raw)
    require(
        (magic, version, size, kind) == (b"glTF", 2, len(raw), b"JSON"),
        "Invalid GLB header",
    )
    doc = json.loads(raw[20 : 20 + length])
    length2, kind = struct.unpack_from("<I4s", raw, 20 + length)
    blob = memoryview(raw)[28 + length :]
    require(
        kind == b"BIN\0" and length2 == len(blob) == doc["buffers"][0]["byteLength"],
        "Invalid GLB buffer",
    )
    scene = doc["scenes"][doc["scene"]]
    require(
        scene["extras"]["sourceSHA256"] == digest
        and scene["nodes"] == list(range(len(PARTS))),
        "Wrong source or scene",
    )

    def read(index, positions):
        a = doc["accessors"][index]
        v = doc["bufferViews"][a["bufferView"]]
        fmt = (5126, "VEC3") if positions else (5125, "SCALAR")
        require(
            (a["componentType"], a["type"]) == fmt
            and v["buffer"] == 0
            and "byteStride" not in v,
            "Unexpected collision layout",
        )
        count = a["count"] * (3 if positions else 1)
        require(
            count * 4 == v["byteLength"] and a.get("byteOffset", 0) == 0,
            "Invalid accessor range",
        )
        return np.frombuffer(
            blob,
            dtype="<f4" if positions else "<u4",
            count=count,
            offset=v["byteOffset"],
        ).reshape(-1, 3)

    for k, name in enumerate(PARTS):
        node = doc["nodes"][k]
        require(
            node["name"] == name
            and not {
                "matrix",
                "rotation",
                "translation",
                "scale",
                "children",
            }.intersection(node),
            "Expected world-space mesh",
        )
        (primitive,) = doc["meshes"][node["mesh"]]["primitives"]
        require(primitive["mode"] == 4, "Expected triangles")
        yield (
            name,
            read(primitive["attributes"]["POSITION"], True),
            read(primitive["indices"], False),
        )


def inspect(name, points, faces):
    """Check watertightness and orientation on the indexed GLB, without welding."""
    n = len(points)
    require(
        np.isfinite(points).all() and faces.max() < n and np.unique(faces).size == n,
        f"Bad positions or indices in {name}",
    )
    edges = faces.astype(np.int64)
    following = edges[:, [1, 2, 0]]
    forward = np.sort((edges * n + following).ravel())
    reverse = np.sort((following * n + edges).ravel())
    require(
        np.array_equal(forward, reverse) and np.all(np.diff(forward) > 0),
        f"Open or folded edge in {name}",
    )
    euler = n - forward.size // 2 + len(faces)
    require(
        euler == (-2 if name == "campus-relief" else 2),
        f"Unexpected topology in {name}",
    )
    a, b, c = (points.astype(np.float64)[faces]).transpose(1, 0, 2)
    cross = np.cross(b - a, c - a)
    volume = np.sum(a * cross) / 6
    require(
        np.all(np.sum(cross**2, axis=1) > 0) and volume > 0,
        f"Inverted or degenerate collider {name}",
    )
    return {
        "sourceObject": PARTS[name],
        "vertices": n,
        "triangles": len(faces),
        "watertight": True,
        "euler": euler,
        "signedVolume_m3": round(float(volume), 3),
    }


def nearest(trees, origin, direction, max_distance=10000):
    best = None
    for name, tree in trees.items():
        hit, normal, _, distance = tree.ray_cast(origin, direction, max_distance)
        if hit is not None and distance < max_distance:
            best = (name, hit, normal, distance)
            max_distance = distance
    return best


def tunnel(trees, key, path):
    """Probe both sides and the axis, plus rays along each entire road segment."""
    furong = key == 151338217
    ceiling = []
    axis = []
    offsets = []
    widths = []
    samples = 0
    longitudinal = 0
    for a, b in itertools.pairwise(path):
        delta = b - a
        distance = delta.length
        side = Vector((-delta.z, 0, delta.x)).normalized()
        for offset in (-3.5, 0, 3.5):
            start = a + side * offset
            for height in (0.25, 1.65, 2.4):
                require(
                    nearest(trees, start + UP * height, delta.normalized(), distance)
                    is None,
                    f"Blocked longitudinal ray {key}",
                )
                longitudinal += 1
            for i in range(math.ceil(distance) + 1):
                pos = start.lerp(b + side * offset, i / math.ceil(distance))
                interior = min((pos - path[k]).length for k in (0, -1)) > 7
                ground = nearest(trees, pos + UP * 0.55, DOWN)
                require(
                    ground and ground[2].y > 0.90 and abs(ground[1].y - pos.y) < 0.22,
                    f"Floor lost in {key} at {pos}",
                )
                if interior and furong:
                    require(
                        ground[0] == "furong-floor"
                        and abs(ground[1].y - 0.012) < 0.001,
                        "Missed Furong floor",
                    )
                offsets.append(ground[1].y - pos.y)
                above = nearest(trees, ground[1] + UP * 0.05, UP)
                if above:
                    height = above[3] + 0.05
                    limit = 4.5 if not offset else (2.9 if furong else 4)
                    require(
                        above[2].y < 0 and height >= limit,
                        f"Headroom failure in {key} at {pos}",
                    )
                    ceiling.append(height)
                    if not offset:
                        axis.append(height)
                if interior:
                    require(
                        above and above[0] == "campus-relief", f"Missing roof {key}"
                    )
                    if not offset:
                        for sign in (-1, 1):
                            wall = nearest(trees, pos + UP * 1.65, side * sign, 6)
                            require(wall and wall[3] > 3.5, f"Bad wall clearance {key}")
                            widths.append(wall[3])
                samples += 1
    return {
        "way": key,
        "length_m": round(sum((a - b).length for a, b in itertools.pairwise(path)), 3),
        "planLength_m": round(
            sum(math.hypot(a.x - b.x, a.z - b.z) for a, b in itertools.pairwise(path)),
            3,
        ),
        "stationsAcrossThreeLines": samples,
        "maxSampleSpacing_m": 1,
        "longitudinalRays": longitudinal,
        "testedOffsets_m": [-3.5, 0, 3.5],
        "axisAndShoulderMinHeadroom_m": round(min(ceiling), 3),
        "axisMinHeadroom_m": round(min(axis), 3),
        "minLateralClearance_m": round(min(widths), 3),
        "floorMinusRouteRange_m": [round(min(offsets), 4), round(max(offsets), 4)],
    }


def crossing(trees, paths):
    """Locate the plan intersection and probe from within each level."""
    a, b = paths[151338217]
    for c, d in itertools.pairwise(paths[152575078]):
        matrix = np.array([[b.x - a.x, c.x - d.x], [b.z - a.z, c.z - d.z]])
        if abs(np.linalg.det(matrix)) < 1e-8:
            continue
        s, t = np.linalg.solve(matrix, [c.x - a.x, c.z - a.z])
        if not (0 < s < 1 and 0 < t < 1):
            continue
        lower, upper = a.lerp(b, s), c.lerp(d, t)
        levels = []
        for point in (lower, upper):
            origin = point + UP * 1.65
            floor = nearest(trees, origin, DOWN)
            roof = nearest(trees, origin, UP)
            require(
                floor and roof and roof[1].y - floor[1].y > 4.5,
                "Blocked tunnel crossing",
            )
            levels.append([round(floor[1].y, 4), round(roof[1].y, 4)])
        divider = levels[1][0] - levels[0][1]
        require(divider > 0, "No solid between tunnel levels")
        return {
            "planXZ_m": [round(lower.x, 4), round(lower.z, 4)],
            "furongFloorRoofY_m": levels[0],
            "lingyunFloorRoofY_m": levels[1],
            "solidSeparation_m": round(divider, 4),
        }
    raise ValueError("Tunnel centrelines no longer cross")


def verify(path, digest):
    trees = {}
    stats = {}
    for name, points, faces in load(path, digest):
        source, tri = geometry(name)
        require(
            np.array_equal(points, source) and np.array_equal(faces, tri),
            f"GLB differs from {PARTS[name]}",
        )
        stats[name] = inspect(name, points, faces)
        trees[name] = BVHTree.FromPolygons(
            points.tolist(), faces.tolist(), all_triangles=True
        )
    osm = json.loads(SURVEY.read_bytes())
    routes = json.loads(ROUTES.read_bytes())
    roads = {key: p for key, _, _, p in osm["roads"]}
    passages = []
    paths = {}
    for row in routes["tunnels"]:
        key = row["way"]
        points = [Vector((x, z, -y)) for x, y, z in row["centerline_ENU_m"]]
        require(
            len(points) == len(roads[key])
            and all(
                math.hypot(p.x - x, p.z - z) < 0.001
                for p, (x, z) in zip(points, roads[key])
            ),
            f"OSM centreline mismatch {key}",
        )
        passages.append(tunnel(trees, key, points))
        paths[key] = points
    require({r["way"] for r in passages} == {151338217, 152575078}, "Missing tunnel")
    landings = {}
    for label, expected, x, z in [
        ("west", "land", -980, -250),
        ("east", "land", 1020, 300),
        ("ridge", "wulao-ridge", -849, -974),
        ("reservoir", "campus-relief", -42, -403),
        ("dongyuan", "campus-relief", -393, -225),
    ]:
        hit = nearest(trees, Vector((x, 400, z)), DOWN)
        require(hit and hit[0] == expected and hit[2].y > 0, f"Missing landing {label}")
        landings[label] = {
            "mesh": expected,
            "positionXYZ_m": [x, round(hit[1].y, 4), z],
        }
    matches = all(
        stats["campus-relief"][field] == routes[field]
        for field in ("vertices", "triangles")
    )
    if matches and "sportsGround" in routes:
        require(
            abs(
                landings["dongyuan"]["positionXYZ_m"][1]
                - routes["sportsGround"]["maximum_m"]
            )
            < 0.001,
            "Unexpected Dongyuan grade",
        )
    return {
        "sourceSHA256": digest,
        "glbSHA256": sha(path),
        "terrainReportSHA256": sha(ROUTES),
        "terrainMeshCountsMatchReport": matches,
        "osmSHA256": sha(SURVEY),
        "source": str(SOURCE.relative_to(ROOT)),
        "glb": str(OUTPUT.relative_to(ROOT)),
        "bytes": path.stat().st_size,
        "coordinates": "Blender (east,north,up) to glTF and Three.js (east,up,south), metres. Identity node transforms.",
        "scope": "Static concave triangle meshes for terrain only. Use each part independently. Furong slab extends 0.18 m beneath its existing top. The land skirt winding is normalized in memory. Ray tests read the GLB. Water, vegetation, buildings, road furniture and visible tunnel linings are excluded.",
        "meshes": stats,
        "triangles": sum(s["triangles"] for s in stats.values()),
        "tunnels": passages,
        "crossing": crossing(trees, paths),
        "landings": landings,
    }


def main():
    require(
        bpy.app.background and Path(bpy.data.filepath).resolve() == SOURCE,
        "Open models/xmu-sandbox.blend in Blender background mode",
    )
    digest = sha(SOURCE)
    check = "--check" in sys.argv
    with TemporaryDirectory(dir=SOURCE.parent) as folder:
        path = OUTPUT if check else Path(folder) / OUTPUT.name
        if not check:
            export(path, digest)
        result = verify(path, digest)
        require(sha(SOURCE) == digest, "Sandbox changed during export")
        saved = (
            json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2) + "\n"
        ).encode()
        if check:
            require(REPORT.read_bytes() == saved, "Stale physics report")
        else:
            path.replace(OUTPUT)
            REPORT.write_bytes(saved)
    print("COLLISION", result)


if __name__ == "__main__":
    main()
