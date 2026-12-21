"""Siyuan Valley reservoir training equipment. All dimensions and moorings are estimates.

Local coordinates along and across the bank, metres above the model lake.
See data/survey/watersports/sources.json for photographs and provenance.
"""

import hashlib
import json
from math import cos, sin, tau, radians
from pathlib import Path

import bmesh
import bpy
from baicheng import Bridge
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "data/survey/watersports"
FRAME = json.loads((ROOT / "source-code/frontend-web-ux/src/pages/home/mooring.json").read_bytes())
PLAN = FRAME["platform"]
ANCHOR = (PLAN["x"], -PLAN["z"], FRAME["blenderLake"])
ANGLE = radians(360 - PLAN["bearingDeg"])
SHELTER = (FRAME["shelter"]["u"], FRAME["shelter"]["v"])
TARGET = FRAME["target"]
LOOK_AT = (TARGET[0], -TARGET[2], TARGET[1])
EYE = FRAME["eye"]
DIRECTION = (EYE[0] - TARGET[0], TARGET[2] - EYE[2], EYE[1] - TARGET[1])

DRAGONS = FRAME["dragons"]
BLUE, LIGHT, DARK = "197bd1", "389ae6", "152735"
RED, FIRE, GOLD, IVORY = "d03021", "f05317", "ffc23a", "fff3d7"
TEAL, WOOD, METAL = "068477", "ad7249", "b8c5ca"


class Equipment(Bridge):
    """Reuse the local kit's closed loft and round post generators."""

    def rod(self, a, b, radius, color=DARK, end=None, sides=8):
        self.post(Vector(a), Vector(b), radius, color, end, sides)

    def block(self, x, y, z, width, depth, height, color, bevel=0):
        w, d = width / 2, depth / 2
        if bevel:
            r = bevel
            profile = [
                (-w + r, -d),
                (w - r, -d),
                (w, -d + r),
                (w, d - r),
                (w - r, d),
                (-w + r, d),
                (-w, d - r),
                (-w, -d + r),
            ]
        else:
            profile = [(-w, -d), (w, -d), (w, d), (-w, d)]
        self.loft(
            [[(x + u, y + v, z + t) for u, v in profile] for t in (-height / 2, height / 2)],
            color,
        )

    def ball(self, x, y, z, a, b, c, color):
        self.loft(
            [
                [
                    (
                        x + a * cos(t) * cos(i * tau / 10),
                        y + b * cos(t) * sin(i * tau / 10),
                        z + c * sin(t),
                    )
                    for i in range(10)
                ]
                for t in (-1.46, -0.86, 0, 0.86, 1.46)
            ],
            color,
            True,
        )

    def emit(self, folder, materials, name, primary, u=0, v=0, yaw=0):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        keys = list(dict.fromkeys(self.materials))
        for key in keys:
            if key not in materials:
                mat = bpy.data.materials.new("思源谷 · " + key)
                mat.diffuse_color = (
                    *(pow(i / 255, 2.2) for i in bytes.fromhex(key)),
                    1,
                )
                mat.roughness = 0.43 if key not in (WOOD, DARK) else 0.72
                mat.metallic = 0.38 if key == METAL else 0
                materials[key] = mat
            mesh.materials.append(materials[key])
        for face, key, smooth in zip(mesh.polygons, self.materials, self.smooth):
            face.material_index = keys.index(key)
            face.use_smooth = smooth
        bm = bmesh.new()
        try:
            bm.from_mesh(mesh)
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            if any(not e.is_manifold or not e.is_contiguous for e in bm.edges):
                raise ValueError("Open training equipment mesh: " + name)
            bm.to_mesh(mesh)
        finally:
            bm.free()
        mesh.update()
        ob = bpy.data.objects.new("思源谷 · " + name, mesh)
        folder.objects.link(ob)
        ob.location = (
            ANCHOR[0] + u * cos(ANGLE) - v * sin(ANGLE),
            ANCHOR[1] + v * cos(ANGLE) + u * sin(ANGLE),
            ANCHOR[2],
        )
        ob.rotation_euler.z = ANGLE + yaw
        ob.color = materials[primary].diffuse_color
        ob["placement"] = (
            "East bank, estimated from XMU Boating Association aerial and Esri imagery"
        )
        ob["lake_way"] = 152570681
        return ob


# Reference geometry and conventions are documented in data/survey/watersports/recent.md.
# Positive u runs NW along the pontoon. Positive v is perpendicular, towards the water.
OAK, RUST, DEEP, TRIM = "ae7752", "874931", "263436", "e4daca"
PLANK = ("c4bba9", "cfc8b7", "c8beaf", "bcb6aa")
PAVING = ("635f5b", "676562", "706b63", "5d5e5c")
GLASS = ("395251", "2f4244", "4b6263")
YELLOW, STONE = "edb844", "b4aea1"
COURT_TOP, DECK_TOP = 0.51, 0.27


def slab(m, contour, z, height, colour):
    m.loft([[(x, y, h) for x, y in contour] for h in (z - height, z)], colour)


def strip(m, a, b, width, thickness, colour):
    """Square section beam along a horizontal or inclined line."""
    p, q = Vector(a), Vector(b)
    direction = (q - p).normalized()
    horizontal = Vector((-direction.y, direction.x, 0)).normalized()
    vertical = direction.cross(horizontal)
    m.loft(
        [
            [
                end + horizontal * (du * width / 2) + vertical * (dv * thickness / 2)
                for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1))
            ]
            for end in (p, q)
        ],
        colour,
    )


def warning(m, a, b):
    # Independent lengths of angled tape. Metal joiners stay visible at each joint.
    p = Vector((*a, 0.132))
    q = Vector((*b, 0.132))
    along = (q - p).normalized()
    out = Vector((along.y, -along.x, 0))
    length = (q - p).length
    groups = max(1, round(length / 2.1))
    for i in range(groups):
        start = p + along * (length * i / groups + 0.047)
        run = length / groups - 0.094
        strip(m, start, start + along * run, 0.044, 0.146, DEEP)
        for j in range(int((run - 0.16) / 0.33)):
            at = start + along * (0.03 + 0.33 * j)
            m.loft(
                [
                    [
                        at + along * x + out * y + Vector((0, 0, z))
                        for x, z in [(0, -0.071), (0.163, -0.071), (0.289, 0.071), (0.126, 0.071)]
                    ]
                    for y in (0.023, 0.027)
                ],
                YELLOW,
            )


def floating(m, bounds, along):
    u0, v0, u1, v1 = bounds
    w, d = u1 - u0, v1 - v0
    # Closed pontoons under a narrow light edge. Seams run crosswise to the lip.
    nx, ny = (5, 1) if along else (1, 4)
    for i in range(nx):
        for j in range(ny):
            m.block(
                u0 + (i + 0.5) * w / nx,
                v0 + (j + 0.5) * d / ny,
                0,
                w / nx - 0.052,
                d / ny - 0.052,
                0.38,
                DEEP,
                0.04,
            )
    m.block((u0 + u1) / 2, (v0 + v1) / 2, 0.216, w, d, 0.052, TRIM)
    count = round((w if along else d) / 0.129)
    for i in range(count):
        for j in range(2):
            x, y = (
                ((i + 0.5) / count, (j + 0.5) / 2) if along else ((j + 0.5) / 2, (i + 0.5) / count)
            )
            a, b = (
                (w / count - 0.009, d / 2 - 0.036) if along else (w / 2 - 0.036, d / count - 0.009)
            )
            m.block(u0 + x * w, v0 + y * d, 0.256, a, b, 0.028, PLANK[(i * 7 + j + i // 7) % 4])
    if along:
        m.block((u0 + u1) / 2, (v0 + v1) / 2, 0.256, w, 0.032, 0.028, METAL)
    else:
        m.block((u0 + u1) / 2, (v0 + v1) / 2, 0.256, 0.032, d, 0.028, METAL)


def shore_lip(u):
    return -5 - 0.085 * u


def wall_u(v):
    p = FRAME["taper"]
    for (a, b), (c, d) in zip(p, p[1:]):
        if v >= d:
            return a + (c - a) * max(0, (v - b) / (d - b))
    return p[-1][0]


def court(m):
    # Pale apron, then a tapered timber court directly behind it. A stepped
    # planting bed follows the fence rather than cutting through the hull rack.
    left, right, back = FRAME["court"]
    lip = [(left, shore_lip(left)), (right, shore_lip(right))]
    deck = [(left, back), *lip, *FRAME["taper"]]
    slab(m, deck, 0.448, 1.15, "918774")
    for i in range(90):
        u = left + (right - left) * i / 90
        e = left + (right - left) * (i + 1) / 90 - 0.006
        slab(
            m,
            [(x, shore_lip(x) - dy) for x, dy in ((u, 0), (e, 0), (e, 1.75), (u, 1.75))],
            0.468,
            0.019,
            PLANK[i % 4],
        )
    # The long side converges at the gate. Cut each row against the plan
    # so that the planks stop at the retaining wall at each change of slope.
    edge = lambda u: shore_lip(u) - 1.76
    seam = -7.6
    slab(
        m,
        [(left, edge(left)), (right, edge(right)), (right, seam), (left, seam)],
        COURT_TOP,
        0.061,
        PAVING[0],
    )
    for j in range(142):
        v0 = seam + (back - seam) * j / 142
        v1 = seam + (back - seam) * (j + 1) / 142 + 0.007
        tint = "855d4c" if j % 20 < 2 else PAVING[(j + j // 7) % 4]
        slab(
            m, [(left, v0), (wall_u(v0), v0), (wall_u(v1), v1), (left, v1)], COURT_TOP, 0.061, tint
        )
    for j in range(3):
        m.block(-2.4, back - (j + 0.5) * 0.36, 0.36 - 0.145 * j, 3.95, 0.361, 0.293, STONE)
    # Concrete beds, plants and chain link on the hillside side.
    for j in range(3):
        y0 = -7.65 - j * 1.05
        y1 = -30.76
        a, b = wall_u(y0) + j * 0.58, wall_u(y1) + j * 0.58
        h = 0.88 + j * 0.46
        shape = [(a, y0), (a + 0.58, y0), (b + 0.58, y1), (b, y1)]
        slab(m, shape, h, h + 0.4, STONE)
        slab(
            m,
            [
                (a + 0.092, y0 - 0.27),
                (a + 0.49, y0 - 0.27),
                (b + 0.49, y1 + 0.27),
                (b + 0.092, y1 + 0.27),
            ],
            h + 0.018,
            0.023,
            "46392a",
        )
        for k in range(37):
            t = (k + 0.55) / 37
            x = a + (b - a) * t + 0.29
            y = y0 + (y1 - y0) * t
            for l in range(3):
                phi = 2.1 * l + k * 0.57
                m.rod(
                    (x, y, h + 0.015),
                    (
                        x + cos(phi) * 0.195,
                        y + sin(phi) * 0.29,
                        h + 0.11 + 0.105 * sin(phi * 4) ** 2,
                    ),
                    0.128,
                    ("567242", "447844", "789348")[(k + l) % 3],
                    0.027,
                    5,
                )
    start = Vector((wall_u(-7.65) + 1.48, -7.65, 1.76))
    end = Vector((wall_u(-30.76) + 1.48, -30.76, 1.76))
    line = end - start
    unit = line.normalized()
    for i in range(12):
        p = start + line * i / 11
        m.rod(p, p + Vector((0, 0, 1.68)), 0.038, DEEP)
    for h in (0.10, 1.65):
        m.rod(start + Vector((0, 0, h)), end + Vector((0, 0, h)), 0.028, DEEP)
    for i in range(-8, int(line.length / 0.19) + 1):
        for side in (-1, 1):
            lo, hi = max(0, i * 0.19), min(line.length, i * 0.19 + 1.52)
            if hi - lo < 0.01:
                continue

            def point(t):
                return start + unit * t + Vector((0, 0, 0.87 + (t - i * 0.19 - 0.76) * side))

            m.rod(point(lo), point(hi), 0.007, "334d44", sides=4)


def side_steps(m):
    # On the bank beyond the boathouse, separate from the planting beds
    # beside the kayak rack. Only the stair and return wall are clear in
    # the shore view. The rear taper lets the path meet the model ground.
    spec = FRAME["sideSteps"]
    a, b = spec["left"], spec["right"]
    front = spec["front"]
    w = b - a
    u = (a + b) / 2
    run, rise = spec["run"], spec["rise"]
    end = front - spec["count"] * run
    bend = end - spec["landing"]
    rear = bend - spec["ramp"]
    z = COURT_TOP + rise * spec["count"]
    m.block((-8.35 + a) / 2, (front - 6.97) / 2, 0.035, -8.35 - a, -6.97 - front, 0.95, STONE)
    m.block((-8.35 + b) / 2, (rear + front) / 2, 0.035, -8.35 - b, front - rear, 0.95, STONE)
    for j in range(spec["count"]):
        h = COURT_TOP + rise * (j + 1)
        m.block(u, front - (j + 0.5) * run, (h - 0.35) / 2, w, run, h + 0.35, "a09e95")
        m.block(u, front - j * run - 0.022, h - 0.021, w + 0.007, 0.069, 0.044, "cdc7b6")
    m.block(u, (end + bend) / 2, (z - 0.4) / 2, w, spec["landing"], z + 0.4, STONE)
    m.loft(
        [
            [(x, y, h) for y, h in ((bend, z), (rear, 0.014), (rear, -0.4), (bend, -0.4))]
            for x in (a, b)
        ],
        "a9a59d",
    )
    # Stone cheeks and coping. A guard along the raised outer edge.
    for x in (a - 0.13, b + 0.13):
        for p0, p1 in [
            ((front, 0.67), (end, z + 0.13)),
            ((end, z + 0.13), (bend, z + 0.13)),
            ((bend, z + 0.13), (rear, 0.15)),
        ]:
            (v, h), (y, t) = p0, p1
            m.loft(
                [
                    [(u_, q, r) for q, r in ((v, h), (y, t), (y, -0.39), (v, -0.39))]
                    for u_ in (x - 0.13, x + 0.13)
                ],
                "928d82",
            )
            strip(m, (x, v, h), (x, y, t), 0.31, 0.063, "c2bead")
    x = a - 0.13
    for y in (end, bend, bend - 2.7, bend - 5.4, bend - 8.1, bend - 10.8, rear):
        h = z + 0.13 - max(0, bend - y) / spec["ramp"] * (z - 0.014)
        m.rod((x, y, h), (x, y, h + 1.06), 0.034, DEEP)
    for off in (0.42, 1.01):
        m.rod((x, end, z + 0.13 + off), (x, bend, z + 0.13 + off), 0.031, DEEP)
        m.rod((x, bend, z + 0.13 + off), (x, rear, 0.144 + off), 0.031, DEEP)


def kayak_racks(m):
    for j, y in enumerate((-11.45, -16.38, -21.31, -26.24)):
        x = wall_u(y) - 1.28
        # Align the long boats with the splayed retaining wall.
        center = Vector((x, y, 0))
        axis = Vector((0.337, 0.942, 0))
        arm = Vector((-0.942, 0.337, 0))

        def p(t, d, z):
            return center + axis * t + arm * d + Vector((0, 0, z))

        for t in (-1.43, 1.43):
            for d in (-0.49, 0.49):
                m.rod(p(t, d, 0.509), p(t, d, 2.44), 0.046, DEEP)
            for k in range(3):
                strip(
                    m,
                    p(t, -0.63, 0.662 + k * 0.622),
                    p(t, 0.67, 0.662 + k * 0.622),
                    0.073,
                    0.091,
                    DEEP,
                )
            strip(m, p(t, -0.61, 0.552), p(t, 0.61, 0.552), 0.126, 0.082, DEEP)
        for k in range(3):
            h = 0.787 + k * 0.622
            shell = (
                ("e0c762", BLUE, TEAL),
                (RED, FIRE, IVORY),
                (RED, "bf3136", GOLD),
                ("ad2932", RED, FIRE),
            )[j][k]
            m.loft(
                [
                    [
                        p(
                            t * 2.16,
                            0.32 * (1 - 0.94 * t * t) * cos(r * tau / 10),
                            h + 0.126 * sin(r * tau / 10) + 0.095 * t**4,
                        )
                        for r in range(10)
                    ]
                    for t in [n / 9 for n in range(-9, 10)]
                ],
                shell,
                True,
            )
            m.loft(
                [
                    [
                        p(0.10 + 0.57 * cos(i * tau / 14), 0.225 * sin(i * tau / 14), height)
                        for i in range(14)
                    ]
                    for height in (h + 0.079, h + 0.145)
                ],
                DARK,
            )
            for sign in (-1, 1):
                m.rod(
                    p(1.1 * sign, 0, h + 0.105), p(1.1 * sign, 0, h + 0.141), 0.116, DARK, sides=10
                )


def parasol(m):
    x, y = FRAME["shade"]
    m.block(x, y, 0.326, 0.57, 0.57, 0.112, DEEP, 0.06)
    m.rod((x, y, 0.381), (x, y, 2.835), 0.032, METAL)
    for k in range(10):

        def points(a, dr):
            return [
                (x + (r + dr) * cos(a), y + (r + dr) * sin(a), z + dr)
                for r, z in ((0.035, 2.813), (0.66, 2.705), (1.245, 2.46), (1.245, 2.345))
            ]

        a, b = k * tau / 10, (k + 1) * tau / 10
        m.loft(
            [[*points(t, 0), *reversed(points(t, -0.012))] for t in (a, b)],
            RED if k % 2 else "dc4643",
        )
        m.rod((x, y, 2.31), (x + 0.87 * cos(a), y + 0.87 * sin(a), 2.59), 0.011, IVORY, sides=5)
    m.ball(x, y, 2.816, 0.062, 0.062, 0.044, FIRE)


def dock():
    m = Equipment()
    floating(m, FRAME["crossbar"], True)
    floating(m, FRAME["arm"], False)
    for a, b in [
        ((-7.3, -3.9), (7.3, -3.9)),
        ((7.3, -3.9), (7.3, 0)),
        ((7.3, 0), (-3.1, 0)),
        ((-3.1, 0), (-3.1, 11.8)),
        ((-3.1, 11.8), (-6.5, 11.8)),
        ((-6.5, 11.8), (-6.5, 0)),
        ((-6.5, 0), (-7.3, 0)),
        ((-7.3, 0), (-7.3, -3.9)),
    ]:
        warning(m, a, b)
    court(m)
    side_steps(m)
    kayak_racks(m)
    # Hinged plank across the water slot. Both ends overlap the landings.
    u0, v0, u1, v1 = FRAME["bridge"]

    def h(v):
        return 0.502 - (v - v0) * 0.208 / (v1 - v0)

    for i in range(11):
        x = u0 + (i + 0.5) * (u1 - u0) / 11
        strip(m, (x, v0, h(v0) - 0.012), (x, v1, h(v1) - 0.012), 0.112, 0.024, PLANK[i % 4])
    for v in (v0 + 0.05, v1 - 0.05):
        m.rod((u0, v, h(v)), (u1, v, h(v)), 0.019, METAL)
    # Cleats and independent bow/stern lines, with a clear break at the corner.
    for index, u, v, _ in DRAGONS:
        for sign in (-1, 1):
            a, b = (-6.31, 5.4 + sign * 4.3) if index != 3 else (7.11, -1.94 + sign * 1.62)
            if index != 2:
                m.rod((a, b, 0.269), (a, b, 0.343), 0.036, METAL)
                m.rod((a, b - 0.143, 0.343), (a, b + 0.143, 0.343), 0.028, METAL)
            else:
                a, b = -8.43, 5.6 + sign * 4.45
            m.rod(
                (a, b, 0.34), (u + (0.46 if u < 0 else -0.46), v + sign * 4.45, 0.384), 0.013, IVORY
            )
    parasol(m)
    return m


def shelter():
    """Folded roof and timber soffit above the glazed boathouse."""
    m = Equipment()
    w, d = FRAME["shelter"]["w"] / 2, FRAME["shelter"]["d"] / 2
    wall = "bf956e"
    # The concrete plinth meets the slope, with a small covered threshold.
    m.block(0, 0, -0.09, w * 2 + 0.29, d * 2 + 0.25, 1.194, "998b7b")
    m.block(0, 0, 1.665, w * 2 - 0.08, d * 2 - 0.08, 2.305, GLASS[0])
    for i in range(12):
        x = (i - 5.5) * 2 * w / 12
        for sign in [-1, 1]:
            m.block(x, sign * d, 1.84, w / 6 - 0.025, 0.074, 2.66, GLASS[(i + sign) % 3])
    for i in range(13):
        m.block((i - 6) * w / 6, d, 1.85, 0.054, 0.144, 2.74, DEEP)
    for i in range(28):
        y = (i - 13.5) * 2 * d / 28
        m.block(w, y, 1.83, 0.077, d / 14 - 0.02, 2.64, GLASS[(i + i // 4) % 3])
        m.block(w + 0.043, y + d / 28, 1.85, 0.115, 0.047, 2.72, DEEP)
    m.block(w, 0, 2.36, 0.17, d * 2, 0.066, DEEP)
    m.block(0, d, 2.36, 2 * w, 0.17, 0.066, DEEP)
    m.block(w, 0, 0.66, 0.161, d * 2, 0.26, DEEP)
    # Screen and brick on the return wall, with a continuous high window.
    m.block(-w, 0, 1.843, 0.17, d * 2, 2.71, wall)
    for q in (1, -1):
        m.block(q * (w + 0.058), -4.8, 1.43, 0.069, 9.74, 1.87, wall)
        for i in range(46):
            m.block(
                q * (w + 0.116),
                -9.55 + 0.12 * i,
                1.467,
                0.091,
                0.057,
                1.929,
                OAK if i % 4 else RUST,
            )
    for i in range(10):
        m.block(w + 0.104, -2.08, 0.625 + 0.181 * i, 0.034, 3.75, 0.017, TRIM)

    # A shallow central valley between swept wings, visible in the lake view.
    def height(x):
        return 3.44 + abs(x - 0.48) * (0.226 if x > 0.48 else 0.161)

    def roof(a, b, y, offset):
        return [(x, y, height(x) + offset) for x in (a, b)]

    for a, b in ((-3.87, 0.48), (0.48, 3.85)):
        m.loft(
            [roof(a, b, y, 0) + list(reversed(roof(a, b, y, 0.132))) for y in (-11.17, 11.65)], RUST
        )
        for y in (-11.17, 11.65):
            strip(m, (a, y, height(a) + 0.04), (b, y, height(b) + 0.04), 0.117, 0.197, "994e38")
        for i in range(48):
            y = -11.05 + i * 0.48
            strip(m, (a, y, height(a) - 0.078), (b, y, height(b) - 0.078), 0.107, 0.149, OAK)
        for i in range(26):
            x = a + (i + 0.5) * (b - a) / 26
            m.rod(
                (x, -11.169, height(x) + 0.143),
                (x, 11.65, height(x) + 0.143),
                0.019,
                "a4634e",
                sides=5,
            )
    for x in (-w, w):
        m.block(x, 0, (height(x) + 3.05) / 2, 0.16, 2 * d, height(x) - 3.046, OAK)
        for i in range(7):
            y = -d + 0.055 + i * (2 * d - 0.11) / 6
            m.block(x, y, (height(x) + 0.32) / 2, 0.158, 0.143, height(x) - 0.34, "634733")
    for i in range(30):
        x = (i - 14.5) * 2 * w / 30
        m.block(x, d, (3.15 + height(x)) / 2, 0.173, 0.156, height(x) - 3.144, GLASS[i % 3])
        if i % 3 == 1:
            m.block(x, d + 0.08, (3.15 + height(x)) / 2, 0.047, 0.059, height(x) - 3.144, DEEP)
    m.block(0.48, 0, 3.44, 0.147, 23, 0.153, DEEP)
    m.block(0, d + 0.084, 3.165, w * 2, 0.06, 0.077, DEEP)
    # Small outward-tilting awning windows and their dark frames.
    for i in (1, 4, 7, 10, 13):
        y = d - 0.35 - i * (d / 14)
        for t in (-0.296, 0.296):
            strip(m, (w + 0.079, y + t, 2.318), (w + 0.405, y + t, 1.595), 0.04, 0.045, METAL)
        for x_, z_ in ((w + 0.079, 2.318), (w + 0.405, 1.595)):
            m.block(x_, y, z_, 0.049, 0.643, 0.042, METAL)
        strip(m, (w + 0.079, y, 2.318), (w + 0.405, y, 1.595), 0.566, 0.027, "668b96")
    # Spare vests on the lake-facing rail under the short eave.
    m.rod((-1.98, d + 0.33, 2.04), (0.75, d + 0.33, 2.04), 0.033, METAL)
    for x in (-1.93, 0.71):
        m.rod((x, d + 0.33, 2.04), (x, d + 0.33, height(x) + 0.01), 0.023, DEEP)
    for i in range(5):
        x = -1.67 + 0.519 * i
        m.rod((x, d + 0.33, 2.048), (x, d + 0.33, 1.84), 0.017, METAL)
        m.block(x, d + 0.265, 1.517, 0.42, 0.099, 0.593, DEEP, 0.03)
        for sign in (-1, 1):
            m.block(
                x + 0.114 * sign,
                d + 0.362,
                1.52,
                0.184,
                0.163,
                0.606,
                "2762a7" if i % 2 else "3384bd",
                0.048,
            )
        for h in (1.4, 1.56):
            m.block(x, d + 0.451, h, 0.426, 0.027, 0.043, DEEP)
            m.block(x, d + 0.47, h, 0.064, 0.025, 0.051, METAL)
    for x in (-1.87, -0.37, 1.44):
        for y in (d + 0.26, d + 0.57):
            m.block(x, y, 0.718, 0.082, 0.071, 0.435, DEEP)
    for y in (d + 0.265, d + 0.435, d + 0.605):
        m.block(-0.21, y, 0.96, 3.614, 0.153, 0.055, OAK)
    # Blue life jackets with black buckles on the rail beneath the eave.
    m.rod((w + 0.47, -9.34, 2.22), (w + 0.47, -3.92, 2.22), 0.034, METAL)
    for y in (-9.33, -3.94):
        m.rod((w + 0.47, y, 2.22), (w + 0.47, y, height(w + 0.47) + 0.01), 0.022, DEEP)
    for i in range(9):
        y = -9.03 + 0.578 * i
        m.rod((w + 0.47, y, 2.22), (w + 0.47, y, 2), 0.017, METAL)
        for sign in (-1, 1):
            m.rod((w + 0.47, y, 2.032), (w + 0.47, y + sign * 0.205, 1.904), 0.026, DEEP)
            m.block(
                w + 0.49,
                y + 0.113 * sign,
                1.614,
                0.158,
                0.19,
                0.622,
                BLUE if i % 3 else "245a8d",
                0.04,
            )
        m.block(w + 0.386, y, 1.57, 0.083, 0.432, 0.556, DEEP, 0.036)
        for h in (1.49, 1.66):
            m.block(w + 0.58, y, h, 0.033, 0.456, 0.049, DEEP)
            m.block(w + 0.602, y, h, 0.018, 0.078, 0.061, METAL)
    # A few folding stools and spare blades visible behind the timber posts.
    for y in (0.7, 1.86, 4.15):
        for side in (-1, 1):
            for dx in (-0.176, 0.176):
                m.rod(
                    (w + 0.49 + dx, y + 0.196 * side, 0.512),
                    (w + 0.49 + dx, y - 0.196 * side, 0.97),
                    0.019,
                    OAK,
                )
        m.block(w + 0.49, y, 0.987, 0.423, 0.45, 0.055, TRIM)
    return m


def dragon():
    m = Equipment()
    # One continuous open gunwale wrapping a hollow hull. Positive x is the bow.
    rings = []
    for i in range(25):
        t = (i - 12) / 12
        x = 6.04 * t
        w = 0.575 - 0.49 * abs(t) ** 3.5
        z = 0.21 * abs(t) ** 5
        rings.append(
            [
                (x, s * w, z + h)
                for s, h in [
                    (-1, 0.37),
                    (-0.98, 0.29),
                    (-0.78, -0.045),
                    (-0.48, -0.128),
                    (0.48, -0.128),
                    (0.78, -0.045),
                    (0.98, 0.29),
                    (1, 0.37),
                    (0.88, 0.37),
                    (0.66, 0.04),
                    (-0.66, 0.04),
                    (-0.88, 0.37),
                ]
            ]
        )
    m.loft(
        rings, [IVORY, IVORY, RED, RED, RED, IVORY, IVORY, IVORY, "d9d7ca", WOOD, "d9d7ca", IVORY]
    )
    for j in range(-4, 5):
        x = j * 0.98
        m.block(x, 0, 0.238, 0.285, 1.075 - 0.85 * abs(x / 6.04) ** 3.5, 0.07, WOOD, 0.025)
    for side in (-1, 1):
        for j in range(37):
            x = (j - 18) * 0.265
            w = 0.575 - 0.49 * abs(x / 6.04) ** 3.5
            y = side * 0.91 * w
            z = 0.148 + 0.21 * abs(x / 6.04) ** 5
            m.rod((x - 0.062, y, z + 0.061), (x, y, z - 0.014), 0.017, GOLD, sides=5)
            m.rod((x, y, z - 0.014), (x + 0.062, y, z + 0.061), 0.017, GOLD, sides=5)
        for x in (-4.5, 4.5):
            m.rod((x, 0, 0.32), (x, side * 0.46, 0.32), 0.04, IVORY)
    # Gold-edged drum on a raised support.
    m.block(4.78, 0, 0.26, 0.73, 0.731, 0.08, RED)
    m.rod((4.78, 0, 0.29), (4.78, 0, 0.735), 0.285, RED, 0.33, 18)
    for z, r in ((0.33, 0.304), (0.706, 0.343)):
        m.rod((4.78, 0, z), (4.78, 0, z + 0.037), r, GOLD, sides=18)
    m.rod((4.78, 0, 0.744), (4.78, 0, 0.762), 0.321, IVORY, sides=18)
    # Stylised polychrome dragon prow and raised tail.
    m.rod((5.76, 0, 0.32), (6.18, 0, 0.98), 0.173, FIRE, 0.118, 12)
    m.ball(6.22, 0, 1.04, 0.225, 0.177, 0.186, TEAL)
    m.ball(6.44, 0, 1.026, 0.191, 0.143, 0.105, BLUE)
    m.ball(6.44, 0, 0.936, 0.168, 0.123, 0.041, RED)
    for side in (-1, 1):
        m.ball(6.275, side * 0.157, 1.093, 0.061, 0.037, 0.062, IVORY)
        m.ball(6.299, side * 0.183, 1.092, 0.028, 0.021, 0.033, DARK)
        m.rod((6.17, side * 0.091, 1.14), (5.959, side * 0.175, 1.369), 0.044, GOLD, 0.014)
        m.rod((6.51, side * 0.088, 1.042), (6.21, side * 0.344, 0.923), 0.018, GOLD, 0.008)
        m.rod((6.19, side * 0.108, 1.058), (5.869, side * 0.177, 1.098), 0.089, RED, 0.013)
    m.rod((-5.81, 0, 0.35), (-6.3, 0, 0.842), 0.10, RED, 0.055)
    for j in (-1, 0, 1):
        m.rod(
            (-6.21, 0, 0.78),
            (-6.51, j * 0.107, 0.955 - 0.062 * abs(j)),
            0.059,
            TEAL,
            0.015,
        )
    return m


def small_craft(color, board=False):
    m = Equipment()
    rings = []
    length = 1.71 if board else 2.21
    for i in range(17):
        t = (i - 8) / 8
        w = (0.405 - 0.356 * abs(t) ** 4) if board else (0.323 - 0.305 * abs(t) ** 1.75)
        z = (0.084 if board else 0.141) * abs(t) ** 4
        profile = (
            [
                (-1, 0.093),
                (-0.93, -0.045),
                (0.93, -0.045),
                (1, 0.093),
                (0.88, 0.121),
                (-0.88, 0.121),
            ]
            if board
            else [
                (-1, 0.089),
                (-0.72, -0.071),
                (0, -0.13),
                (0.72, -0.071),
                (1, 0.089),
                (0.696, 0.151),
                (0, 0.177),
                (-0.696, 0.151),
            ]
        )
        rings.append([(length * t, w * a, z + b) for a, b in profile])
    m.loft(rings, [BLUE, BLUE, BLUE, IVORY, IVORY, IVORY] if board else color)
    if board:
        m.block(-0.20, 0, 0.139, 2.04, 0.599, 0.038, BLUE, 0.105)
        for i in range(-3, 4):
            m.block(-0.20, i * 0.067, 0.163, 1.85, 0.016, 0.012, LIGHT)
    else:
        m.ball(-0.09, 0, 0.187, 0.499, 0.239, 0.064, DARK)
        m.block(-0.442, 0, 0.247, 0.084, 0.323, 0.18, DARK, 0.033)
        for x in (-1.122, 1.20):
            m.rod((x, 0, 0.154), (x, 0, 0.205), 0.135, DARK, sides=14)
        for side in (-1, 1):
            m.rod((0.47, 0.165 * side, 0.185), (0.95, -0.163 * side, 0.188), 0.012)
    # Single and double blade paddles resting on the deck.
    h = 0.21 if board else 0.292
    m.rod((-0.981, 0.107, h), (0.981, -0.107, h), 0.019)
    for side in [1] if board else [-1, 1]:
        m.ball(side * 0.896, -side * 0.103, h, 0.214, 0.085, 0.024, DARK)
    if board:
        m.rod((-0.98, 0.04, h), (-0.98, 0.168, h), 0.021)
    return m


def buoys():
    m = Equipment()
    # Three parallel lines follow the pier towards the skyline, beyond the boats.
    for x in (-6, 0, 6):
        for j in range(5):
            v = 24 + 7 * j
            m.ball(x, v, 0.047, 0.183, 0.183, 0.157, RED if j % 2 == 0 else IVORY)
            if j == 4:
                m.rod((x, v, 0.06), (x, v, 0.779), 0.015, IVORY)
                m.block(x - 0.111, v, 0.697, 0.223, 0.014, 0.148, RED)
    return m


def build(folder):
    sources = json.loads((SOURCES / "sources.json").read_bytes())
    for ref in sources:
        if hashlib.sha256((SOURCES / ref["file"]).read_bytes()).hexdigest() != ref["sha256"]:
            raise ValueError("Siyuan Valley reference differs: " + ref["file"])
    materials = {}
    objects = []

    def add(m, *args):
        objects.append(m.emit(folder, materials, *args))

    add(dock(), "折角浮台与艇场", TRIM)
    for i, u, v, angle in DRAGONS:
        m = dragon()
        m.block(5.43, 0, 0.671, 0.378, 0.055, 0.48, IVORY)
        if i == 1:
            m.block(5.43, 0, 0.679, 0.066, 0.068, 0.331, RED)
        else:
            for dz in (-0.146, 0, 0.146):
                m.block(5.43, 0, 0.679 + dz, 0.21, 0.068, 0.044, RED)
            for face in (-1, 1):
                for s in (-1, 1):
                    m.block(
                        5.43 - (s if i == 2 else 1) * face * 0.082,
                        face * 0.032,
                        0.679 + 0.073 * s,
                        0.047,
                        0.013,
                        0.145,
                        RED,
                    )
        add(m, f"龙舟 {i}", IVORY, u, v, radians(angle))
    for i, (u, v, angle) in enumerate(FRAME["kayaks"]):
        color = (GOLD, RED, TEAL, BLUE)[i]
        add(small_craft(color), f"单人皮艇 {i+1}", color, u, v, radians(angle))
    for i, (u, v, angle) in enumerate(FRAME["boards"]):
        add(small_craft(BLUE, True), f"立式桨板 {i+1}", IVORY, u, v, radians(angle))
    # Training lanes run west. They follow the outlook, not the axis of either arm.
    add(buoys(), "水道浮标", RED, 0, 0, radians(PLAN["bearingDeg"] - FRAME["bearingDeg"]))
    add(shelter(), "折檐船屋与救生衣", OAK, *SHELTER)
    return {
        "name": "思源谷水库龙舟队水上训练基地",
        "targetGameXYZ": TARGET,
        "anchorGameXYZ": [ANCHOR[0], ANCHOR[2], -ANCHOR[1]],
        "waterWay": 152570681,
        "equipment": {
            "floatingDock": 1,
            "shoreShelter": 1,
            "storedHulls": 12,
            "lifeVests": 14,
            "dragonBoats": len(DRAGONS),
            "kayaks": 4,
            "paddleboards": 2,
            "buoys": 15,
        },
        "objects": len(objects),
        "triangles": sum(len(o.data.loop_triangles) for o in objects),
        "sources": [
            "https://www.bilibili.com/video/BV1GDHzzME9k/?t=221",
            "https://tyjxb.xmu.edu.cn/info/1042/14798.htm",
            "https://www.youtube.com/watch?v=1sNiuwTZXDk&t=346s",
            *dict.fromkeys(r["page"] for r in sources),
        ],
        "referenceIndex": "data/survey/watersports/recent.md",
        "assumptions": "横台、窄搭板、水隙和单侧支臂按厦门大学舟艇协会纳新航拍与卫星图交叉比对。船屋折檐、艇架、花池与围网按水上课程及环库影像建模。开口朝双子塔和颂恩楼，长臂朝西南。岸位、尺寸、配色、船只停放与数量为模型估计，侧阶背后的顺坡接道按游戏地形补足，详见 data/survey/watersports/location.md。",
    }
