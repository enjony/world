"""Read back the saved Siyuan Valley installation. Never run the generator here.

blender -b --factory-startup --disable-autoexec models/xmu-sandbox.blend \
    --python-exit-code 1 -P source-code/blender/check_watersports.py
Append -- --check to compare with the saved report without writing files.
"""

import hashlib
import itertools
import json
import math
import sys
from collections import Counter
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
BLEND = ROOT / "models/xmu-sandbox.blend"
REPORT = ROOT / "artifacts/rebuild/astra/watersports-check.json"
LAKE = "水域 · 152570681"
SHORE = {"山体", "岸线 · 石砌压顶", "岸线 · 浅水"}
DOCK = "思源谷 · 折角浮台与艇场"
SHELTER = "思源谷 · 折檐船屋与救生衣"
MARKS = "思源谷 · 水道浮标"
CRAFT = {
    f"思源谷 · {name} {i + 1}": draft
    for name, count, draft in (
        ("龙舟", 3, 0.128),
        ("单人皮艇", 4, 0.13),
        ("立式桨板", 2, 0.045),
    )
    for i in range(count)
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def world_bounds(points):
    return [(min(axis), max(axis)) for axis in zip(*points)]


def bounds_gap(a, b):
    return [max(0, low - high2, low2 - high) for (low, high), (low2, high2) in zip(a, b)]


def vertices(obj, matrix):
    return [matrix @ v.co for v in obj.data.vertices]


def tree(obj, coords):
    # Use Blender's actual tessellation, including the concave lake surface.
    return BVHTree.FromPolygons(
        coords, [tri.vertices[:] for tri in obj.data.loop_triangles], all_triangles=True
    )


def components(mesh):
    """Closed, consistently wound parts and their individual vertex sets."""
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        require(
            all(e.is_manifold and e.is_contiguous for e in bm.edges),
            f"Open or misoriented edge in {mesh.name}",
        )
        require(all(t.area > 1e-10 for t in mesh.loop_triangles), f"Degenerate {mesh.name}")
        unseen = set(bm.verts)
        while unseen:
            stack = [unseen.pop()]
            indices = []
            while stack:
                vertex = stack.pop()
                indices.append(vertex.index)
                for edge in vertex.link_edges:
                    nxt = edge.other_vert(vertex)
                    if nxt in unseen:
                        stack.append(nxt)
                        unseen.remove(nxt)
            yield indices
    finally:
        bm.free()


def inspect_equipment(obj, water, level):
    coords = vertices(obj, obj.matrix_world)
    bounds = world_bounds(coords)
    bvh = tree(obj, coords)
    count = submerged = 0
    float_indices = set()
    # Each separate buoy body and the individual dock floats must actually be
    # above lake triangles. A bounding-box height test alone misses the shoreline.
    for indices in components(obj.data):
        count += 1
        part = world_bounds(coords[i] for i in indices)
        if part[2][0] < level < part[2][1]:
            x, y = [(a + b) / 2 for a, b in part[:2]]
            if water.ray_cast((x, y, level + 2), (0, 0, -1), 4)[0] is not None:
                submerged += 1
                # Distinguish the 38 cm floats from the shoreside foundations.
                if obj.name == DOCK and abs(part[2][1] - part[2][0] - 0.38) < 0.001:
                    require(
                        all(
                            water.ray_cast((coords[i].x, coords[i].y, level + 2), (0, 0, -1), 4)[0]
                            is not None
                            for i in indices
                        ),
                        "Pontoon crosses the mapped shoreline",
                    )
                    float_indices.update(indices)
    if obj.name == SHELTER:
        require(submerged == 0, "Shelter must rest on the bank")
    else:
        require(submerged > 0, f"No part on lake: {obj.name}")
    if obj.name == MARKS:
        require(submerged == 15, f"Expected 15 floating markers, found {submerged}")
    if obj.name in CRAFT:
        require(
            abs(level - bounds[2][0] - CRAFT[obj.name]) < 0.001,
            f"Unexpected draft: {obj.name}",
        )
    row = {
        "triangles": len(obj.data.loop_triangles),
        "closedComponents": count,
        "waterlineComponentsWithCenterOverLake": submerged,
        "heightRangeRelativeToLakeM": [round(h - level, 4) for h in bounds[2]],
        "contactTrianglePairs": {},
    }
    floats = None
    if obj.name == DOCK:
        # The crossbar has five closed pontoons, the arm four.
        require(len(float_indices) == 9 * 16, "Missing or stranded pontoon modules")
        row["floatingModules"] = len(float_indices) // 16
        floats = BVHTree.FromPolygons(
            coords,
            [t.vertices[:] for t in obj.data.loop_triangles if t.vertices[0] in float_indices],
            all_triangles=True,
        )
    return bounds, bvh, row, floats


def inspect_scene():
    scene = bpy.context.scene
    graph = bpy.context.evaluated_depsgraph_get()
    site = bpy.data.collections["沙盘 · 实体场地"]
    parts = {obj.name: obj for obj in site.all_objects if obj.get("lake_way") == 152570681}
    expected = set(CRAFT) | {DOCK, MARKS, SHELTER}
    require(parts.keys() == expected, f"Unexpected installation: {set(parts) ^ expected}")
    require(
        all(obj.type == "MESH" and not obj.modifiers for obj in parts.values()),
        "Expected saved installation meshes",
    )
    lake = scene.objects[LAKE]
    coords = vertices(lake, lake.matrix_world)
    water = tree(lake, coords)
    level = coords[0].z
    require(max(abs(p.z - level) for p in coords) < 1e-5, "Expected planar reservoir")
    installation = {name: inspect_equipment(parts[name], water, level) for name in sorted(parts)}
    origin = parts[DOCK].matrix_world.translation
    transform = parts[DOCK].matrix_world
    landing = transform @ Vector((-6.735, -6.404, 0))
    # Retain the east bank tie point. The bridge and the view have distinct axes.
    require((landing.xy - Vector((89.05, 340.90))).length < 0.015, "Incorrect bank")
    require(abs(math.degrees(parts[DOCK].rotation_euler.z) - 142) < 0.01, "Incorrect pier bearing")
    require(
        abs(math.degrees(parts[MARKS].rotation_euler.z) - 95) < 0.01, "Incorrect training lanes"
    )
    for x, y in ((79, 341), (80.2, 338.5), (82, 336.5), (84.5, 340.5)):
        require(
            water.ray_cast((x, y, level + 1), (0, 0, -1), 2)[0] is not None,
            f"Missing water inside the corrected inlet at {(x, y)}",
        )
    require(
        water.ray_cast((landing.x, landing.y, level + 1), (0, 0, -1), 2)[0] is None,
        "Apron must reach the east bank",
    )
    # Read back contact points on the actual triangles. A T deck or a filled
    # water slot could pass the broad-phase tests for hull clearance alone.
    plan = json.loads(
        (ROOT / "source-code/frontend-web-ux/src/pages/home/mooring.json").read_bytes()
    )
    step = plan["sideSteps"]
    stairs = [
        (step["footU"] - step["run"] * (j + 0.5), step["v"], 0.51 + (j + 1) * step["rise"])
        for j in range(step["count"])
    ]
    upper = 0.51 + step["rise"] * step["count"]
    for u, v, z in [
        (-6.81, -2.41, 0.27),
        (5.16, -2.38, 0.27),
        (-4.19, 10.82, 0.27),
        (-6.1, 0.32, 0.27),
        (-0.66, -4.41, 0.39),
        (1.1, -6.09, 0.468),
        (1.25, -9.75, 0.51),
        (-9.6, -7.21, 0.51),
        (-8.41, -8.55, 0.51),
        *stairs,
        (-14.42, -7.21, upper),
        (-15.76, -7.21, upper),
        (-15.76, -15.6, upper),
        (1.31, -4.4, None),
        (-3.1, -4.27, None),
        (2, 4, None),
        (-7.2, 2, None),
    ]:
        pt = transform @ Vector((u, v, 2.9))
        hit = installation[DOCK][1].ray_cast(pt, (0, 0, -1), 2.9)[0]
        if z is None:
            require(
                hit is None and water.ray_cast(pt, (0, 0, -1), 3)[0] is not None,
                f"Expected open water: {u},{v}",
            )
        else:
            require(hit is not None and abs(hit.z - level - z) < 0.026, f"No deck: {u},{v} {hit}")
    inverse = transform.inverted()
    shelter = inverse @ parts[SHELTER].matrix_world.translation
    require((shelter.xy - Vector((-6.9, -18.75))).length < 0.01, "Incorrect shore shelter")
    # A solid infill behind a painted glass facade must fail these tests.
    # Probe both interiors, their individual returns and the open passage.
    house = installation[SHELTER][1]
    for u, v in ((-6.35, -13.4), (-6.35, -23.1), (-5.32, -18.75)):
        p = transform @ Vector((u, v, 2))
        hit = house.ray_cast(p, (0, 0, -1), 2)[0]
        require(hit is not None and abs(hit.z - level - 0.51) < 0.009, "Blocked room or passage")
        require(house.ray_cast(p, (0, 0, 1), 3)[0] is not None, "Open roof")
    for u, v, du, dv, solid in (
        (-5.32, -18.75, 2.4, 0, False),
        (-6.08, -18.75, 0, 3, False),
        (-6.08, -18.75, 0, -3, False),
        (-7.91, -18.75, 0, 2, True),
        (-7.91, -18.75, 0, -2, True),
        (-8.41, -8.02, 0, -3, False),
    ):
        origin_ = transform @ Vector((u, v, 1.7))
        vec = transform.to_3x3() @ Vector((du, dv, 0))
        hit = house.ray_cast(origin_, vec.normalized(), vec.length)[0]
        require((hit is not None) == solid, f"Wall or door mismatch at {u}, {v} towards {du}, {dv}")
    bank = scene.objects["山体"]
    relief = tree(bank, vertices(bank, bank.matrix_world))
    deck = installation[DOCK][1]
    path = [Vector(s) for s in plan["walk"]["stations"]]
    probes = 0

    def supported(mesh, u, v, top):
        # Measure both sides of the saved mesh. A top surface on its own
        # does not demonstrate that the footing actually reaches the hill.
        ray = transform @ Vector((u, v, 3.05))
        ground = relief.ray_cast(ray, (0, 0, -1), 4.5)[0]
        start = transform @ Vector((u, v, -1.4))
        bottom = mesh.ray_cast(start, (0, 0, 1), 4.5)[0]
        require(
            ground and bottom and bottom.z <= ground.z <= top + 0.005,
            f"Floating or buried support at {u}, {v}: {bottom}, {ground}, {top}",
        )

    for a, b in zip(path, path[1:]):
        n = math.ceil((a.xy - b.xy).length * 2)
        across = Vector((a.y - b.y, b.x - a.x, 0)).normalized()
        for j in range(n):
            for width in (-0.72, 0, 0.72):
                center = a.lerp(b, (j + 0.5) / n)
                p = center + width * across
                ray = transform @ Vector((p.x, p.y, 3.05))
                surface = deck.ray_cast(ray, (0, 0, -1), 3.5)[0]
                require(surface, f"Missing walk at {p}")
                require(abs(surface.z - level - center.z) < 0.092, f"Unmatched walk profile at {p}")
                supported(deck, p.x, p.y, surface.z)
                probes += 1
    for u, v, top in stairs:
        for across in (-0.7, 0.0, 0.7):
            supported(deck, u, v + across, level + top)
            probes += 1
    for u, top in ((-14.43, upper), (-9.91, 0.51), (-8.55, 0.51)):
        for across in (-0.7, 0.0, 0.7):
            supported(deck, u, step["v"] + across, level + top)
            probes += 1
    footings = 0
    for u in (-9.65, -8.05, -6.9, -5.75, -4.15):
        for j in range(40):
            supported(house, u, -9.0 - j * 0.5, level + 0.517)
            footings += 1
    for number, u, v in ((1, -7.88, 5.6), (2, -9.23, 4.35), (3, 8.45, 4.75)):
        name = f"思源谷 · 龙舟 {number}"
        local = inverse @ parts[name].matrix_world.translation
        require((local - Vector((u, v, 0))).length < 0.001, f"Unexpected berth: {name}")
        installation[name][2]["berthUVMetres"] = [round(local.x, 3), round(local.y, 3)]
    for name in expected - {DOCK}:
        require(
            not installation[DOCK][3].overlap(installation[name][1]),
            f"Equipment intersects the floating deck: {name}",
        )
    for a, b in itertools.combinations(sorted(expected - {DOCK}), 2):
        require(
            not installation[a][1].overlap(installation[b][1]),
            f"Interpenetrating boats or buoys: {a}, {b}",
        )

    groups = Counter()
    evaluated = []
    gap = {}

    def compare(obj, matrix, category):
        groups[category] += 1
        bounds = world_bounds(matrix @ Vector(pt) for pt in obj.bound_box)
        candidate = None
        for name, (extent, bvh, row, _) in installation.items():
            ds = bounds_gap(extent, bounds)
            if category in ("trees", "pavilion"):
                gap[category] = min(gap.get(category, math.inf), math.hypot(*ds[:2]))
            if max(ds) > 0:
                continue
            if candidate is None:
                candidate = water if obj.name == LAKE else tree(obj, vertices(obj, matrix))
                evaluated.append(obj.name)
            n = len(bvh.overlap(candidate))
            if n:
                require(
                    obj.name == LAKE or (name in (DOCK, SHELTER) and obj.name in SHORE),
                    f"Unexpected contact: {name} and {obj.name}",
                )
                row["contactTrianglePairs"][obj.name] = n

    roads = {o.name for o in bpy.data.collections["03 · 道路与桥梁"].all_objects}
    for obj in site.all_objects:
        if obj.name in parts or obj.type != "MESH":
            continue
        category = (
            "trees"
            if obj.name.startswith("tree-")
            else "roadsAndBridges" if obj.name in roads else "otherSiteMeshes"
        )
        compare(obj.evaluated_get(graph), obj.matrix_world, category)
    # The pavilion is a Geometry Nodes assembly outside the site collection.
    # Its generator objects have zero evaluated vertices. Inspect the instances.
    for instance in graph.object_instances:
        if (
            instance.parent
            and instance.parent.name.startswith("情人谷亭廊 · ")
            and instance.object.type == "MESH"
        ):
            compare(instance.object, instance.matrix_world, "pavilion")
    for category in ("trees", "roadsAndBridges", "pavilion"):
        require(groups[category] > 0, f"Missing scene region: {category}")
    for name, (_, _, row, _) in installation.items():
        if name == SHELTER:
            contacts = row["contactTrianglePairs"]
            require("山体" in contacts and LAKE not in contacts, "Shelter is not on dry land")
        else:
            require(LAKE in row["contactTrianglePairs"], f"Missed water: {name}")
    require(
        SHORE <= installation[DOCK][2]["contactTrianglePairs"].keys(),
        "Landing does not meet the terrain and coping",
    )
    return {
        "blender": bpy.app.version_string,
        "model": str(BLEND.relative_to(ROOT)),
        "blendSHA256": digest(BLEND),
        "scriptSHA256": digest(Path(__file__)),
        "waterWay": 152570681,
        "anchorEastNorthM": [round(n, 3) for n in origin.xy],
        "landingEastNorthM": [round(n, 3) for n in landing.xy],
        "waterElevationM": round(level, 4),
        "objects": len(installation),
        "walkAndStepSupportProbes": probes,
        "houseSupportProbes": footings,
        "modelRooms": 2,
        "modelSteps": len(stairs),
        "triangles": sum(r["triangles"] for _, _, r, _ in installation.values()),
        "sceneMeshesTested": dict(groups),
        "boundingBoxCandidates": sorted(evaluated),
        "pavilionHorizontalBoxGapM": round(gap["pavilion"], 3),
        "offDeckGroupPairsTested": math.comb(len(expected) - 1, 2),
        "floatingDeckPairsTested": len(expected) - 1,
        "unexpectedContacts": 0,
        "meshes": {k: v[2] for k, v in installation.items()},
        "scope": "使用已保存的沙盘。先筛选世界空间包围盒，再对相交候选进行三角面 BVH 测试。仅允许水上器材接触水面，船屋和岸台接岸。核对横台、支臂、搭板和水隙，并对浮箱逐个检查。对楼梯、环路高台和船屋基座从下方射线检查接地，另核对门洞、内墙与室内净空。船艇和浮桥之间的相交检查仅覆盖浮箱，不含系缆等附属件。未测试游戏物理或核准现实位置。",
    }


def main():
    require(
        bpy.app.background and Path(bpy.data.filepath).resolve() == BLEND,
        "Open models/xmu-sandbox.blend in background mode",
    )
    result = inspect_scene()
    payload = (
        json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False, sort_keys=True) + "\n"
    ).encode()
    if "--check" in sys.argv:
        require(REPORT.read_bytes() == payload, f"Stale report: {REPORT}")
    else:
        REPORT.write_bytes(payload)
    print(
        "Water installation verified",
        result["objects"],
        "objects",
        result["triangles"],
        "triangles",
        REPORT,
    )


if __name__ == "__main__":
    main()
