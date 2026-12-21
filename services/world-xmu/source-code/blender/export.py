"""Export *from the saved Blender file* as glTF 2.0, EXT_mesh_gpu_instancing.
The point attributes that drive Blender's instance nodes are preserved rather
than realizing and writing out millions of duplicate triangles.
"""

from pathlib import Path
from mathutils import Euler, Vector
import bpy, math, json, struct, hashlib
from array import array
from collections import defaultdict, Counter

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
bpy.context.view_layer.update()
assert bpy.data.filepath and scene["plan_version"] == 1
extension = "EXT_mesh_gpu_instancing"
doc = {
    "asset": {
        "version": "2.0",
        "generator": "Blender "
        + bpy.app.version_string
        + " / Siming architectural export",
        "copyright": "Map data © OpenStreetMap contributors, ODbL",
    },
    "extensionsUsed": [extension],
    "extensionsRequired": [extension],
    "scenes": [{"nodes": []}],
    "scene": 0,
    "nodes": [],
    "meshes": [],
    "accessors": [],
    "bufferViews": [],
}
binary = bytearray()


def accessor(data, size, bounds=False):
    assert len(data) % size == 0 and len(data)
    idx = len(doc["accessors"])
    raw = array("f", data).tobytes()
    assert all(math.isfinite(n) for n in data)
    doc["bufferViews"].append(
        {"buffer": 0, "byteOffset": len(binary), "byteLength": len(raw)}
    )
    binary.extend(raw)
    meta = {
        "bufferView": idx,
        "componentType": 5126,
        "type": "VEC" + str(size),
        "count": len(data) // size,
    }
    if bounds:
        for name, fn in [("min", min), ("max", max)]:
            meta[name] = [fn(data[i::size]) for i in range(size)]
    doc["accessors"].append(meta)
    return idx


def xyz(v):
    return (v[0], v[2], -v[1])


def make_mesh(mesh, kind):
    mesh.calc_loop_triangles()
    tint = mesh.color_attributes.get("Tint")
    peak = max([1.0] + [max(v.color[:3]) for v in tint.data]) if tint else 1.0
    pos = []
    norm = []
    rgb = []
    for tri in mesh.loop_triangles:
        if tri.area < 1e-12:
            continue
        for i in tri.vertices:
            v = mesh.vertices[i]
            pos.extend(xyz(v.co))
            norm.extend(xyz(v.normal if tri.use_smooth else tri.normal))
            if tint:
                rgb.extend(c / peak for c in tint.data[i].color[:3])
    attrs = {"POSITION": accessor(pos, 3, True), "NORMAL": accessor(norm, 3)}
    if tint:
        attrs["COLOR_0"] = accessor(rgb, 3)
    idx = len(doc["meshes"])
    doc["meshes"].append({"name": kind, "primitives": [{"attributes": attrs}]})
    return idx, peak, len(pos) // 9


batches = defaultdict(list)
modules = {}
lots = defaultdict(Counter)
body_names = set()
for obj in scene.objects:
    if not obj.parent or "lot" not in obj.parent:
        continue
    lot = obj.parent["lot"]
    matrix = obj.matrix_world
    loc, orient, dim = matrix.decompose()
    finish = obj["finish"]
    if obj.get("body"):
        kind = lot if not finish else finish
        modules[kind] = make_mesh(obj.data, kind)
        rows = [(loc, orient, dim, obj.color)]
        if not finish:
            body_names.add(lot)
    else:
        ref = obj["module"]
        kind = ref["part_type"]
        if kind not in modules:
            modules[kind] = make_mesh(ref.data, kind)
        pts = obj.data
        size = pts.attributes["size"].data
        angles = pts.attributes["angles"].data
        paint = pts.color_attributes["paint"].data
        rows = (
            (
                matrix @ p.co,
                orient @ Euler(angles[i].vector, "XYZ").to_quaternion(),
                dim * size[i].vector,
                paint[i].color,
            )
            for i, p in enumerate(pts.vertices)
        )
    for center, rot, scale, color in rows:
        key = (kind, finish, math.floor(center.x / 220), math.floor(-center.y / 220))
        batches[key].append(
            (
                xyz(center),
                (rot.x, rot.z, -rot.y, rot.w),
                (scale.x, scale.z, scale.y),
                tuple(color[:3]),
            )
        )
        lots[lot][kind] += 1
triangles = 0
for (kind, finish, ix, iz), parts in sorted(batches.items()):
    idx, peak, tris = modules[kind]
    triangles += tris * len(parts)
    attrs = {}
    for i, key in enumerate(("TRANSLATION", "ROTATION", "SCALE", "_COLOR_0")):
        # Round world positions to the nearest millimetre and collapse near-identical transforms.
        values = [
            round(c, 3) if i == 0 else round(c, 6) if i in (1, 2) else c * peak
            for p in parts
            for c in p[i]
        ]
        attrs[key] = accessor(values, 4 if i == 1 else 3, i == 0)
    doc["scenes"][0]["nodes"].append(len(doc["nodes"]))
    doc["nodes"].append(
        {
            "name": f"{kind} {ix} {iz} {finish}",
            "mesh": idx,
            "extras": {"finish": finish, "kind": kind},
            "extensions": {extension: {"attributes": attrs}},
        }
    )
doc["buffers"] = [{"byteLength": len(binary)}]
js = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode()
js += b" " * ((-len(js)) % 4)
data = (
    struct.pack("<4sII", b"glTF", 2, len(js) + len(binary) + 28)
    + struct.pack("<I4s", len(js), b"JSON")
    + js
    + struct.pack("<I4s", len(binary), b"BIN\x00")
    + binary
)
out = root / "source-code/frontend-web-ux/public/assets/siming.glb"
out.write_bytes(data)
osm = json.loads(scene["osm_ids"])
entries = {}
for col in bpy.data.collections["建筑 · Siming"].children:
    anchor = next(o for o in col.objects if "lot" in o)
    lot = anchor["lot"]
    entries[lot] = {
        "collection": col.name,
        "origin": list(anchor.location),
        "parts": sum(lots[lot].values()),
        "shell": lot in body_names,
        "source_id":anchor.get("source_id"),
        "footprint_source":anchor["footprint_source"],
        "facade_source":anchor["facade_source"],
        "landmark":anchor.get("landmark"),
        "height_source":anchor.get("height_source"),
    }
mapping = {str(n): next((k for k in entries if k.endswith(str(n))), None) for n in osm}
mapping["451482426"] = "海韵教学实验楼 · 1"
mapping.update(json.loads(scene["passages"]))
assert len(set(mapping.values()))==len(mapping)
assert all(entries[k]["source_id"]==n for n,k in mapping.items())
assert all(k in entries for k in mapping.values()), [
    n for n, k in mapping.items() if k not in entries
]
summary = {
    "blender": bpy.app.version_string,
    "master": Path(bpy.data.filepath).name,
    "whiteLayoutSHA256":scene["white_layout"],
    "referenceCameras":scene["reference_cameras"],
    "sourceSHA256":scene["raw_survey"],
    "blendSHA256": hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest(),
    "glbSHA256": hashlib.sha256(data).hexdigest(),
    "glb": str(out.relative_to(root)),
    "osmFootprints": len(mapping),
    "extrudedShells": len(body_names),
    "lots": len(lots),
    "instances": sum(len(rows) for rows in batches.values()),
    "triangles": triangles,
    "drawGroups": len(batches),
    "geometryModules": len(modules),
}
print(summary)
(root / "models/manifest.json").write_text(
    json.dumps(
        {**summary, "mapping": mapping, "entries": entries},
        ensure_ascii=False,
        indent=2,
    )
    + "\n"
)
