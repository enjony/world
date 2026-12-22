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
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


VIEWS = ("east", "west", "south", "plan", "lake-photo", "mall-photo")


def check_fascia(gate, camera, origin, inland, view, focal):
    """Read the actual lower fold of the western glass skin in the saved mesh.

    The 1.46 m horizontal return is part of the game geometry. Recover its
    outer crease using edge length and direction, without regenerating the
    design curve. The digitised edge informed the two fitted troughs.
    """
    mesh = gate.data
    coords = np.empty((len(mesh.vertices), 3), np.float32)
    mesh.vertices.foreach_get("co", coords.ravel())
    edges = np.empty((len(mesh.edges), 2), np.int32)
    mesh.edges.foreach_get("vertices", edges.ravel())
    world = np.asarray(gate.matrix_world)
    assert np.isfinite(coords).all() and np.isfinite(world).all()
    assert edges.min() >= 0 and edges.max() < len(coords)
    points = np.einsum("ij,kj->ik", coords, world[:3, :3]) + world[:3, 3]
    assert np.isfinite(points).all() and np.max(np.abs(points)) < 6000
    a, b = points[edges[:, 0]], points[edges[:, 1]]
    delta = b - a
    signed = np.einsum("ij,j->i", delta, np.asarray(inland))
    match = np.linalg.norm(delta - signed[:, None] * np.asarray(inland), axis=1) < 0.002
    match &= np.abs(np.abs(signed) - 1.46) < 0.002
    lip = np.where(signed[match, None] > 0, b[match], a[match])
    # The *east* hem has the same return. At the curved tips both enter
    # the western image. Pair in model space and keep the westernmost
    # point at each station before projecting either edge to the image.
    delta = lip - np.asarray(origin)
    station = np.einsum("ij,j->i", delta, [-inland.y, inland.x, 0])
    depth = np.einsum("ij,j->i", delta, np.asarray(inland))
    ordered = np.argsort(station)
    sections = np.split(ordered, np.flatnonzero(np.diff(station[ordered]) > 0.002) + 1)
    outer = [s[depth[s].argmax()] for s in sections if len(s) and depth[s].max() > 150]
    lip = lip[outer]
    assert np.all((lip[:, 2] > 14) & (lip[:, 2] < 48))
    assert len(lip) > 100, "Western fascia disconnected"
    w, h = view["image"]
    basis = np.asarray(camera.matrix_world.inverted())
    eye = np.einsum("ij,kj->ik", lip, basis[:3, :3]) + basis[:3, 3]
    assert np.all(eye[:, 2] < 0)
    projected = [w / 2, h / 2] + eye[:, :2] * [-focal, focal] / eye[:, 2:3]
    assert np.isfinite(projected).all()
    cols, rows = projected[np.argsort(projected[:, 0])].T
    assert np.max(np.diff(cols)) < 7
    samples = []
    for col, observed in view["fascia"]:
        assert cols.min() <= col <= cols.max()
        prediction = float(np.interp(col, cols, rows))
        assert abs(prediction - observed) < 7, (col, observed, prediction)
        samples.append(dict(feature="fascia", column=col, photo=observed,
                            model=round(prediction, 2), difference=round(prediction - observed, 2)))
    assert len(samples) == 25
    return samples


def check_photos(survey, cameras, tree, gate, origin, inland):
    """Compare projected silhouette boundaries against annotated photo rows.

    Ray tests use the saved perspective cameras and the reopened mesh. Do
    not use the control-point coordinates as a substitute for mesh hits.
    """
    views = json.loads(survey.with_name("orient-views.json").read_text())
    inverse = gate.matrix_world.inverted()
    rows, widths = {}, {}
    for view in views:
        side = view["side"]
        obj = next(o for o in cameras if o.get("photo_side") == side)
        assert obj.data.type == "PERSP" and obj["reference"] == view["source"]
        w, h = view["image"]
        focal = w * obj.data.lens / obj.data.sensor_width
        local = inverse @ obj.matrix_world
        start = local.translation

        def visible(col, row, feature):
            vec = local.to_3x3() @ Vector((col - w / 2, h / 2 - row, -focal))
            point = tree.ray_cast(start, vec.normalized(), 1600)[0]
            if point is None:
                return False
            # Below the gallery we can still see the mall. Classify by
            # depth to distinguish both structures in the same line of sight.
            hit = gate.matrix_world @ point
            v = (hit - origin).dot(inland)
            if feature == "bridge":
                return 28 < v < 46
            if feature == "mallLip":
                return v > 195 and hit.z > 32
            if feature == "mallBack":
                return v > 80 and hit.z > 32
            return True

        def measure(label, col, observed, solid_above):
            margin = 7
            lo, hi = observed - margin, observed + margin
            assert visible(col, lo, label) == solid_above, (side, label, lo)
            assert visible(col, hi, label) != solid_above, (side, label, hi)
            for _ in range(14):
                mid = (lo + hi) / 2
                if visible(col, mid, label) == solid_above:
                    lo = mid
                else:
                    hi = mid
            return dict(
                feature=label, column=col, photo=observed, model=round(mid, 2),
                difference=round(mid - observed, 2)
            )

        # The inner edges were read from daylight water or illuminated
        # jambs after fitting the cameras. Search from the centre outwards
        # without using either observed column to set the search range.
        def opening_edge(row, direction):
            centre = w / 2
            lo, hi = centre, centre + direction * 44
            assert not visible(lo, row, "opening") and visible(hi, row, "opening")
            for _ in range(15):
                mid = (lo + hi) / 2
                if visible(mid, row, "opening"):
                    hi = mid
                else:
                    lo = mid
            return round(hi, 2)

        widths[side] = []
        for row, a, b in view["openingEdges"]:
            left_edge, right_edge = (opening_edge(row, sign) for sign in (-1, 1))
            observed = round(b - a, 2)
            projected = round(right_edge - left_edge, 2)
            assert max(abs(a - left_edge), abs(b - right_edge)) < 5, (side, row)
            assert abs(projected - observed) < 5, (side, row, observed, projected)
            widths[side].append(dict(
                row=row, photo=[a, b], model=[left_edge, right_edge],
                photoWidth=observed, modelWidth=projected,
                difference=round(projected - observed, 2)
            ))
        assert len(widths[side]) == (7 if side == "east" else 10)
        left, right, top = view["roofEnds"]
        rows[side] = [
            measure("leftRoof", left, top, False),
            measure("rightRoof", right, top, False),
            measure("arch", *view["arch"], True),
            measure("bridge", *view["bridgeBottom"], True),
        ]
        if side == "west":
            rows[side].append(measure("mallLip", *view["mallLip"], True))
            # The far edge informed the fitted upper setback. This is a
            # regression check, not a second independent height measurement.
            rows[side].append(measure("mallBack", *view["mallBack"], False))
            rows[side].extend(check_fascia(gate, obj, origin, inland, view, focal))
    assert set(rows) == {"east", "west"}
    return rows, widths


def inspect(scene):
    assert scene.get("city") == "suzhou"
    assert scene.unit_settings.scale_length == 1
    meshes = [o for o in scene.objects if o.type == "MESH"]
    cameras = [o for o in scene.objects if o.type == "CAMERA"]
    assert len(cameras) == 21
    layers = Counter(o.get("layer", "mapped") for o in meshes)
    assert layers["mapped"] == 36486 and layers["surface"] == 1200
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
            if y not in (55, 90, 150, 200, 220):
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
    assert abs(arch - 229.2) < 0.1 and abs(bridge - 24) < 0.1
    assert abs(top - 301.8) < 0.1
    assert all(len(profile) == 5 for profile in measured.values())
    crown = {}
    for sign, label in ((-1, "north"), (1, "south")):
        def ridge(u):
            return hit(sign * u, 320, -25.45, -up).z

        glass, rail, spire = ridge(73), ridge(45), ridge(77.95)
        assert abs(glass - 281.1) < 0.1 and abs(rail - 284.61) < 0.1
        assert abs(spire - top) < 0.08 and abs(ridge(0) - 279.25) < 0.1
        crown[label] = dict(glass=round(glass, 2), rail=round(rail, 2), spire=round(spire, 2))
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
    # The east facade of the atrium recedes above the entrance level.
    upper = (hit(0, 21.6, 72, inland) - door_origin).dot(inland)
    assert 16 < upper - entries["east"] < 19
    entries["east_upper"] = round(upper, 2)
    # Keep the western terrace exposed. The south service screen should
    # not appear on both sides, or cover the rest of the podium.
    podium = {}
    for sign, wing in ((-1, "north"), (1, "south")):
        front = hit(69 * sign, 27, 65, -inland)
        upper = hit(69 * sign, 37, 65, -inland)
        inset = (front - upper).dot(inland)
        deck = hit(46 * sign, 70, 47, -up).z
        screen = hit(61 * sign, 70, 47, -up).z
        curved = hit(56 * sign, 70, 14, -up).z
        assert 14 < inset < 18 and abs(deck - 33.5) < 0.1
        assert 50 < curved < 52
        assert abs(screen - (35.64 if sign > 0 else deck)) < 0.1
        podium[wing] = dict(deck=round(deck, 2), inset=round(inset, 2),
                            roof=round(curved, 2), screen_probe=round(screen, 2))
    quay = {}
    for key, u, v, ref in [
        ("shops", 114.17, -264.5, 14.1),
        ("terrace", 148.03, -274.65, 5.5),
        ("lawn", 198.28, -411.47, 15.4),
        ("lantern", 206.59, -390.24, 25.3),
        ("hall", 206.8, -182.4, 10.8),
    ]:
        height = hit(u, 75, v, -up).z
        assert abs(height - ref) < 0.09, (key, height, ref)
        quay[key] = round(height, 2)
    assert hit(171.46, 75, -250.66, -up).z > 12.7
    assert hit(181.25, 75, -336.26, -up) is None
    assert hit(0, 75, 12, -up) is None
    assert hit(0, 75, 32, -up).z > 46
    assert 39 < hit(0, 75, 42, -up).z < 41.5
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
    image_rows, image_widths = check_photos(survey, cameras, tree, gate, door_origin, inland)
    return dict(
        city="suzhou",
        meshes=len(meshes),
        layers=dict(layers),
        cameras=len(cameras),
        height=round(top, 2),
        crown_m=crown,
        image_rows_px=image_rows,
        image_widths_px=image_widths,
        podium_m=podium,
        shore_m=quay,
        arch=round(arch, 2),
        gallery=round(bridge, 2),
        lobby_doors_v_m=entries,
        balcony_setbacks_m=openings,
        height_width_reference_m=measured,
    )


def render(scene, folder, keys):
    # The east, west, south, and overhead cameras share one origin.
    distant = any(k in keys for k in VIEWS[4:])
    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        corners = [obj.matrix_world @ Vector(p) for p in obj.bound_box]
        if (
            max(p.x for p in corners) < (-3500 if distant else 2150)
            or min(p.x for p in corners) > (11400 if distant else 6400)
            or max(p.y for p in corners) < (-4200 if distant else -1620)
            or min(p.y for p in corners) > (6120 if distant else 2500)
        ):
            obj.hide_render = True
    scene.cycles.device = "CPU"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    for camera_id, key in enumerate(VIEWS, 16):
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
        # Same orthographic sheets as before. For the two oblique views,
        # preserve the reference aspect and include the far shore of Jinji Lake.
        ref = scene.camera.get("reference_size")
        width, height = (ref[0] * 2, ref[1] * 2) if ref else (1440, 900)
        scene.render.resolution_x, scene.render.resolution_y = width, height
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
        assert all(label in VIEWS for label in views)
        render(bpy.context.scene, folder, views)
