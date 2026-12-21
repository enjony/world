"""Baicheng pedestrian bridge for the Blender site. Local ENU in metres.

The OSM way, baicheng-bridge.ts and real-world photos west-34/35/36/48
supply the centreline, interpreted dimensions and colours. Heights, support
stations, road widths and clearances describe this model only.
"""

import itertools
import json
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
WAY = 308027982
STEPS = 180
N = 4 * STEPS
UP = Vector((0, 0, 1))
COLOURS = {
    "箱梁": "eef1ed",
    "阴面": "b4c1c2",
    "铺装": "ab6046",
    "踏步": "d59768",
    "钢柱": "8ba0a7",
    "扶手": "c6d2d4",
    "斜拉索": "596c76",
    "支座": "46545a",
}


def alignment(points):
    """Centripetal Catmull-Rom through all waypoints, sampled by arc length."""
    controls = np.array([[x, -y] for x, y in points] + [[-277.3, -216.8]])
    extended = np.vstack(
        (2 * controls[0] - controls[1], controls, 2 * controls[-1] - controls[-2])
    )
    intervals = np.sqrt(np.linalg.norm(np.diff(extended, axis=0), axis=1))
    samples = []
    t = np.arange(160)[:, None] / 160
    for i in range(len(controls) - 1):
        a, b, c, d = extended[i : i + 4]
        u, v, w = intervals[i : i + 3]
        m = v * ((b - a) / u - (c - a) / (u + v) + (c - b) / v)
        n = v * ((c - b) / v - (d - b) / (v + w) + (d - c) / w)
        samples.append(
            b + t * (m + t * (3 * (c - b) - 2 * m - n + t * (2 * (b - c) + m + n)))
        )
    poly = np.vstack([*samples, controls[-1]])
    distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(poly, axis=0), axis=1))]
    s = np.linspace(0, 1, N + 1)
    x, y = [np.interp(s * distance[-1], distance, axis) for axis in poly.T]

    # The nominal parabola leaves too little room above the southern curb.
    # Raise that shoulder locally and tie both flights to the 0.12 m paving.
    def smooth(a, b):
        t = np.clip((s - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)

    level = 0.12 + 32.4 * s * (1 - s) + 0.62 * smooth(0.56, 0.77) * smooth(1, 0.80)
    centers = [Vector(row) for row in zip(x, y, level)]
    sides = [
        Vector((dy, -dx, 0)).normalized()
        for dx, dy in zip(np.gradient(x), np.gradient(y))
    ]
    return centers, sides, float(distance[-1])


class Bridge:
    """One editable mesh containing closed components with material slots."""

    def __init__(self):
        self.verts = []
        self.faces = []
        self.materials = []
        self.smooth = []

    def loft(self, rings, colour, smooth=False):
        start = len(self.verts)
        n = len(rings[0])
        colours = [colour] * n if isinstance(colour, str) else colour
        for k, ring in enumerate(rings):
            self.verts.extend(ring)
            if k:
                for j in range(n):
                    a = start + (k - 1) * n + j
                    b = start + (k - 1) * n + (j + 1) % n
                    self.faces.append((a, b, b + n, a + n))
                    self.materials.append(colours[j])
                    self.smooth.append(smooth)
        last = len(self.verts) - n
        self.faces.extend(
            (list(reversed(range(start, start + n))), list(range(last, last + n)))
        )
        self.materials.extend([colours[0]] * 2)
        self.smooth.extend([False, False])

    def post(self, a, b, radius, colour, top=None, sides=16):
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = [
            u * math.cos(i * math.tau / sides) + v * math.sin(i * math.tau / sides)
            for i in range(sides)
        ]
        self.loft(
            [[a + p * radius for p in ring], [b + p * (top or radius) for p in ring]],
            colour,
            True,
        )

    def finish(self, folder):
        mesh = bpy.data.meshes.new("白城天桥 · 曲线箱梁与索塔")
        mesh.from_pydata(self.verts, [], self.faces)
        for title, rgb in COLOURS.items():
            m = bpy.data.materials.new("白城 · " + title)
            m.diffuse_color = (*(pow(c / 255, 2.2) for c in bytes.fromhex(rgb)), 1)
            m.roughness = 0.38 if title in ("扶手", "钢柱", "斜拉索") else 0.76
            m.metallic = 0.48 if title in ("扶手", "钢柱", "斜拉索") else 0.02
            mesh.materials.append(m)
        slots = {name: i for i, name in enumerate(COLOURS)}
        for face, material, smooth in zip(mesh.polygons, self.materials, self.smooth):
            face.material_index = slots[material]
            face.use_smooth = smooth
        bm = bmesh.new()
        bm.from_mesh(mesh)
        try:
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            if any(not e.is_manifold or not e.is_contiguous for e in bm.edges):
                raise ValueError("Open Baicheng bridge component")
            bm.to_mesh(mesh)
        finally:
            bm.free()
        mesh.update()
        obj = bpy.data.objects.new("白城天桥", mesh)
        folder.objects.link(obj)
        obj.color = mesh.materials[0].diffuse_color
        return obj


def clearances(roads, centers, sides, foundations):
    """Compare the swept deck envelope with the site's three road ribbons."""

    def distances(way, points):
        line = np.array([[x, -y] for x, y in roads[way]])
        near = np.full(len(points), np.inf)
        for a, b in itertools.pairwise(line):
            if max(a[0], b[0]) < -284 or min(a[0], b[0]) > -241:
                continue
            d = b - a
            if not d.any():
                continue
            t = np.clip(np.sum((points - a) * d, axis=1) / np.sum(d * d), 0, 1)
            near = np.minimum(near, np.linalg.norm(points - a - t[:, None] * d, axis=1))
        return near

    deck = np.vstack(
        [np.array(centers) + np.array(sides) * x for x in np.linspace(-1.26, 1.26, 13)]
    )
    bases = np.array([[v.x, v.y, r] for v, r in foundations])
    report = {}
    for key, width in [(1329802045, 8), (1329802046, 8), (152446096, 10)]:
        overlaps = distances(key, deck[:, :2]) <= width / 2 + 0.05
        level = deck[overlaps, 2]
        if key == 152446096:
            # Allow 0.9 m for the viaduct deck and 1.25 m for the handrail.
            gap = 7.6 - 0.90 - level.max() - 1.25
            minimum = 1.0
        else:
            gap = level.min() - 0.93 - 0.12
            minimum = 4.5
        margin = (distances(key, bases[:, :2]) - width / 2 - bases[:, 2]).min()
        if gap < minimum or margin <= 0:
            raise ValueError(
                f"Bridge conflicts with way {key}: gap {gap}, margin {margin}"
            )
        report[str(key)] = {
            "width_m": width,
            "deckGap_m": round(float(gap), 3),
            "supportMargin_m": round(float(margin), 3),
        }
    return report


def build(folder, data):
    roads = {
        r[0]: r[-1]
        for r in (
            data.get("roads")
            or json.loads((ROOT / "data/osm/siming.json").read_bytes())["roads"]
        )
    }
    centers, sides, length = alignment(roads[WAY])
    bridge = Bridge()

    def at(i, y=0, z=0):
        return centers[i] + sides[i] * y + UP * z

    # Capped concrete box with drip edges, recessed underside and darker soffit.
    section = [
        (-1.26, 0),
        (1.26, 0),
        (1.26, -0.19),
        (1.17, -0.19),
        (1.08, -0.93),
        (-1.08, -0.93),
        (-1.17, -0.19),
        (-1.26, -0.19),
    ]
    bridge.loft(
        [[at(i, y, z) for y, z in section] for i in range(0, N + 1, 2)],
        ["铺装", "箱梁", "阴面", "箱梁", "阴面", "箱梁", "阴面", "箱梁"],
    )

    def step(a, b, bottom, top, material):
        bridge.loft(
            [
                [
                    Vector((q.x, q.y, z))
                    for side, z in [
                        (-1.13, top),
                        (1.13, top),
                        (1.13, bottom),
                        (-1.13, bottom),
                    ]
                    for q in [at(i, side)]
                ]
                for i in (a, b)
            ],
            material,
        )

    # True level treads follow the curved edges. A narrow contrasting strip
    # follows each leading edge rather than spanning the straight chord.
    for start, direction in ((0, 1), (N, -1)):
        for j in range(72):
            a = start + direction * 4 * j
            b = a + direction * 4
            h = centers[b].z + 0.006
            step(a, b, centers[a].z - 0.04, h, "铺装")
            step(a, a + direction, h - 0.004, h + 0.009, "踏步")

    foundations = []
    for station in (0.174, 0.87):
        cap = at(round(station * N), 0, -0.90)
        foot = Vector((cap.x, cap.y, -0.27))
        bridge.post(foot, cap, 0.425, "箱梁", 0.36, 32)
        bridge.post(cap - UP * 0.24, cap, 0.57, "支座", 0.62, 32)
        bridge.post(foot, foot + UP * 0.55, 0.63, "箱梁", 0.57, 32)
        foundations.append((foot, 0.63))

    for y in (-1.2, 1.2):
        for h, r in ((0.23, 0.029), (1.085, 0.029), (1.2, 0.048)):
            rings = []
            for i in range(0, N + 1, 4):
                axis = (centers[min(i + 1, N)] - centers[max(0, i - 1)]).normalized()
                normal = axis.cross(sides[i]).normalized()
                rings.append(
                    [
                        at(i, y, h)
                        + (sides[i] * math.cos(a) + normal * math.sin(a)) * r
                        for a in np.arange(10) * math.tau / 10
                    ]
                )
            bridge.loft(rings, "扶手", True)
        for i in range(0, N + 1, 2):
            strong = i % 18 == 0
            foot = at(i, y, -0.03)
            bridge.post(
                foot,
                at(i, y, 1.2),
                0.039 if strong else 0.015,
                "钢柱" if strong else "扶手",
                sides=8 if strong else 6,
            )
            if strong:
                bridge.post(foot, foot + UP * 0.16, 0.086, "箱梁", 0.07, 10)

    root = Vector((-268.4, -198.96, -0.27))
    tip = Vector((-269.83, -200.81, 26.8))
    bridge.post(root, tip, 1.26, "箱梁", 0.378, 64)
    foundations.append((root, 1.39))
    bridge.post(root, root + UP * 0.53, 1.39, "阴面", 1.32, 64)
    for t in (0.11, 0.34, 0.57, 0.8, 0.947):
        bridge.post(
            root.lerp(tip, t),
            root.lerp(tip, t + 0.0025),
            1.274 * (1 - 0.7 * t),
            "扶手",
            sides=48,
        )
    for t in (0.195, 0.275, 0.36, 0.45, 0.535, 0.625, 0.71, 0.797):
        i = round(t * N)
        base = at(i, 1.35, -0.13)
        top = root.lerp(tip, 0.945 + 0.014 * math.cos(t * 8.8))
        bridge.post(base, top, 0.035, "斜拉索", sides=10)
        bridge.post(base, base.lerp(top, 0.036), 0.081, "钢柱", 0.066)
        bridge.post(base, at(i, 1, -0.23), 0.135, "箱梁")
        bridge.post(top, top.lerp(base, 0.046), 0.082, "支座", 0.062)
    report = clearances(roads, centers, sides, foundations)
    obj = bridge.finish(folder)
    obj["source_way"] = str(WAY)
    obj["photos"] = "west-34, west-35, west-36, west-48"
    obj["length_m"] = length
    obj["notes"] = (
        "引道延至沙滩步道，南侧梁底局部抬高 0.62 m，南墩移至全长的 87%。道路净空为沙盘模型估计。"
    )
    obj["road_envelopes"] = json.dumps(report)
    print(
        "BAICHENG",
        round(length, 3),
        "m",
        len(obj.data.loop_triangles),
        "triangles",
        report,
    )
    return obj


if __name__ == "__main__":
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Use Blender --background --factory-startup")
    build(bpy.context.scene.collection, {})
