"""Read the saved city-sandbox-astra solids in Blender before packing the game.

Use original ring topology with measured vertices from the reopened mesh. Match
by ENU rather than assuming that BMesh preserved vertex order. The reserved
solids remain placeholders in this file for parcel rejection and collision
tests, and are replaced by the same hand-built landmarks in both renderers.
"""

import hashlib
import json
from pathlib import Path
import sys

import bpy


def main(folder):
    scene = bpy.context.scene
    assert bpy.app.background and bpy.data.filepath
    assert scene["axis"] == "X east / Y north / Z up" and scene.unit_settings.scale_length == 1
    data = json.loads((folder / "blocks.json").read_bytes())
    assert data["meta"] == json.loads(scene["source_meta"])
    raw = (folder / "reviewed-v2.geojson").read_bytes()
    assert data["meta"]["source_sha256"] == hashlib.sha256(raw).hexdigest()
    props = {r["id"]: r["properties"] for r in json.loads(raw)["features"]}
    reserve = set(json.loads(scene["reserved_source_ids"]))
    meshes = {o["source_id"]: o for o in scene.objects if "source_id" in o}
    records = []
    assert not reserve.intersection(meshes)
    assert set(meshes).union(reserve) == set(props)
    for row in data["buildings"]:
        key = row["id"]
        pts = row["p"]
        height = row["h"]
        if key not in reserve:
            obj = meshes[key]
            roof = [obj.matrix_world @ v.co for v in obj.data.vertices if v.co.z > row["z"] + 0.001]
            assert len(roof) == len(pts)
            assert abs(obj.location.z - row["ground_m"]) < 0.005
            height = max(v.z for v in roof) - obj.location.z
            assert abs(height - row["h"]) < 0.005
            # Centimetre-scale identity is tighter than the 25 cm game mesh.
            lookup = {(round(v.x, 2), round(v.y, 2)): v for v in roof}
            assert len(lookup) == len(pts) and all(tuple(p) in lookup for p in pts), key
            pts = [(round(lookup[x, y].x, 2), round(lookup[x, y].y, 2)) for x, y in pts]
        rings = [[(pts[i][0], -pts[i][1]) for i in indices] for indices in row["r"]]
        records.append((props[key]["style"], round(height * 2), row["name"], rings))
    result = dict(
        city="suzhou",
        source=data["meta"]["source_sha256"],
        meshes=len(meshes),
        reserved=len(reserve),
        records=records,
    )
    with (folder / "web-blocks.json").open("x") as out:
        json.dump(result, out, ensure_ascii=False, separators=(",", ":"))
    print("READBACK", len(meshes), "meshes", len(reserve), "landmark reservations")


if __name__ == "__main__":
    main(Path(sys.argv[sys.argv.index("--") + 1]))
