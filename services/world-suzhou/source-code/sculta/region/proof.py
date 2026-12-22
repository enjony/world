"""Reopen the assembled project, verify the ENU gate and render the built views.

Use Blender in background mode. Only the output folder is written. Culling
is a transient render optimisation and is never saved into the source file.
"""

from collections import Counter
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def inspect(scene):
    assert scene.get("city") == "suzhou"
    assert scene.unit_settings.scale_length == 1
    meshes = [o for o in scene.objects if o.type == "MESH"]
    cameras = [o for o in scene.objects if o.type == "CAMERA"]
    assert len(cameras) == 19
    layers = Counter(o.get("layer", "mapped") for o in meshes)
    assert layers["mapped"] == 36489 and layers["surface"] == 1200
    assert layers["landmarks"] == 13 and layers["planting"] == 1
    for obj in meshes:
        if obj.get("layer") == "surface":
            assert not obj.visible_shadow and not obj.visible_diffuse
        else:
            assert obj.visible_shadow and obj.visible_diffuse, obj.name
    gate = next(o for o in meshes if o.get("landmark") == "orient")
    survey = Path(__file__).resolve().parents[3] / "data/survey/orient.json"
    geo = json.loads(survey.read_text())
    angle = geo["azimuth"]
    east, south = geo["origin"]
    across = Vector((math.cos(angle), -math.sin(angle), 0))
    inland = Vector((-math.sin(angle), -math.cos(angle), 0))
    up = Vector((0, 0, 1))
    tree = BVHTree.FromObject(gate, bpy.context.evaluated_depsgraph_get())
    inverse = gate.matrix_world.inverted()

    def hit(u, y, v, direction, limit=400):
        p = Vector((east, -south, y)) + u * across + v * inland
        q = tree.ray_cast(inverse @ p, inverse.to_3x3() @ direction, limit)[0]
        return gate.matrix_world @ q if q is not None else None

    measured = {}
    for label, v, target in (("lake", -75, inland), ("city", 64, -inland)):
        widths = []
        for y, half in geo["opening"]:
            if y not in (55, 90, 150, 200, 230):
                continue
            edges = []
            for sign in (-1, 1):
                lo, hi = 0, 52
                assert hit(0, y, v, target, 142) is None
                assert hit(sign * hi, y, v, target, 142) is not None
                for _ in range(15):
                    mid = (lo + hi) / 2
                    if hit(sign * mid, y, v, target, 142) is None:
                        lo = mid
                    else:
                        hi = mid
                assert abs(hi - half) < 1.25, (label, y, hi, half)
                edges.append(hi)
            widths.append([y, round(sum(edges), 2), round(half * 2, 2)])
        measured[label] = widths
    arch = hit(0, 1.6, -24.2, up).z
    bridge = hit(0, 1.6, 38, up).z
    top = max((gate.matrix_world @ Vector(p)).z for p in gate.bound_box)
    assert abs(arch - 238.3) < 0.1 and abs(bridge - 24) < 0.1
    assert abs(top - 301.8) < 0.1
    assert hit(0, 1.6, 72, up) is None
    assert hit(0, 70, 135, -up).z > 48
    # Test the facade itself at eye height, not just its footprint. The
    # east ray first clears the podiums, link and the two canopy supports.
    door_origin = Vector((east, -south, 0))
    entries = {}
    for label, station, direction, ref in (
        ("east", -75, inland, (geo["plaza"][2][0][1] + geo["plaza"][2][1][1]) * 0.5),
        ("west", 250, -inland, geo["plaza"][2][2][1]),
    ):
        position = hit(0, 1.6, station, direction)
        v = (position - door_origin).dot(inland)
        assert abs(v - ref) < 0.3, (label, v, ref)
        entries[label] = round(v, 2)
    # Confirm the real horizontal setback, independently of the web tests.
    # The east decks project towards the street, the west ones across it.
    openings = {}
    for sign, wing in ((-1, "north"), (1, "south")):
        heights = []
        for level in (23.34, 28.8, 34.26):
            east_front = hit(35 * sign, level, 72, inland)
            east_back = hit(35 * sign, level + 2.8, 72, inland)
            west_front = hit(0, level, 184, across * sign)
            west_back = hit(0, level + 2.8, 184, across * sign)
            e = (east_back - east_front).dot(inland)
            w = (west_back - west_front).dot(across * sign)
            assert 4.8 < e < 11 and 1.8 < w < 5, (level, wing, e, w)
            heights.append(dict(height=level, east=round(e, 2), west=round(w, 2)))
        openings[wing] = heights
    assert hit(0, 1.6, 202, up).z > 34
    assert 5.9 < hit(-18.5, 15, 206.9, -up).z < 6.7
    assert 7.5 < hit(0, 1.6, 85.6, up).z < 8.2
    return dict(
        city="suzhou",
        meshes=len(meshes),
        layers=dict(layers),
        cameras=len(cameras),
        height=round(top, 2),
        arch=round(arch, 2),
        gallery=round(bridge, 2),
        lobby_doors_v_m=entries,
        balcony_setbacks_m=openings,
        height_width_reference_m=measured,
    )


def render(scene, folder, keys):
    # The east, west, south, and overhead cameras share one origin.
    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        corners = [obj.matrix_world @ Vector(p) for p in obj.bound_box]
        if (
            max(p.x for p in corners) < 2150
            or min(p.x for p in corners) > 6400
            or max(p.y for p in corners) < -1620
            or min(p.y for p in corners) > 2500
        ):
            obj.hide_render = True
    scene.cycles.device = "CPU"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 900
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    for camera_id, key in enumerate(("east", "west", "south", "plan"), 16):
        if key not in keys:
            continue
        path = folder / (key + ".png")
        if path.exists():
            raise FileExistsError(path)
        scene.camera = next(
            o
            for o in scene.objects
            if o.type == "CAMERA" and o.name.startswith(str(camera_id) + " ·")
        )
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        assert path.stat().st_size > 10000


if __name__ == "__main__":
    assert bpy.app.background and bpy.data.filepath
    destination, *views = sys.argv[sys.argv.index("--") + 1 :]
    folder = Path(destination).resolve()
    folder.mkdir(exist_ok=True, parents=True)
    report = inspect(bpy.context.scene)
    print("SUZHOU CHECK", report, flush=True)
    with (folder / "gate.json").open("x") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
    if views:
        assert all(label in ("east", "west", "south", "plan") for label in views)
        render(bpy.context.scene, folder, views)
