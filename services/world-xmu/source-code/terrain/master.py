"""Extract building memberships in the GLB instance order. Run in the original Blender master."""

from collections import defaultdict
from pathlib import Path
import bpy
import hashlib
import json
import math
import struct
import sys

service = Path(__file__).resolve().parents[2]
manifest = json.loads((service / "models/manifest.json").read_text())
glb = (service / manifest["glb"]).read_bytes()
assert hashlib.sha256(glb).hexdigest() == manifest["glbSHA256"]
meta = json.loads(glb[20 : 20 + int.from_bytes(glb[12:16], "little")])
start = int.from_bytes(glb[12:16], "little") + 28
batches = defaultdict(list)
bpy.context.view_layer.update()
for obj in bpy.context.scene.objects:
    if not obj.parent or "lot" not in obj.parent:
        continue
    lot = obj.parent["lot"]
    finish = obj["finish"]
    matrix = obj.matrix_world
    if obj.get("body"):
        kind = finish or lot
        centres = [matrix.translation]
    else:
        kind = obj["module"]["part_type"]
        centres = (matrix @ v.co for v in obj.data.vertices)
    for p in centres:
        key = (kind, finish, math.floor(p.x / 220), math.floor(-p.y / 220))
        batches[key].append((lot, (p.x, p.z, -p.y)))

# The loaded model is the authority. Refuse to shift a single window if the
# indexing differs from the actual exported GLB, even for equal-sized groups.
assert len(meta["nodes"]) == len(batches)
groups = []
for i, (key, parts) in enumerate(sorted(batches.items())):
    node = meta["nodes"][i]
    kind, finish, ix, iz = key
    assert node["name"] == f"{kind} {ix} {iz} {finish}"
    acc = meta["accessors"][
        node["extensions"]["EXT_mesh_gpu_instancing"]["attributes"]["TRANSLATION"]
    ]
    assert len(parts) == acc["count"]
    off = meta["bufferViews"][acc["bufferView"]]["byteOffset"] + start
    for j, (lot, p) in enumerate(parts):
        ref = struct.unpack_from("<fff", glb, off + 12 * j)
        assert max(abs(x - y) for x, y in zip(ref, p)) < 0.0011, (lot, j, ref, p)
    groups.append(parts)
Path(sys.argv[-1]).write_text(json.dumps(groups, ensure_ascii=False))
print("Verified GLB", len(groups), sum(map(len, groups)), manifest["glbSHA256"])
