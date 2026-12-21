"""Verify the actual GLB vertex/index buffers against the OSM survey and ground datum.

Independent of Blender and the export scripts. Supports the uncompressed, flat,
translation-only scene emitted for campus-white.glb. Requires Python 3.10+.
"""

import argparse
import hashlib
import json
import math
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GLB = ROOT / "source-code/frontend-web-ux/public/assets/campus-white.glb"
SURVEY = ROOT / "data/osm/siming.json"
GROUND = ROOT / "artifacts/rebuild/ground.json"
REPORT = ROOT / "data/osm/white-check.json"
TOLERANCE = 0.001  # metres, permits normal float32 rounding


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load_glb(raw):
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", raw)
    require(
        (magic, version, size, kind) == (b"glTF", 2, len(raw), b"JSON"),
        "Invalid GLB header",
    )
    model = json.loads(raw[20 : 20 + length])
    count, kind = struct.unpack_from("<I4s", raw, 20 + length)
    buffer = memoryview(raw)[28 + length :]
    require(kind == b"BIN\x00" and count == len(buffer), "Missing GLB binary chunk")
    return model, buffer


def read(model, buffer, index):
    accessor = model["accessors"][index]
    view = model["bufferViews"][accessor["bufferView"]]
    fmt = {("SCALAR", 5123): "<H", ("SCALAR", 5125): "<I", ("VEC3", 5126): "<3f"}
    record = struct.Struct(fmt[accessor["type"], accessor["componentType"]])
    offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    stride = view.get("byteStride", record.size)
    require(
        view["buffer"] == 0 and "sparse" not in accessor, "Unsupported buffer layout"
    )
    require(
        offset + stride * (accessor["count"] - 1) + record.size
        <= view.get("byteOffset", 0) + view["byteLength"],
        "Accessor outside buffer view",
    )
    return [
        record.unpack_from(buffer, offset + i * stride)
        for i in range(accessor["count"])
    ]


def verify_mesh(model, buffer, node, height, polygon, datum):
    # Refer each split vertex back to its OSM boundary index and floor level.
    # A sharp-edged face has its own normals, so one point may occur many times.
    mesh = model["meshes"][node["mesh"]]
    require(len(mesh["primitives"]) == 1, "Expected one shell")
    primitive = mesh["primitives"][0]
    require(primitive.get("mode", 4) == 4, "Expected triangles")
    points = read(model, buffer, primitive["attributes"]["POSITION"])
    indices = [item[0] for item in read(model, buffer, primitive["indices"])]
    n = len(polygon)
    require(len(indices) == 3 * (4 * n - 4), "Wrong triangle count")
    require(set(indices) == set(range(len(points))), "Missing or invalid index")
    lookup = {tuple(p): i for i, p in enumerate(polygon)}
    tx, ty, tz = node.get("translation", [0, 0, 0])
    labels, horizontal, vertical = [], 0, 0
    for x, y, z in points:
        x, y, z = x + tx, y + ty, z + tz
        require(all(map(math.isfinite, (x, y, z))), "Non-finite position")
        i = lookup.get((round(x, 1), round(z, 1)))
        require(i is not None, f"Unexpected footprint vertex {(x, z)}")
        level = int(y > datum + height / 2)
        horizontal = max(horizontal, math.dist((x, z), polygon[i]))
        vertical = max(vertical, abs(y - (datum + level * height)))
        labels.append(i + level * n)
    require(
        horizontal <= TOLERANCE and vertical <= TOLERANCE, "Vertex outside tolerance"
    )
    require(set(labels) == set(range(2 * n)), "Missing ground or roof corner")

    # Check face winding, horizontal cap areas and watertight directed edges.
    edges, sides = Counter(), Counter()
    cap_count, cap_area = [0, 0], [0.0, 0.0]
    for k in range(0, len(indices), 3):
        a, b, c = (labels[i] for i in indices[k : k + 3])
        require(len({a, b, c}) == 3, "Degenerate triangle")
        edges.update(((a, b), (b, c), (c, a)))
        if a // n == b // n == c // n:
            face = a // n
            (x, z), (u, v), (p, q) = (points[i][::2] for i in indices[k : k + 3])
            normal_y = (v - z) * (p - x) - (u - x) * (q - z)
            require(normal_y * (2 * face - 1) > 0, "Inverted or flat cap")
            cap_area[face] += abs(normal_y) / 2
            cap_count[face] += 1
        else:
            sides[frozenset((a % n, b % n, c % n))] += 1
    expected = {frozenset((i, (i + 1) % n)): 2 for i in range(n)}
    require(sides == expected, "Wall triangles do not follow the OSM perimeter")
    require(
        all(v == 1 and edges[b, a] == 1 for (a, b), v in edges.items()),
        "Open or duplicate edge",
    )
    require(cap_count == [n - 2, n - 2], "Unexpected cap topology")
    area = (
        abs(
            sum(
                x * v - z * u
                for (x, z), (u, v) in zip(polygon, polygon[1:] + polygon[:1])
            )
        )
        / 2
    )
    error = max(abs(value - area) for value in cap_area)
    require(error <= max(0.001, area * 1e-5), "Cap area mismatch")
    ys = [p[1] for p in points]
    height_error = abs(max(ys) - min(ys) - height)
    require(height_error <= TOLERANCE, "Height outside tolerance")
    return {
        "footprintVertices": n,
        "triangles": len(indices) // 3,
        "maxHorizontalErrorM": horizontal,
        "maxVerticalErrorM": vertical,
        "heightErrorM": height_error,
        "maxCapAreaErrorM2": error,
    }


def verify():
    inputs = {p: p.read_bytes() for p in (GLB, SURVEY, GROUND)}
    hashes = {
        str(p.relative_to(ROOT)): hashlib.sha256(raw).hexdigest()
        for p, raw in inputs.items()
    }
    model, buffer = load_glb(inputs[GLB])
    survey = json.loads(inputs[SURVEY])
    ground = json.loads(inputs[GROUND])["datum"]
    scene = model["scenes"][model["scene"]]
    require(
        scene["extras"]["osm_sha256"] == hashes[str(SURVEY.relative_to(ROOT))],
        "Stale survey hash",
    )
    require(model["asset"]["copyright"] == survey["license"], "Missing OSM attribution")
    require(
        sorted(scene["nodes"]) == list(range(len(model["nodes"]))),
        "Expected flat scene",
    )
    expected = {str(n): (h, p) for n, h, p in survey["buildings"]}
    require(
        len(expected) == len(survey["buildings"]) and ground.keys() == expected.keys(),
        "Mismatched input IDs",
    )
    results, site = {}, []
    for node in model["nodes"]:
        meta = node.get("extras", {})
        key = meta.get("osm_id")
        if key is None:
            require(not node["name"].startswith("osm-"), "OSM node without id")
            site.append(node["name"])
            continue
        require(
            key in expected and key not in results and node["name"] == "osm-" + key,
            f"Unexpected or repeated {key}",
        )
        require(
            not set(node).intersection({"matrix", "rotation", "scale", "children"}),
            f"Unsupported transform {key}",
        )
        h, p = expected[key]
        require(
            meta["height_m"] == h
            and meta["height_source"] == survey["heightSources"][key],
            f"Height metadata mismatch {key}",
        )
        try:
            results[key] = verify_mesh(model, buffer, node, h, p, ground[key])
        except ValueError as exc:
            raise ValueError(f"OSM way {key}: {exc}") from exc
    require(results.keys() == expected.keys(), "Missing OSM building objects")
    return {
        "sha256": hashes,
        "license": survey["license"],
        "toleranceM": TOLERANCE,
        "verifiedBuildings": len(results),
        "otherSceneNodes": site,
        "footprintVertices": sum(v["footprintVertices"] for v in results.values()),
        "buildingTriangles": sum(v["triangles"] for v in results.values()),
        "maximumErrors": {
            k: round(max(v[k] for v in results.values()), 9)
            for k in (
                "maxHorizontalErrorM",
                "maxVerticalErrorM",
                "heightErrorM",
                "maxCapAreaErrorM2",
            )
        },
        "trianglesByWay": {key: value["triangles"] for key, value in results.items()},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="compare with the saved report, without writing",
    )
    args = parser.parse_args()
    result = verify()
    report = (
        json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    ).encode()
    if args.check:
        require(REPORT.read_bytes() == report, "Regenerate the report for this GLB")
    else:
        REPORT.write_bytes(report)
    print({k: v for k, v in result.items() if k not in ("sha256", "trianglesByWay")})
