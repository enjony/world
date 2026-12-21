"""Build the player from cross sections, swept locks and tailoring seams.
Run with Blender 4.5 LTS. All pattern dimensions below are centimetres.
Front is -Y, up is +Z. Each vertex carries named bone weights.
"""

from pathlib import Path
import bpy
from math import pi, cos, sin, sqrt
from mathutils import Vector, Euler, Quaternion

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"
sc.unit_settings.scale_length = 1
sc.render.fps = 30
sc.frame_start = 1
sc.frame_end = 31
verts = []
faces = []
colors = []
weights = []
palette = {
    "Leg": "ffd6b7",
    "Skin": "ffd6b7",
    "Peach": "e8947f",
    "Ink": "13162e",
    "Lip": "a83f4b",
    "Snow": "fff9ee",
    "Sole": "cfdef6",
    "Navy": "292653",
    "Indigo": "45427c",
    "Shadow": "191738",
    "Orange": "ff781a",
    "Tangerine": "ffad39",
    "Red": "bd3824",
    "Metal": "536780",
    "Hair": "1648a6",
    "Ocean": "107cc6",
    "Aqua": "05c0ee",
    "Ice": "6deaff",
    "Teal": "167f95",
    "Light": "90ffff",
    "Pupil": "14214c",
    "Gold": "ffe271",
}


def linear(h):
    return tuple(
        ((int(h[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)
    ) + (1.0,)


mats = {}
for name, h in palette.items():
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    p = mat.node_tree.nodes.get("Principled BSDF")
    mat.diffuse_color = p.inputs["Base Color"].default_value = linear(h)
    p.inputs["Roughness"].default_value = (
        0.28 if name in ("Metal", "Light", "Pupil", "Aqua", "Ocean") else 0.55
    )
    if name == "Metal":
        p.inputs["Metallic"].default_value = 0.48
    if name == "Light":
        p.inputs["Emission Color"].default_value = linear(h)
        p.inputs["Emission Strength"].default_value = 2.0
    mats[name] = mat


def vertex(p, w):
    verts.append(tuple(n * 0.01 for n in p))
    weights.append({w: 1} if isinstance(w, str) else w)
    return len(verts) - 1


def face(f, c):
    faces.append(tuple(f))
    colors.append(list(mats).index(c))


def shell(rings, color, reverse=False):
    n = len(rings[0])

    def add(f):
        face(f[::-1] if reverse else f, color)

    add(rings[0][::-1])
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            add([a[j - 1], a[j], b[j], b[j - 1]])
    add(rings[-1])


def squash(x, p):
    return (1 if x >= 0 else -1) * abs(x) ** p


def loft(c, bone, rows, n=20, p=1):
    # z, x radius, y radius, centre x, centre y, optional weighting.
    rings = []
    for row in rows:
        z, a, b, x, y = row[:5]
        w = row[5] if len(row) > 5 else bone
        rings.append(
            [
                vertex(
                    (
                        x + a * squash(cos(2 * pi * i / n), p),
                        y + b * squash(sin(2 * pi * i / n), p),
                        z,
                    ),
                    w,
                )
                for i in range(n)
            ]
        )
    shell(rings, c)


def oval(c, b, x, y, z, rx, ry, rz, n=16, p=1):
    rows = []
    m = max(6, n // 2)
    for i in range(m + 1):
        a = (i / m - 0.5) * 3.139
        f = squash(cos(a), p)
        rows.append((z + rz * squash(sin(a), p), rx * f, ry * f, x, y))
    loft(c, b, rows, n, p)


def strip(c, b, pts, n=9, axis=(1, 0, 0)):
    # Elliptical sweep with transported width vector.
    rings = []
    u = Vector(axis)
    for i, row in enumerate(pts):
        pos = Vector(row[:3])
        w = row[3]
        d = row[4] if len(row) > 4 else w
        tan = (
            Vector(pts[min(i + 1, len(pts) - 1)][:3]) - Vector(pts[max(i - 1, 0)][:3])
        ).normalized()
        u = u - tan * u.dot(tan)
        if u.length < 0.001:
            u = tan.orthogonal()
        u.normalize()
        v = tan.cross(u)
        rings.append(
            [
                vertex(
                    pos + w * cos(j * 2 * pi / n) * u + d * sin(j * 2 * pi / n) * v, b
                )
                for j in range(n)
            ]
        )
    shell(rings, c)


def pipe(c, b, pts, r=0.28, n=7):
    strip(c, b, [(*p, r) for p in pts], n)


def band(c, b, x, y, z, rx, ry, h, p=1):
    loft(
        c,
        b,
        [
            (z - h / 2, rx * 0.975, ry * 0.975, x, y),
            (z - h * 0.35, rx, ry, x, y),
            (z + h * 0.35, rx, ry, x, y),
            (z + h / 2, rx * 0.975, ry * 0.975, x, y),
        ],
        20,
        p,
    )


def mix(a, b, r):
    return {a: 1 - r, b: r}


def stem(c, b, rows, n=24, p=1):
    loft(c, b, [(z, w, d, 0, y) for z, w, d, y in rows], n, p)


H = "Head"
T = "Chest"
P = "Pelvis"
K = "Pack"
# continuous base layer, white-orange storm jacket and drawstring hem
stem(
    "Navy",
    T,
    [
        (90, 14, 9, 1),
        (97, 14.6, 10, 1),
        (101, 13.3, 9, 0.4),
        (105, 12.5, 8, 0),
        (109, 11.8, 7.5, 0),
        (116, 12.8, 8.2, -0.2),
        (122, 14.1, 9.3, -0.6),
        (130, 15, 9.7, -0.6),
        (137, 13.4, 7.9, -0.3),
        (143, 6.7, 6.6, 0),
    ],
)
stem("Skin", H, [(137, 6, 5.5, 0), (145, 4.7, 4.8, 0.3), (152, 5.6, 5.6, 0.1)])
stem(
    "Snow",
    T,
    [
        (116, 13.8, 9.9, 0),
        (117, 15.2, 10.7, 0),
        (120, 15.1, 10.8, -0.9),
        (127, 16.1, 12, -1.5),
        (132, 17.1, 11.8, -1),
        (136, 19.1, 10.3, 0.1),
        (139, 17.6, 9, 0.6),
        (141, 11.8, 8, 0.4),
        (142, 6.5, 6.6, 0),
    ],
)
stem(
    "Orange",
    T,
    [
        (116.4, 14, 10.5, 0),
        (117, 15.4, 11, 0),
        (119.2, 15.6, 11.2, -0.7),
        (120, 15.3, 11, -0.8),
    ],
)
band("Ink", T, 0, 0, 115.7, 14.1, 10, 1.8)
band("Tangerine", T, 0, 0, 116.8, 14.8, 10.9, 0.6)
band("Navy", T, 0, 0.2, 142.1, 7, 6.4, 5.6)
band("Orange", T, 0, 0.2, 144.2, 7.25, 6.5, 1)
oval("Orange", T, 0, 6, 138.4, 13.3, 7.5, 6.8)
oval("Tangerine", T, 0, 6.1, 141.3, 12.9, 7.2, 4.7)
pipe(
    "Navy",
    T,
    [
        (0, -11.2, 117),
        (0, -12.2, 120),
        (0, -13.8, 127),
        (0, -13.2, 132),
        (0, -10.4, 136),
        (0, -7.7, 140),
        (0, -6.2, 144),
    ],
    0.46,
)
oval("Gold", T, 0, -9.2, 139.5, 0.75, 0.6, 1.5, 12, 0.45)
for s in (-1, 1):
    pipe(
        "Orange",
        T,
        [
            (s * 5.2, -6.3, 141),
            (s * 8.6, -8.7, 136),
            (s * 14, -7, 132),
            (s * 16.4, -5, 132),
        ],
        0.9,
    )
    pipe("Sole", T, [(s * 10, -6.5, 106), (s * 9, -6.2, 110), (s * 9, -7.6, 116)], 0.28)
    pipe(
        "Navy",
        T,
        [
            (s * 10, -8, 139),
            (s * 13, -8.6, 135),
            (s * 14, -7.6, 130),
            (s * 14.7, -5.1, 123),
            (s * 12.1, -7, 118),
        ],
        0.95,
    )
    for z in (129, 131, 133):
        pipe("Teal", T, [(s * 4.5, -12.8, z), (s * 7.8, -11.5, z + 0.4)], 0.35)
# High-waisted running shorts and reflective piping
stem(
    "Indigo",
    P,
    [
        (90.5, 16.2, 11.8, 1.2),
        (94, 16.85, 12.1, 1.6),
        (99, 16, 10.8, 1.5),
        (104, 13.4, 9.1, 0.3),
        (105, 12.8, 9, 0),
    ],
    28,
    0.9,
)
band("Navy", P, 0, 0.3, 104, 13.9, 9.7, 3.8)
band("Orange", P, 0, 0.3, 105.9, 13, 9.2, 0.7)
oval("Metal", P, 0, -9.8, 103.8, 2.5, 0.7, 1.5, 12, 0.32)
oval("Light", P, 0, -10.4, 104, 1.2, 0.4, 0.45, 12, 0.4)
for s, side in [(-1, "R"), (1, "L")]:
    a = "UpperArm_" + side
    e = "Forearm_" + side
    hand = "Hand_" + side
    u = "Thigh_" + side
    l = "Shin_" + side
    f = "Boot_" + side
    X = 9 * s
    # continuous leg surface, smoothly weighted around patella
    loft(
        "Leg",
        u,
        [
            (11, 3.45, 4.1, X, 0, l),
            (17, 3.35, 4.1, X, 0.5, l),
            (21, 3.55, 4.25, X, 1, l),
            (29, 4.5, 5.4, X, 1.75, l),
            (36, 5.4, 6.15, X, 1.8, l),
            (40, 5.5, 6.1, X, 1.3, l),
            (44, 5, 5.55, X, 0.4, l),
            (47, 4.95, 5.55, X, -0.4, mix(u, l, 0.89)),
            (49, 5.1, 5.6, X, -1, mix(u, l, 0.48)),
            (51, 5.15, 5.65, X, -0.8, mix(u, l, 0.12)),
            (54, 5.4, 5.96, X, -0.15),
            (62, 6.55, 7.15, X, 0.3),
            (73, 7.55, 8.6, X, 0.6),
            (81, 8.3, 9.65, X, 0.6),
            (88, 8.9, 10.4, X, 0.6),
            (93, 8.75, 10.4, X, 0.8),
            (96, 8.6, 9.4, X, 0.7, mix(u, P, 0.7)),
        ],
        18,
    )
    loft(
        "Indigo",
        u,
        [
            (80, 8.9, 10.2, X, 0.7),
            (81.7, 9.2, 10.5, X, 0.7),
            (84, 9.1, 10.7, X, 0.7),
            (89, 9.65, 11.36, X, 0.85),
            (93.5, 9.5, 11.45, X, 0.86, mix(u, P, 0.28)),
            (98, 7.7, 9.6, X, 0.9, P),
        ],
        20,
    )
    band("Navy", u, X, 0.7, 80.75, 9.22, 10.6, 2.2)
    band("Snow", u, X, 0.7, 82.25, 9.34, 10.86, 0.9)
    if s < 0:
        band("Navy", u, X, 0.63, 74.7, 7.99, 9.04, 2.1)
    pipe(
        "Snow",
        u,
        [
            (18.3 * s, 0.2, 81.6),
            (18.72 * s, 0.3, 89),
            (18.49 * s, 0.3, 93),
            (16.9 * s, 0.3, 97),
        ],
        0.46,
    )
    band("Ink", l, X, 0, 14.3, 3.64, 4.6, 6)
    band("Orange", l, X, 0, 16.6, 3.85, 4.75, 0.87)
    # high-top sneakers
    for col, z, dx, dy, rz in [
        ("Ink", 1.05, 5.6, 12.6, 1.04),
        ("Snow", 2.45, 5.8, 12.85, 1.43),
        ("Orange", 4.85, 5.55, 12.38, 2.45),
    ]:
        oval(col, f, X, -5.45, z, dx, dy, rz, 16, 0.42)
    oval("Navy", f, X, -1.7, 7.42, 5.32, 8.3, 4.42, 16, 0.61)
    oval("Snow", f, X, -13.32, 5.77, 5.13, 4.09, 2.01, 16, 0.6)
    band("Tangerine", f, X, 0, 10.5, 5.28, 6.78, 3)
    oval("Red", f, X, 6.73, 7.45, 3.49, 1, 2.88, 12, 0.42)
    oval("Light", f, X, 7.4, 7.9, 2.48, 0.55, 0.7, 12, 0.39)
    for j in range(3):
        y = -11.1 + j * 1.84
        pipe(
            "Snow",
            f,
            [
                (X - 3.86, y, 7.7 + j * 0.42),
                (X, y - 0.2, 8.25 + j * 0.7),
                (X + 3.86, y, 7.7 + j * 0.42),
            ],
            0.45,
        )
    # relaxed sleeves sculpted in a falling arc
    loft(
        "Snow",
        a,
        [
            (118, 5.6, 6.4, 23 * s, 0),
            (120, 6.3, 6.8, 22.7 * s, 0),
            (124, 6.45, 7.18, 22 * s, 0.2),
            (126, 6.8, 7.2, 21 * s, 0),
            (133, 7.68, 7.8, 19 * s, 0),
            (137, 7.2, 7.4, 18 * s, 0),
            (139.2, 6.2, 6.4, 17 * s, 0),
            (141, 3, 4.8, 16 * s, 0),
            (141.7, 0.72, 1.9, 16 * s, 0),
        ],
        16,
    )
    band("Navy", a, 23 * s, 0, 120, 6.62, 7.08, 2.72)
    band("Orange", a, 22.4 * s, 0, 122, 6.8, 7.4, 1.32)
    oval("Orange", a, 25.6 * s, 0, 131, 1.45, 4.7, 3.8, 16, 0.53)
    oval("Snow", a, 26.94 * s, 0, 131, 0.44, 2.58, 0.75, 12, 0.3)
    sleeve = "Orange" if s < 0 else "Navy"
    loft(
        sleeve,
        e,
        [
            (85, 4, 4.2, 26.5 * s, -2),
            (87, 5.35, 5.5, 26.5 * s, -2),
            (90, 6.3, 6.1, 26.5 * s, -2),
            (93, 6.2, 6.4, 26.4 * s, -1),
            (96, 6.96, 6.8, 26 * s, -1),
            (103, 7, 7.21, 25 * s, 0),
            (106, 6.8, 7.16, 24 * s, 0.2),
            (109, 6.37, 6.69, 24 * s, 0, mix(a, e, 0.55)),
            (113, 5.86, 6.3, 23.6 * s, 0, a),
            (119, 5.55, 6.24, 23 * s, 0, a),
        ],
        16,
    )
    band("Ink", e, 26.5 * s, -2, 86.3, 4.9, 5.3, 3.22)
    band("Aqua", e, 26.5 * s, -2, 88.21, 5.7, 5.93, 0.86)
    pipe(
        "Snow",
        e,
        [
            (30.7 * s, 0, 109),
            (31.9 * s, -0.1, 103),
            (32.63 * s, -0.3, 97),
            (32.5 * s, -1, 92),
        ],
        0.58,
    )
    oval("Shadow", hand, 26.6 * s, -2.2, 81.4, 2.9, 4.08, 5.4, 14, 0.75)
    oval("Metal", hand, 29.18 * s, -2, 82, 0.52, 2.4, 2.32, 12, 0.56)
    for j in range(4):
        y = -5.06 + j * 1.91
        strip(
            "Ink",
            hand,
            [
                (26.7 * s, y, 80.5, 1.59, 0.97),
                (26.71 * s, y, 77, 1.32, 0.95),
                (25.9 * s, y, 74.8 + abs(j - 1), 1.14, 0.9),
                (24.55 * s, y, 74.38 + abs(j - 1), 0.72, 0.65),
            ],
            7,
        )
    oval("Navy", hand, 24.26 * s, -5.32, 80.1, 1.46, 1.5, 3.32, 10)

# Face with a tapered jaw and layered painted irises
stem(
    "Skin",
    H,
    [
        (147.2, 1.8, 2.6, -6.6),
        (148, 4.2, 5.1, -4.8),
        (150, 7.8, 8.7, -2.2),
        (153, 10.46, 10.78, -0.25),
        (156, 11.7, 11.63, 0.3),
        (160, 12.1, 11.9, 0.5),
        (164, 12, 11.76, 0.6),
        (168, 11, 11, 0.7),
        (172, 8.9, 9, 0.9),
        (174, 6, 6, 0.8),
        (175, 2, 3, 0.6),
    ],
    36,
    0.86,
)
for s in (-1, 1):
    oval("Skin", H, 11.93 * s, -0.55, 155.53, 1.68, 1.8, 3.37)
    oval("Peach", H, 12.97 * s, -1.28, 155.6, 0.65, 1.28, 2.32, 12)
    oval("Gold", H, 12.45 * s, -1.24, 151.91, 0.83, 0.81, 1.23, 12)
    x = 5.22 * s
    oval("Snow", H, x, -10.33, 157.8, 3.54, 1.45, 2.56, 20)
    oval("Pupil", H, x, -11.57, 157.92, 2.07, 0.57, 2.62, 20)
    oval("Teal", H, x, -12, 157.49, 1.74, 0.38, 2.02)
    oval("Ice", H, x, -12.23, 156.8, 1.34, 0.24, 1.16)
    oval("Ink", H, x, -12.41, 158.33, 1.09, 0.16, 1.62)
    oval("Snow", H, x - 0.88, -12.6, 159.21, 0.59, 0.18, 0.55, 12)
    oval("Light", H, x + 0.83, -12.5, 156.9, 0.22, 0.14, 0.31, 9)
    strip(
        "Ink",
        H,
        [
            (s * 1.69, -11.46, 158.9, 0.13),
            (s * 3.45, -11.59, 160.04, 0.37),
            (s * 5.73, -11.44, 160.46, 0.5),
            (s * 8.28, -10.27, 159.76, 0.58),
            (s * 9.62, -9.64, 160.57, 0.06),
        ],
        9,
        (0, 0, 1),
    )
    strip(
        "Hair",
        H,
        [
            (s * 2.08, -11.34, 162.45, 0.21),
            (s * 5.84, -10.85, 163.46, 0.43),
            (s * 8.52, -9.21, 163.22, 0.08),
        ],
        8,
        (0, 0, 1),
    )
oval("Skin", H, 0, -11.28, 154.73, 0.69, 0.8, 0.92)
pipe(
    "Lip",
    H,
    [
        (-2, -10.99, 151.85),
        (-0.9, -11.23, 151.54),
        (0.47, -11.28, 151.48),
        (1.5, -11.13, 151.69),
        (2.14, -10.96, 152.07),
    ],
    0.158,
)
# Layered bob. The lower tips form a separate swinging bone.
oval("Hair", H, 0, 3.1, 164, 13.69, 12.89, 14.44, 28)
oval("Hair", H, 0, 7.4, 156.4, 13, 9, 9.95, 22)
for i in range(-6, 7):
    a = i * 0.273

    def at(r, z, delta=0):
        return (r * sin(a + delta), r * cos(a + delta) + 1.7, z)

    col = ["Hair", "Ocean", "Aqua", "Ocean"][i % 4]
    k = "Locks"
    tip = 143.8 + 1.87 * cos(i * 2.8) + 1.76 * sin(i * 3.97)
    strip(
        col,
        k,
        [
            (*at(2.2, 177.8, -0.36), 1.4, 1.1),
            (*at(8.3, 174.9, -0.19), 2.35, 1.91),
            (*at(12.5, 169, -0.08), 3.2, 2.45),
            (*at(14, 161), 3.15, 2.11),
            (*at(13.78, 153, 0.04), 2.71, 1.87),
            (*at(12.5, 148, 0.11), 2.3, 1.38),
            (*at(13.1, tip, 0.25), 0.055, 0.041),
        ],
        12,
        (cos(a), -sin(a), 0),
    )
    if i % 3:
        strip(
            "Ice" if i % 2 else "Aqua",
            k,
            [
                (*at(13.3, 173, -0.105), 0.05),
                (*at(15.41, 167, -0.09), 0.48, 0.2),
                (*at(16.3, 161, -0.03), 0.39, 0.18),
                (*at(15.88, 156, 0.036), 0.18),
                (*at(15.2, 151, 0.1), 0.05),
            ],
            7,
            (cos(a), -sin(a), 0),
        )
for s in (-1, 1):
    for i in range(2):
        strip(
            ["Ocean", "Hair"][i],
            H,
            [
                (2 * s, -2, 176, 2.1, 2),
                (8.1 * s, -6, 173, 3.7, 3),
                (12 * s, -6 + i * 3, 165, 3.25, 3.61),
                (12.14 * s, -6.7 + i * 2, 157, 2.99, 3.68),
                (10.9 * s, -8.61 + i * 2, 150, 2.13, 1.76),
                ((11.85 + i * 2.55) * s, -8, 145 + i * 3, 0.09, 0.09),
            ],
            12,
        )
    strip(
        "Aqua",
        H,
        [
            (10.11 * s, -9.5, 168, 0.14),
            (12 * s, -10.23, 162, 0.76, 0.44),
            (11.94 * s, -10.41, 157, 0.62, 0.36),
            (11 * s, -10.35, 151, 0.06),
        ],
        8,
    )
for i, (x, tip, z) in enumerate(
    [
        (-9, -11, 157),
        (-5, -7.8, 162),
        (-1, -5, 164),
        (3, -0.4, 158.8),
        (6, 4.16, 163),
        (10, 9.7, 158),
    ]
):
    strip(
        ["Hair", "Ocean", "Ocean", "Hair", "Ocean", "Hair"][i],
        H,
        [
            (x * 0.26 + 2, -3, 177.3, 2.5, 1.6),
            (x * 0.58 + 1, -8, 173.9, 3.65, 2.44),
            (x, -11 + abs(x) * 0.23, 168.7, 3.65, 2.39),
            ((x + tip) * 0.5, -12.7 + abs(x) * 0.22, 165, 2.7, 1.65),
            (tip, -13 + abs(tip) * 0.22, z, 0.12, 0.08),
        ],
        12,
    )
strip(
    "Aqua",
    H,
    [
        (3, -11, 174, 0.16),
        (3, -13.51, 170, 1.16, 0.36),
        (2, -14.23, 165, 0.85, 0.24),
        (-0.31, -13.46, 160, 0.09),
    ],
    9,
)
for j in (0, 1):
    pipe(
        "Gold",
        H,
        [
            (8.9, -11.45, 163.44 + j * 1.42),
            (12, -9.3, 165.07 + j * 1.42),
            (13.35, -7.55, 166.4 + j * 1.42),
        ],
        0.56,
    )
# Compact back unit, retractable jets. Nozzles are bone sockets for web FX.
oval("Shadow", K, 0, 11.8, 128, 13.8, 5.4, 12.5, 16, 0.42)
oval("Orange", K, 0, 15, 128, 13.07, 5.5, 11.7, 16, 0.47)
oval("Tangerine", K, 0, 17.86, 129.7, 10.24, 4.25, 8, 16, 0.55)
oval("Navy", K, 0, 21.69, 129.31, 6.33, 1.11, 4.06, 16, 0.52)
for j in range(3):
    pipe(
        "Light" if j == 1 else "Metal",
        K,
        [(-3 + j * 0.5, 22.89, 131 - j * 1.7), (3 - j * 0.5, 22.89, 131 - j * 1.7)],
        0.39,
    )
for s, side in [(-1, "R"), (1, "L")]:
    pipe(
        "Snow",
        K,
        [(1.7 * s, 20.25, 119.63), (9.4 * s, 19.8, 121.54), (12 * s, 18.71, 124.7)],
        0.74,
    )
    b = "Jet_" + side
    x = 14.4 * s
    loft(
        "Metal",
        b,
        [
            (114, 3.9, 4, x, 15),
            (116, 4.67, 4.8, x, 15),
            (129, 4.85, 4.91, x, 15),
            (135, 4.21, 4.4, x, 15),
            (138, 2.5, 2.69, x, 15),
        ],
        16,
    )
    band("Red", b, x, 15, 128, 5.2, 5.3, 12)
    band("Navy", b, x, 15, 126, 5.33, 5.45, 6)
    band("Aqua", b, x, 15, 129, 5.39, 5.51, 1.1)
    band("Snow", b, x, 15, 134, 4.91, 5.11, 3.1)
    band("Ink", b, x, 15, 116.9, 4.96, 5.25, 4.08)
    band("Light", b, x, 15, 114.5, 3.86, 4.04, 1.2)
# Bind a single continuous rig and attach armature modifier.
rig = bpy.data.objects.new("Lanyu", bpy.data.armatures.new("Lanyu Rig"))
sc.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, start, end, parent=None):
    b = rig.data.edit_bones.new(name)
    b.head = Vector(start) * 0.01
    b.tail = Vector(end) * 0.01
    if parent:
        b.parent = rig.data.edit_bones[parent]


bone("Root", (0, 0, 0), (0, 0, 15))
bone(P, (0, 0, 93), (0, 0, 105), "Root")
bone(T, (0, 0, 105), (0, 0, 142), P)
bone(H, (0, 0, 142), (0, 0, 173), T)
bone("Locks", (0, 6, 171), (0, 11, 151), H)
bone(K, (0, 11, 129), (0, 11, 138), T)
for s, q in [(-1, "R"), (1, "L")]:
    bone("UpperArm_" + q, (18 * s, 0, 135), (24 * s, 0, 108), T)
    bone("Forearm_" + q, (24 * s, 0, 108), (26.5 * s, -2, 86), "UpperArm_" + q)
    bone("Hand_" + q, (26.5 * s, -2, 86), (26 * s, -2, 75), "Forearm_" + q)
    bone("Thigh_" + q, (9 * s, 0, 93), (9 * s, -1, 49), P)
    bone("Shin_" + q, (9 * s, -1, 49), (9 * s, 0, 10), "Thigh_" + q)
    bone("Boot_" + q, (9 * s, 0, 10), (9 * s, -13, 5), "Shin_" + q)
    bone("Jet_" + q, (14.4 * s, 15, 114), (14.4 * s, 15, 135), K)
bpy.ops.object.mode_set(mode="OBJECT")
mesh = bpy.data.meshes.new("Lanyu Suit")
mesh.from_pydata(verts, [], faces)
for m in mats.values():
    mesh.materials.append(m)
for i, poly in enumerate(mesh.polygons):
    poly.material_index = colors[i]
    poly.use_smooth = len(poly.vertices) == 4
mesh.update()
body = bpy.data.objects.new("Hero", mesh)
sc.collection.objects.link(body)
body.parent = rig
for b in rig.data.bones:
    group = body.vertex_groups.new(name=b.name)
    for j, w in enumerate(weights):
        if b.name in w:
            group.add([j], w[b.name], "REPLACE")
body.modifiers.new("Rig", "ARMATURE").object = rig
body.select_set(True)
rig.data.display_type = "STICK"
rig.show_in_front = False

# Pose rotations are defined in the character's anatomical axes, then
# conjugated into each bone's Blender rest basis. Each action loops in 1 s.
rig.animation_data_create()
bones = rig.pose.bones
bases = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}


def rotate(key, rx=0, ry=0, rz=0):
    q = bases[key]
    bones[key].rotation_quaternion = (
        q.inverted() @ Euler((rx, ry, rz), "XYZ").to_quaternion() @ q
    )


def move(key, x, y, z):
    bones[key].location = bases[key].inverted() @ Vector((x, y, z)) * 0.01


def pose(action, a):
    beat = sin(a)
    breath = cos(a)
    run = action == "Run"
    surf = action == "Surf"
    bike = action == "Bike"
    glide = action == "Glide"
    air = action in ("Glide", "Hover")
    drop = action == "Drop"
    z = -2.8 + 5.6 * beat**2 if run else -7 if surf else -1.5 if bike else 0
    move(P, 0, 12 if bike else 0, z)
    rotate(
        T,
        0.21
        if run
        else 0.59
        if bike
        else 0.31
        if surf
        else 0.11
        if glide
        else 0.025 * breath,
        0.03 * beat if run else 0,
        0.145 * beat if run else 0,
    )
    rotate(
        H,
        -0.17
        if run
        else -0.48
        if bike
        else -0.35
        if glide
        else -0.18
        if surf
        else -0.055 + 0.027 * beat,
        0,
        -0.12 * beat if run else 0.053 * beat,
    )
    rotate("Locks", 0.061 * beat + (0.3 if air else 0.1 if run else 0))
    rotate(P, 1.03 if glide else 0)
    for s, q in [(-1, "R"), (1, "L")]:
        hip = 0
        knee = 0
        ankle = 0
        arm = 0.09 + 0.029 * beat
        elbow = -0.22
        out = 0.022
        if run:
            hip = -0.24 - 0.72 * beat * s
            knee = 0.17 + 0.96 * max(0, breath * s + 0.15) + 0.47 * max(0, -beat * s)
            ankle = -0.28 * knee
            arm = 0.31 + 0.83 * beat * s
            elbow = -1.24 + 0.19 * beat * s
            out = 0.097
        if bike:
            hip = -1.25
            knee = 1.65
            ankle = -0.4
            arm = -1.422
            elbow = -0.63
            out = -0.048
        if surf:
            hip = -0.35 - 0.22 * s
            knee = 0.71
            ankle = -0.36 + 0.22 * s
            arm = -0.72
            elbow = -1.09
            out = -0.029
        if air or drop:
            hip = -0.13 + s * 0.16 + 0.073 * beat
            knee = 0.39 + 0.24 * s + 0.082 * breath
            ankle = 0.21
            arm = 0.38 if glide else -0.12
            elbow = -0.46 if glide else -0.59
            out = (0.19 if glide else 0.49 if air else 1.19) + 0.063 * beat
        rotate("Thigh_" + q, hip, (-0.29 * s if bike else -0.08 * s if surf else 0))
        rotate("Shin_" + q, knee)
        rotate("Boot_" + q, ankle)
        rotate("UpperArm_" + q, arm, -out * s)
        rotate("Forearm_" + q, elbow)
        move("Jet_" + q, (6.42 if air else -3.9) * s, 1.52 if air else -0.19, 0)
        bones["Jet_" + q].scale = (1, 1, 1) if air else (0.54, 0.6, 0.54)


for name in ["Run", "Bike", "Surf", "Drop", "Hover", "Glide", "Idle"]:
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for frame in range(1, 32, 2):
        pose(name, (frame - 1) / 30 * 2 * pi)
        for b in bones:
            if b.name.startswith("Jet_"):
                b.keyframe_insert(data_path="scale", frame=frame)
            if b.name.startswith("Jet_") or b.name == P:
                b.keyframe_insert(data_path="location", frame=frame)
            if b.name != "Root":
                b.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    rig.animation_data.action = None
rig.animation_data.action = bpy.data.actions["Idle"]
sc.frame_set(1)
out = ROOT / "source-code/frontend-web-ux/public/assets/hero.glb"
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_skins=True,
    export_yup=True,
    export_frame_range=False,
    export_materials="EXPORT",
)
print("SKIN", len(verts), len(faces), len(bones), out, flush=True)
# Portrait studio baked into the editable file, excluded from the runtime GLB.
sc.world = bpy.data.worlds.new("Blue hour")
sc.world.color = (0.062, 0.096, 0.154)
sc.render.engine = "CYCLES"
sc.cycles.samples = 5
sc.cycles.use_denoising = True
sc.render.resolution_x = 560
sc.render.resolution_y = 850
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


for i, (position, power, color) in enumerate(
    [
        ((-2.3, -3, 3.7), 310, (1, 0.85, 0.74)),
        ((2.4, -1, 2.4), 190, (0.76, 0.87, 1)),
        ((-0.5, 1.8, 2.5), 245, (0.61, 0.84, 1)),
    ]
):
    bpy.ops.object.light_add(type="AREA", location=position)
    o = bpy.context.object
    o.data.energy = power
    o.data.size = 2.2
    o.data.color = color
    aim(o, (0, 0, 1))
bpy.ops.mesh.primitive_plane_add(size=100, location=(0, 0, -0.003))
bpy.context.object.data.materials.append(mats["Metal"])
bpy.ops.object.camera_add(location=(1.64, -4.4, 1.45))
sc.camera = bpy.context.object
sc.camera.data.lens = 82
aim(sc.camera, (0, 0, 0.91))
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        sp = area.spaces.active
        sp.region_3d.view_perspective = "CAMERA"
        sp.shading.color_type = "MATERIAL"
        sp.overlay.show_overlays = False
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "models/hero.blend"), compress=True)
sc.render.filepath = str(ROOT / "models/hero.png")
bpy.ops.render.render(write_still=True)
