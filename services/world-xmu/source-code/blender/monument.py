"""Static portrait of the standing bronze at Qunxian. Camera-facing pattern
coordinates are in cm (right, forward, height above the bronze shoe plate).
Run in Blender 4.5 with the Ma Shan Zheng OFL font path after --.
"""

from pathlib import Path
import bpy, bmesh, sys, math, random
from math import sin, cos, pi, sqrt, exp
from mathutils import Vector, Matrix
from mathutils.noise import noise

root = Path(__file__).resolve().parents[2]
font = (
    Path(sys.argv[sys.argv.index("--") + 1])
    if "--" in sys.argv
    else root / "models/fonts/MaShanZheng.ttf"
)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"
sc.render.engine = "CYCLES"
sc.cycles.samples = 10
sc.cycles.use_denoising = True
sc.world = bpy.data.worlds.new("Sky")
sc.world.color = (0.18, 0.24, 0.36)
col = bpy.data.collections.new("群贤广场 · 陈嘉庚铜像")
sc.collection.children.link(col)
random.seed(17)
materials = {}
for name, rgb, metal, rough in [
    ("Cast", 0x514F49, 0.6, 0.48),
    ("Recess", 0x26292B, 0.46, 0.55),
    ("Burnish", 0x625D52, 0.61, 0.35),
    ("Vein", 0x383C3C, 0.54, 0.46),
    ("Stone", 0x897971, 0.13, 0.44),
    ("Basalt", 0x393941, 0.15, 0.34),
    ("Letters", 0xE5BA6E, 0.28, 0.37),
]:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    p = nodes.get("Principled BSDF")
    m.diffuse_color = p.inputs["Base Color"].default_value = tuple(
        ((rgb >> i & 255) / 255) ** 2.2 for i in (16, 8, 0)
    ) + (1.0,)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if name != "Letters":
        tex = nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 132 if name == "Stone" else 85
        tex.inputs["Detail"].default_value = 4
        coords = nodes.new("ShaderNodeTexCoord")
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value = 0.003
        bump.inputs["Strength"].default_value = 0.64
        links = m.node_tree.links
        links.new(coords.outputs["Object"], tex.inputs["Vector"])
        links.new(tex.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], p.inputs["Normal"])
    materials[name] = m
height = 3.12


def anchor(v):
    x, y, z = v
    return (x * 0.01, -y * 0.01, z * 0.01 + height)


def add(name, V, F, mat="Cast", smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(list(map(anchor, V)), [], F)
    mesh.materials.append(materials[mat])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    for f in mesh.polygons:
        f.use_smooth = smooth and len(f.vertices) < 6
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    obj.color = materials[mat].diffuse_color
    return obj


def signed(x, p):
    return math.copysign(abs(x) ** p, x)


def loft(name, rings, mat="Cast", closed=False):
    n = len(rings[0])
    count = len(rings)
    v = [p for ring in rings for p in ring]
    f = []
    for i in range(count if closed else count - 1):
        j = (i + 1) % count
        for a in range(n):
            b = (a + 1) % n
            f.append((i * n + a, i * n + b, j * n + b, j * n + a))
    if not closed:
        f += [list(reversed(range(n))), list(range(len(v) - n, len(v)))]
    return add(name, v, f, mat)


def outline(name, rows, mat="Cast", n=32, p=1, f=None):
    # z, radius x/y, offset x/y
    rings = []
    for z, w, d, x, y in rows:
        rr = []
        for i in range(n):
            a = 2 * pi * i / n
            v = (x + w * signed(sin(a), p), y + d * signed(cos(a), p), z)
            rr.append(f(*v, a) if f else v)
        rings.append(rr)
    return loft(name, rings, mat)


def oval(name, center, size, mat="Cast", n=16, angle=0, tilt=0):
    M = Matrix.Rotation(angle, 3, "Y") @ Matrix.Rotation(tilt, 3, "X")

    def rotate(x, y, z, a):
        return Vector(center) + M @ Vector((x, y, z))

    w, d, h = size
    return outline(
        name,
        [
            (h * sin(a), w * cos(a), d * cos(a), 0, 0)
            for i in range(n // 2 + 1)
            for a in [(i * 2 / n - 0.5) * 3.134]
        ],
        mat,
        n,
        1,
        rotate,
    )


def tube(name, pts, r=0.5, mat="Cast", n=9, axis=(1, 0, 0), p=1):
    if name in {"耳轮", "对耳轮", "鼻翼", "眉弓"}:
        smooth = []
        for i in range(len(pts) - 1):
            a, b, c, d = [pts[max(0, min(len(pts) - 1, i + n))] for n in (-1, 0, 1, 2)]
            for j in range(5):
                t = j / 5
                smooth.append(
                    tuple(
                        y
                        + 0.5
                        * t
                        * (
                            z
                            - x
                            + t
                            * (2 * x - 5 * y + 4 * z - w + t * (3 * y - 3 * z + w - x))
                        )
                        for x, y, z, w in zip(a, b, c, d)
                    )
                )
        pts = smooth + [pts[-1]]
    rings = []
    u = Vector(axis)
    for i, row in enumerate(pts):
        v = Vector(row[:3])
        width = row[3] if len(row) > 3 else r
        dep = row[4] if len(row) > 4 else width
        direction = (
            Vector(pts[min(i + 1, len(pts) - 1)][:3]) - Vector(pts[max(0, i - 1)][:3])
        ).normalized()
        u = u - u.dot(direction) * direction
        if u.length < 0.0001:
            u = direction.orthogonal()
        u.normalize()
        b = direction.cross(u)
        rings.append(
            [
                v + u * signed(cos(a), p) * width + b * signed(sin(a), p) * dep
                for j in range(n)
                for a in [2 * pi * j / n]
            ]
        )
    return loft(name, rings, mat)


def slab(name, pts, d, mat="Cast", rim=0.24):
    n = len(pts)
    v = pts + [(x, y - d, z) for x, y, z in pts]
    f = [list(range(n)), list(range(n, 2 * n))] + [
        (i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)
    ]
    o = add(name, v, f, mat, False)
    if rim:
        mod = o.modifiers.new("圆边", "BEVEL")
        mod.width = rim * 0.01
        mod.segments = 2
    return o


def block(name, x, y, z, w, d, h, mat="Stone", rim=0.43):
    return slab(
        name,
        [
            (x + s * w / 2, y + d / 2, z + j * h / 2)
            for s, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        ],
        d,
        mat,
        rim,
    )


block("底座阴影缝", 0, 0, -278, 197, 197, 29, "Basalt")
block("花岗石题刻台座", 0, 0, -147, 211, 211, 239, "Stone", 0.78)
block("台座收分", 0, 0, -20.25, 182, 182, 14.5)
block("铜像足台", 0, 0, -6.5, 132, 102, 13, "Basalt")
# Blended leg creases, pressed centre ridges and turned cuffs
for s in (-1, 1):
    x = s * 21
    oval("皮鞋", (x, 9, 4.8), (18.7, 32, 5.88), n=28)
    outline(
        "鞋面",
        [
            (1, 18.1, 31, x, 8),
            (6, 18.3, 31.6, x, 8),
            (8, 17.4, 29, x, 6),
            (10.5, 16.85, 25, x, 2),
            (13.2, 16, 21, x, 0),
            (19, 15.8, 19.4, x, 0),
        ],
        "Cast",
        24,
        0.78,
    )
    outline("鞋底", [(0, 18.6, 31.9, x, 8), (1.8, 18.85, 32, x, 8)], "Vein", 26, 0.8)

    def crease(u, v, z, a):
        k = exp(-(((z - 22) / 12) ** 2)) + 0.45 * exp(-(((z - 93) / 12) ** 2))
        return (
            u + (0.5 * sin(a * 5 + z * 0.12) + 1.1 * cos(z * 0.42 + a * 2)) * k,
            v + 2.2 * max(0, cos(a)) ** 28 + k * 1.34 * sin(z * 0.51 + a * 1.21),
            z,
        )

    rows = [
        (9, 18.1, 20.1, x, 0),
        (17, 18.51, 20.48, x, 0),
        (21, 18, 20, x, 0),
        (24, 17.37, 19.77, x, 0),
        (27, 17.51, 19.97, x, 0),
        (34, 17.87, 20.36, x, 0),
        (66, 17.5, 21.2, x, 0),
        (83, 17.69, 21.25, x, 0),
        (87, 17.51, 20.72, x, 0),
        (94, 17.6, 21.89, x, 0),
        (99, 17.83, 21.74, x, 0),
        (107, 18, 21.4, x, 0),
        (135, 19, 22.4, 20 * s, 0.3),
        (157, 20.4, 23, 20 * s, 0.4),
        (175, 20.42, 23.84, 20 * s, 0),
    ]
    outline("西裤", rows, n=32, p=0.8, f=crease)
    outline(
        "裤脚翻边",
        [
            (8, 18.55, 20.8, x, 0),
            (9, 18.8, 21.2, x, 0),
            (16, 18.76, 21.22, x, 0),
            (16.65, 18.32, 20.54, x, 0),
        ],
        n=32,
        p=0.78,
    )
    tube(
        "裤缝",
        [(x, 21.4, 17), (x, 23, 34), (x, 23.89, 88), (x, 24.12, 113), (x, 25, 154)],
        0.44,
        "Burnish",
    )
# Vest, shirt front, tie and two draped fronts of the coat
outline(
    "西服主体",
    [
        (151, 40, 23.9, 0, 0),
        (153.2, 41, 24, 0, 0),
        (180, 41.5, 24.9, 0, 0.3),
        (205, 41.8, 25.3, 0, 1),
        (222, 43.2, 25.5, 0, 1.1),
        (249, 45.4, 26.3, 0, 0.7),
        (269, 50.3, 24.8, 0, 0.2),
        (280, 51.6, 22.5, 0, 0),
        (284, 49, 20.5, 0, 0),
        (295, 18, 18, 0, 0.1),
        (301, 13.7, 14, 0, 0),
    ],
    n=44,
    p=0.77,
)
outline(
    "颈部",
    [
        (287, 16.21, 15, 0, 0.3),
        (299, 15.66, 16, 0, 0.5),
        (308, 15.83, 16.7, 0, 0.4),
        (315, 14.9, 16.5, 0, 0),
    ],
    n=32,
)
slab(
    "衬衫",
    [
        (-16, 22, 286),
        (-9, 28, 257),
        (0, 30, 247),
        (10, 28, 257),
        (16, 22, 286),
        (0, 18, 295),
    ],
    3,
    "Vein",
)
outline(
    "领结",
    [
        (277, 2.47, 1, 0, 26.1),
        (281.2, 4.12, 1.94, 0, 24.9),
        (284.4, 3.8, 2.4, 0, 23.25),
    ],
    "Burnish",
    16,
    0.56,
)
outline(
    "领带",
    [(246, 1.8, 1.7, 0, 29), (260, 6.43, 2.73, 0, 28.6), (277, 2.65, 1.43, 0, 26.19)],
    "Cast",
    18,
    0.77,
)
for s in (-1, 1):

    def mir(rows):
        return [(s * x, y, z) for x, y, z in rows]

    slab(
        "衬衫领",
        mir(
            [
                (0, 23, 285),
                (4, 26, 282),
                (10.2, 28.5, 271),
                (17, 23, 288),
                (15, 15, 298),
            ]
        ),
        3.6,
        "Burnish",
    )
    slab(
        "马甲",
        mir(
            [
                (1, 28, 170),
                (17, 26, 230),
                (15, 27, 264),
                (0, 32.4, 249),
                (-2.4, 31.3, 240),
                (-2.8, 29.4, 173),
            ]
        ),
        6,
    )
    # Outer fronts follow the rounded tailoring line.
    rings = []
    for z, y, k, w in [
        (151, 30, 7, 35),
        (153, 31, 5.6, 37),
        (170, 31.2, 5.57, 37),
        (193, 31.9, 5, 39),
        (215, 33.1, 4.8, 39),
        (235, 33.2, 6.9, 40),
        (257, 31, 10.5, 42),
        (276, 26, 14.1, 43),
        (283, 22, 15, 41),
    ]:
        pts = [
            (s * (k + (w - k) * j / 10), y - (y - 14) * (j / 10) ** 1.7, z)
            for j in range(11)
        ]
        rings.append(pts + [(x, b - 8, c) for x, b, c in reversed(pts)])
    loft("西装门襟", rings)
    slab(
        "戗驳领",
        mir(
            [
                (5, 34.2, 218),
                (12.71, 33.12, 245),
                (16.41, 29.68, 268),
                (16, 22, 292),
                (32, 21.23, 274),
                (24.11, 26.67, 272),
                (31.88, 24.6, 268),
            ]
        ),
        5.2,
        "Cast",
        0.51,
    )
    tube(
        "驳头边",
        mir([(5.7, 34.3, 219), (31.88, 24.7, 268), (24.1, 26.8, 272)]),
        0.43,
        "Burnish",
    )
    slab(
        "口袋盖",
        mir([(16, 29.4, 192), (37, 19.1, 191), (37.2, 18.8, 182), (15.8, 29.12, 183)]),
        3.52,
    )
    tube("缉线", mir([(15.8, 29.25, 183), (37.2, 19.15, 182)]), 0.49, "Vein")
for i in range(4):
    oval("马甲扣", (0, 32.2 - 0.52 * i, 244 - i * 12), (1.21, 0.98, 1.26), "Burnish")
for z in (185, 212):
    oval("衣扣", (-9.82, 33.26, z), (2.42, 1.62, 2.52), "Burnish")


# Horizontal cranial cross-sections, inset sockets and asymmetric malar planes
def bell(d, r):
    return exp(-((d / r) ** 2))


skull = [
    (294, 6, 7.2, 11),
    (295, 8.3, 11.5, 8),
    (297, 11, 15.25, 5),
    (300, 13.5, 17, 3.4),
    (303, 14.5, 18, 1.9),
    (308, 15.2, 19.4, 1.35),
    (312, 16.15, 20, 1),
    (318, 17.45, 21.2, 0.1),
    (322, 17.58, 21.67, -0.45),
    (326, 17.54, 21.4, -0.72),
    (330, 17.3, 21.7, -0.78),
    (335, 17, 21.36, -1.06),
    (339, 16.2, 20.11, -1.4),
    (342, 14.58, 18, -1.61),
    (345, 11.4, 14.38, -1.82),
    (347.5, 8.34, 10.3, -1.33),
    (349, 3.7, 6, -1.52),
    (349.65, 0.4, 0.8, -1.61),
]


def cranium(z):
    for j, ((a, *p), (b, *q)) in enumerate(zip(skull, skull[1:])):
        if z <= b:
            t = (z - a) / (b - a)
            before = skull[max(0, j - 1)]
            after = skull[min(len(skull) - 1, j + 2)]
            return [
                r
                + (s - r) * t * t * (3 - 2 * t)
                + t
                * (1 - t)
                * (b - a)
                * (
                    (1 - t) * (s - before[i + 1]) / (b - before[0])
                    - t * (after[i + 1] - r) / (after[0] - a)
                )
                for i, (r, s) in enumerate(zip(p, q))
            ]
    return skull[-1][1:]


def relief(x, z):
    u = abs(x)

    def g(cx, cz, dx, dz):
        return bell(u - cx, dx) * bell(z - cz, dz)

    v = -3.32 * g(7.15, 325.6, 4.91, 3.16) + 1.91 * g(
        7, 329.3 - 0.12 * (u - 6), 5.23, 1.22
    )
    v += 0.82 * g(7.2, 322.94 - 0.032 * (u - 6) ** 2, 3.94, 0.92) - 0.38 * g(
        7.3, 321.6 - 0.079 * u, 4.1, 0.56
    )
    # Continuous folded lids, tarsal sulcus and lower tear trough.
    a = (u - 7.28) / 4.19
    f = max(0.0, 1 - a * a)
    lid = 325.34 - 0.19 * a
    v += 1.55 * g(7.21, lid, 3.28, 1.77)
    v += 0.96 * f * bell(z - lid - 1.26 * f, 0.61)
    v -= 0.42 * f * bell(z - lid - 1.99 * f, 0.38)
    v += 0.49 * f * bell(z - lid + 0.86 * f, 0.5)
    v -= 0.32 * g(7.04, lid + 0.12, 0.86, 0.7)
    v += 0.69 * g(6.9, 329.6 - 0.06 * (u - 6) ** 2, 4.91, 1.18)
    v += 1.72 * g(11, 318.85, 4.8, 3.88) - 1.57 * g(12.9, 312.1, 3, 5)
    v += (
        4.24 * g(0, 319.4, 2.12, 7.95)
        + 3.1 * g(0, 317.87, 2.47, 1.78)
        + 0.73 * g(0, 328, 2.13, 2.57)
    )
    v += 2.45 * g(3.14, 316.83, 1.29, 1.29) - 0.82 * g(0, 314.84, 3.11, 0.61)
    v += 1.12 * g(3.46, 312.3, 4.54, 2.75) - 0.34 * g(0, 313.8, 0.55, 1.6)
    v -= 1.08 * g(5.1 + 0.37 * (316 - z), 311, 0.78, 5.37)
    v += 0.97 * g(3.1, 310.24 - 0.023 * u * u, 3.25, 0.8) + 0.89 * g(
        0, 308.07, 4.89, 0.91
    )
    v -= 0.74 * g(0, 309.33 - 0.015 * u * u, 6.2, 0.27) + 1.03 * g(0, 306, 4.9, 1)
    v += 2.43 * g(0, 302, 6.44, 3.47) - 0.53 * g(8.8, 301.1, 1.5, 2.7)
    for i in range(3):
        v -= 0.22 * g(1, 333.2 + 2 * i - 0.012 * u * u, 10, 0.23)
    return v


def face(x, y, z, a):
    f = max(0, cos(a))
    r = noise(Vector((x * 0.56, y * 0.56, z * 0.56))) * 0.124
    return x + r * sin(a), y + relief(x, z) * min(1, 1.5 * f) + r * cos(a), z


def surface(x, z):
    w, d, c = cranium(z)
    return c + d * max(0, 1 - abs(x / w) ** (2 / 0.91)) ** (0.91 / 2) + relief(x, z)


outline(
    "面部 · 眼窝眉骨颧弓与鼻唇",
    [
        (z, w, d, 0, c)
        for i in range(187)
        for z in [294 + 55.65 * i / 186]
        for w, d, c in [cranium(z)]
    ],
    n=216,
    p=0.91,
    f=face,
)
for s in [-1, 1]:
    # The lowered lids have cast edges instead of a painted pupil.
    def detail(name, coords, material="Cast"):
        tube(
            name,
            [(s * x, surface(s * x, z) + y, z, r) for x, z, y, r in coords],
            0.29,
            material,
            9,
            (0, 1, 0),
        )

    # The shaded opening is flush with the face. All three surfaces follow
    # the same socket contour instead of protruding beyond the cheek.
    for k in [1, -1]:
        detail(
            "上眼睑" if k == 1 else "下眼睑",
            [
                (
                    7.28 + 4.18 * t,
                    325.34 - 0.19 * t + k * (1 - t * t) * (1.16 if k == 1 else 0.68),
                    0.015,
                    0.06 + (0.34 if k == 1 else 0.16) * (1 - t * t),
                )
                for j in range(35)
                for t in [j / 17 - 1]
            ],
        )
    rings = []
    for j in range(35):
        t = (j / 17 - 1) * 0.994
        x = 7.28 + 4.18 * t
        line = 325.34 - 0.19 * t
        edge = []
        for i in range(13):
            v = i / 12
            z = line + (-0.67 + 1.72 * v) * (1 - t * t)
            edge.append(
                (s * x, surface(x, z) + 0.078 + 0.13 * sin(pi * v) * (1 - t * t), z)
            )
        rings.append(edge + [(xx, yy - 0.41, zz) for xx, yy, zz in reversed(edge)])
    loft("眼裂", rings, "Vein")
    detail(
        "上睫眼线",
        [
            (
                7.28 + 3.88 * t,
                325.4 - 0.19 * t + 0.81 * (1 - t * t),
                0.16,
                0.052 + 0.11 * (1 - t * t),
            )
            for j in range(31)
            for t in [j / 15 - 1]
        ],
        "Recess",
    )
    detail(
        "眼神",
        [
            (x, 325.52, 0.16, 0.14 + 0.52 * bell(x - 7.14, 0.64))
            for j in range(12)
            for x in [6.41 + j * 0.126]
        ],
        "Recess",
    )
    detail(
        "鼻翼",
        [
            (1.3, 316.1, 0.13, 0.24),
            (2.81, 316.86, 0.03, 0.82),
            (4.05, 316.6, 0.13, 0.71),
            (4.32, 315.63, 0, 0.31),
        ],
    )
    oval(
        "鼻孔",
        (s * 2.19, 23.72, 315.83),
        (1.26, 0.51, 0.47),
        "Recess",
        14,
        angle=0.25 * s,
        tilt=-0.33,
    )
    for j in range(14):
        t = j / 14
        x = 0.03 + 6.94 * t + 0.09 * sin(7 * j)
        detail(
            "短髭",
            [
                (x, 314.66 - 2.38 * t + 0.27 * sin(j * 2), -0.04, 0.14),
                (x + 0.36, 313.1 - 1.95 * t, -0.09, 0.43 + 0.06 * cos(3 * j)),
                (x + 0.45, 311.37 - 1.41 * t * t + 0.2 * sin(j), -0.01, 0.12),
            ],
            "Cast" if j % 4 else "Vein",
        )
    ear = s * 17.37
    oval("耳廓", (ear, 0.36, 316.73), (2.95, 3.81, 6.84), angle=0.27 * s)
    oval(
        "耳甲腔", (s * 18.28, 3.18, 317.73), (1.83, 0.75, 3.56), "Vein", angle=0.23 * s
    )
    tube(
        "耳轮",
        [
            (s * x, y, z, w)
            for x, y, z, w in [
                (16.1, 4.55, 321, 0.52),
                (18.4, 3.4, 323.5, 0.87),
                (20.1, 2.6, 323, 0.88),
                (20.69, 2.17, 320.46, 0.83),
                (20.37, 2.32, 316, 0.76),
                (18.1, 2.96, 310.77, 0.84),
                (16.05, 3.27, 311.14, 0.73),
            ]
        ],
    )
    tube(
        "对耳轮",
        [(s * 17, 4.16, 315), (s * 19.17, 4.14, 318.25), (s * 18, 4.12, 320.21)],
        0.57,
    )
detail(
    "唇缝",
    [(x, 309.37 - 0.016 * x * x, 0.14, 0.13 + 0.21 * bell(x, 4)) for x in range(-7, 8)],
    "Recess",
)


# Hair starts high above the brow, drops behind the ear and parts on the right.
def hair(a, t, b=0):
    z0 = 320 + 22.46 * cos(a) + 2.4 * sin(a) ** 2 + 0.71 * sin(a * 4)
    z = z0 + (349.64 - z0) * sin(t * 1.564)
    w, d, y = cranium(z)
    k = (0.23 + 0.14 * sin(37 * a + 9 * t) + b) * (1 - 0.94 * t)
    return (
        (w + k) * signed(sin(a), 0.91),
        y + (d + k) * signed(cos(a), 0.91),
        z + 0.72 * t,
    )


loft(
    "向后梳理的侧分头发",
    [[hair(j * pi / 48, i / 23) for j in range(96)] for i in range(24)],
    "Vein",
)
for s in [-1, 1]:
    for j in range(9):
        tube(
            "发束",
            [
                (
                    *hair(
                        -0.59 + j * 0.045 + s * t * (1.78 + j * 0.019),
                        0.025 + 0.054 * j + t * 0.12 + 0.13 * sin(pi * t),
                        -0.102 + 0.085 * sin(t * 14 + j),
                    ),
                    0.065 + 0.092 * sin(pi * t),
                )
                for i in range(23)
                for t in [i / 22]
            ],
            0.22,
            "Cast" if j % 3 != 1 else "Vein",
            7,
            (0, 0, 1),
        )
# Sleeves wrap over bent elbows, folds run transversely to the bend.
for s in [-1, 1]:
    arm = [
        (44 * s, 0, 284, 4.3, 8),
        (45 * s, 0, 282, 7.4, 13),
        (46 * s, 0, 278, 9.4, 16),
        (47 * s, 0, 268, 11.43, 17),
        (50 * s, 0, 254, 12.9, 17.3),
        (52 * s, 0, 239, 13.24, 16.8),
        (53 * s, 0, 232, 13.69, 17.2),
        (53 * s, 1, 228, 13.87, 17.2),
        (53 * s, 2, 224, 13.5, 16.1),
        (53 * s, 3, 220, 14.8, 17.8),
    ]
    if s < 0:
        arm.extend(
            [
                (-52, 6, 214, 15.6, 17.5),
                (-51, 11, 207, 15.43, 16.2),
                (-48, 17, 202, 15.13, 16.8),
                (-43, 26, 195, 14.42, 16.1),
                (-38, 34, 189, 13.63, 15.3),
                (-32, 41, 182, 13.01, 14.8),
                (-31, 41.9, 181, 13.47, 15.2),
            ]
        )
    else:
        arm.extend(
            [
                (54, 6, 214, 14.1, 15.7),
                (55, 12, 211, 14.8, 15.4),
                (55, 19, 211, 14.53, 15.96),
                (54, 29, 214, 14.32, 15.7),
                (51, 39, 218, 13.92, 15.11),
                (49, 44, 221, 13.85, 15.04),
                (48, 45, 222, 14.16, 15.52),
            ]
        )
    sleeve = tube("西服衣袖", arm, n=32, p=0.91)
    for vertex in sleeve.data.vertices:
        v = vertex.co
        a = (v.z - height) * 100
        grain = noise(v * 8) * 0.33 + noise(v * 19) * 0.11
        fold = bell(a - 220, 12) * sin(0.67 * a + 7 * v.x + 18 * v.y) * 1.22
        vertex.co += vertex.normal * ((grain + fold) / 100)
    tube(
        "袖口内衬",
        [(*r[:3], r[3] - 0.79, r[4] - 0.81) for r in arm[-2:]]
        + [(arm[-1][0], arm[-1][1] + 0.55, arm[-1][2] + s * 0.52, 12.33, 13.72)],
        n=24,
        mat="Recess",
    )
    for j in range(2):
        tube(
            "肘部衣褶",
            [
                (s * 65, 4, 228 - 7 * j, 0.31),
                (s * 63, 12, 225 - 6 * j, 1.33),
                (s * 57, 17.16, 223 - 6 * j, 1.42),
                (s * 48, 18, 220 - 5 * j, 0.63),
                (s * 44, 16, 215 - 5 * j, 0.14),
            ],
            n=10,
        )
# Cane with a raised ferrule and bent grip
tube(
    "杖杆",
    [
        (-23, 39, 0, 1.62),
        (-23, 39, 2, 1.78),
        (-20.5, 47, 153, 2.28),
        (-20.5, 47, 161, 2.39),
        (-20.5, 47, 170, 2.65),
    ],
    n=20,
)
for z in (0, 154, 162):
    x = -23 + z * 0.0158
    y = 39 + z * 0.049
    tube(
        "手杖金属箍",
        [
            (x, y, z, 2.38),
            (x, y, z + 1, 2.85),
            (x, y, z + 3.6, 2.77),
            (x, y, z + 4.2, 2.5),
        ],
        mat="Burnish",
        n=20,
    )
tube(
    "手杖弯把",
    [
        (-30, 47, 168, 2.98),
        (-29, 47, 171, 3.14),
        (-25, 47, 171.88, 3.24),
        (-19.4, 47, 171.62, 3.14),
        (-14, 47, 172, 3.23),
        (-11, 47, 171.21, 2.6),
        (-10.32, 47, 169, 2.08),
    ],
    mat="Burnish",
    n=20,
)
tube(
    "杖上右手",
    [
        (-35, 37, 185, 7, 7),
        (-31, 42, 180, 7.5, 7.5),
        (-28.6, 46, 177, 8.4, 7.58),
        (-26.3, 48, 173.5, 7.3, 6.5),
    ],
    n=22,
)
for j in range(4):
    x = -21.9 - j * 3.55
    z = 175.5 - 1.1 * j
    tube(
        "右手握指",
        [
            (x - 2, 47, 179 - 0.7 * j, 2.21),
            (x, 51, z, 2.34),
            (x + 0.47, 52.37, z - 4.26, 2.06),
            (x + 1, 52.18, 165.33, 1.92),
            (x + 1, 50.33, 162.6 + 0.7 * j, 1.75),
            (x + 0.92, 48, 162.3 + j, 1.21),
        ],
        n=12,
    )
    oval("右手关节", (x, 51, z - 0.6), (2.31, 2.13, 2.14), n=12)
tube(
    "右手拇指",
    [
        (-25, 43, 179, 3.48),
        (-20.5, 43.34, 176, 3.26),
        (-18.27, 44, 172, 2.58),
        (-18.13, 44, 169, 2.24),
    ],
    n=14,
)


# Homburg: local vertical is diagonal and crown points outwards.
def hat(x, y, z):
    a = -0.49
    return (
        25 + x * cos(a) + z * sin(a) + 0.113 * y,
        36 + y,
        248 + z * cos(a) - x * sin(a) - 0.118 * y,
    )


def felt(name, sections, material):
    rings = []
    for scale, depth, crease in sections:
        points = []
        for i in range(64):
            a = i * pi / 32
            x = 20 * scale * sin(a)
            z = 29 * scale * cos(a)
            points.append(
                hat(
                    x,
                    depth
                    - crease * bell(x, 3.25) * bell(z, 19)
                    + scale**2 * (1.7 * sin(a) ** 4 - 2 * cos(a) ** 4),
                    z,
                )
            )
        rings.append(points)
    loft(name, rings, material)


felt(
    "礼帽翻边",
    [
        (0.36, -1, 0),
        (0.83, -0.31, 0),
        (0.99, 0.32, 0),
        (1, 0.76, 0),
        (0.99, 1.48, 0),
        (0.9, 1.82, 0),
        (0.66, 1.49, 0),
    ],
    "Vein",
)
felt(
    "帽冠中褶",
    [
        (0.71, 0.8, 0),
        (0.742, 10.7, 0),
        (0.724, 16.4, 0),
        (0.68, 19, 1),
        (0.61, 21.6, 3),
        (0.49, 22.75, 6.6),
        (0.33, 23.14, 8.81),
        (0.17, 23.16, 9.53),
        (0.02, 23.2, 9.61),
    ],
    "Cast",
)
felt("帽缎带", [(0.746, 1.71, 0), (0.75, 6.7, 0), (0.747, 7.15, 0)], "Recess")
tube(
    "握帽左掌",
    [
        (51, 41, 218, 7.56, 7.91),
        (47, 46, 224, 8.53, 8.26),
        (42, 51, 228, 8.85, 8.19),
        (39, 54, 232, 8.75, 6.77),
    ],
    n=22,
)
for j in range(4):
    x = 41.2 - 2.97 * j
    z = 235.8 - 2.5 * j
    tube(
        "左手指",
        [
            (x + 6, 52, z - 7, 2.6),
            (x + 3, 56, z - 2.6, 2.59),
            (x - 0.88, 57.25, z + 1, 2.18),
            (x - 4.6, 58.19, z + 4.2, 2.11),
            (x - 7.55, 58.46, z + 7.5, 1.96),
            (x - 8.43, 57.74, z + 8.23, 1.11),
        ],
        n=14,
    )
tube(
    "左手拇指",
    [
        (47, 46, 228, 3),
        (44, 46, 235, 3.13),
        (41.93, 44, 240.8, 2.76),
        (39.82, 43, 244, 2.28),
    ],
    n=14,
)

# Four separate relief meshes, typeset from the name and motto on the plinth.
brush = bpy.data.fonts.load(str(font))
for i, (line, z, w, h) in enumerate(
    [
        # Ma Shan Zheng has 陈 (U+9648). The traditional form exports as an empty box.
        ("陈 嘉 庚", -75, 78, 20),
        ("1874~1961", -96, 64, 8),
        ("华侨旗帜", -139, 94, 29),
        ("民族光辉", -173, 94, 29),
    ]
):
    data = bpy.data.curves.new(line, "FONT")
    data.body = line
    if i != 1:
        data.font = brush
    data.align_x = "CENTER"
    data.align_y = "CENTER"
    data.resolution_u = 4
    data.extrude = 0.011
    obj = bpy.data.objects.new(line, data)
    col.objects.link(obj)
    obj.data.materials.append(materials["Letters"])
    obj.location = anchor((0, 105.55, z))
    obj.rotation_euler.x = pi / 2
    bpy.context.view_layer.update()
    obj.scale = (0.01 * w / obj.dimensions.x, 0.01 * h / obj.dimensions.y, 0.21)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
bpy.data.fonts.remove(brush)
rig = bpy.data.collections.new("摄影棚")
sc.collection.children.link(rig)


def aim(obj, pos, target):
    rig.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (
        (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


for name, pos, energy, size, tint in [
    ("窗光", (-4, -2.7, 8.2), 990, 3.2, (1, 0.92, 0.8)),
    ("补光", (3, -4, 5.2), 360, 4.56, (0.74, 0.83, 1)),
    ("轮廓光", (1, 2, 7.8), 1490, 3.51, (0.91, 0.94, 1)),
]:
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.size = size
    data.color = tint
    aim(bpy.data.objects.new(name, data), pos, (0, 0, 4.95))
camera = bpy.data.cameras.new("正侧近景")
camera.lens = 73
sc.camera = bpy.data.objects.new(camera.name, camera)
aim(sc.camera, (-2.32, -7.4, 3.95), (0, 0, 4.91))
sc.render.resolution_percentage = 100
sc.render.resolution_x = 940
sc.render.resolution_y = 1270
sc.render.filepath = "//chen-jiageng.png"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(
    filepath=str(root / "models/chen-jiageng.blend"), compress=True
)
# Freeze bevels and merge only in the transient export copy.
for o in col.objects:
    o.select_set(True)
bpy.context.view_layer.objects.active = col.objects[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
statue = bpy.context.object
statue.name = "群贤楼前 · 陈嘉庚铜像"
print("vertices", len(statue.data.vertices), "faces", len(statue.data.polygons))
bpy.ops.export_scene.gltf(
    filepath=str(root / "source-code/frontend-web-ux/public/assets/chen-jiageng.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
    export_texcoords=False,
)
bpy.ops.render.render(write_still=True)

sc.render.filepath = "//chen-jiageng-detail.png"
sc.render.resolution_x = 1230
sc.render.resolution_y = 1110
camera.lens = 90
sc.camera.location = (-0.68, -3.55, 5.51)
sc.camera.rotation_euler = (
    (Vector((0, -0.17, 6.025)) - sc.camera.location).to_track_quat("-Z", "Y").to_euler()
)
bpy.ops.render.render(write_still=True)
