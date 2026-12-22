"""Blender 4.5 LTS. Build the original Egret field suit on Lanyu's rig.

Run from the service root with blender -b -P source-code/blender/egret.py.
The existing hero.blend supplies the bind pose, sockets and seven actions.
Centimetres; +Z is up, -Y is forward, +X is the pilot's left.
"""

from math import cos, pi, sin
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(ROOT / "models/hero.blend"), load_ui=False)
sc = bpy.context.scene
rig = sc.objects["Lanyu"]
body = sc.objects["Hero"]
old = body.data
mesh = bpy.data.meshes.new("Egret shell")
body.data = mesh
bpy.data.meshes.remove(old)
body.name = "Egret"
# Materials retain restrained highlights even without an environment map.
finishes = {
    "Flex": ("112539", 0.13, 0.62),
    "Graphite": ("273f53", 0.49, 0.38),
    "Alloy": ("7999ab", 0.63, 0.29),
    "Porcelain": ("f3f9fe", 0.16, 0.31),
    "Mist": ("bed6e4", 0.33, 0.36),
    "Strait": ("105c88", 0.38, 0.30),
    "Surf": ("12afba", 0.28, 0.24),
    "Amber": ("fa932a", 0.23, 0.32),
    "Glass": ("04273f", 0.35, 0.12),
    "Signal": ("6bf6f7", 0.12, 0.24),
}


def rgb(code):
    return tuple(
        ((int(code[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)
    ) + (1.0,)


for name, (code, metal, rough) in finishes.items():
    material = bpy.data.materials.new("Egret " + name)
    material.use_nodes = True
    b = material.node_tree.nodes.get("Principled BSDF").inputs
    material.diffuse_color = b["Base Color"].default_value = rgb(code)
    b["Metallic"].default_value = metal
    b["Roughness"].default_value = rough
    if name == "Signal":
        b["Emission Color"].default_value = rgb("26dce9")
        b["Emission Strength"].default_value = 1.15
    mesh.materials.append(material)

vertices, faces, shades, weights = [], [], [], {}


def ring(points, bone):
    start = len(vertices)
    vertices.extend(tuple(c / 100 for c in q) for q in points)
    idx = list(range(start, len(vertices)))
    weights.setdefault(bone, []).extend(idx)
    return idx


def face(ids, finish, smooth=False):
    faces.append(ids)
    shades.append((list(finishes).index(finish), smooth))


def skin(mat, rows, bone, smooth=True):
    rows = [ring(row, bone) for row in rows]
    face(rows[0][::-1], mat)
    for low, high in zip(rows, rows[1:]):
        for j in range(len(low)):
            face((low[j - 1], low[j], high[j], high[j - 1]), mat, smooth)
    face(rows[-1], mat)


def power(q, n):
    return (-1 if q < 0 else 1) * abs(q) ** n


def loft(mat, bone, rows, n=12, p=0.76):
    # (height, centre x, centre y, radii, optional fore-aft slope, crown)
    angles = [2 * pi * i / n for i in range(n)]

    def sample(row, a):
        z, x, y, w, d, *shape = row
        slope, crown = (shape + [0, 0])[:2]
        u, v = power(cos(a), p), power(sin(a), p)
        return x + w * u, y + d * v, z + slope * v + crown * abs(u)

    skin(mat, [[sample(r, a) for a in angles] for r in rows], bone)


def ferrule(mat, bone, x, y, z, w, d, h, n=12, p=0.76):
    loft(
        mat,
        bone,
        [
            (z + h * k, x, y, w * t, d * t)
            for k, t in ((-0.5, 0.91), (-0.36, 1), (0.36, 1), (0.5, 0.91))
        ],
        n,
        p,
    )


def joint(mat, bone, x, y, z, w, d, h, n=12):
    loft(
        mat,
        bone,
        [
            (z + k * h, x, y, w * t, d * t)
            for k, t in (
                (-0.95, 0.36),
                (-0.56, 0.84),
                (0, 1),
                (0.56, 0.84),
                (0.95, 0.36),
            )
        ],
        n,
        1,
    )


def strand(mat, bone, path, r=0.28, n=6):
    # Parallel transport keeps the rim of a visor continuous round the temples.
    rows = []
    v = Vector((0, 0, 1))
    for i, point in enumerate(path):
        origin = Vector(point[:3])
        tangent = (
            Vector(path[min(i + 1, len(path) - 1)][:3])
            - Vector(path[max(i - 1, 0)][:3])
        ).normalized()
        v -= v.dot(tangent) * tangent
        if v.length < 0.01:
            v = tangent.orthogonal()
        v.normalize()
        w = tangent.cross(v)
        width = point[3] if len(point) > 3 else r
        depth = point[4] if len(point) > 4 else width
        rows.append(
            [
                origin
                + v * width * cos(j * 2 * pi / n)
                + w * depth * sin(j * 2 * pi / n)
                for j in range(n)
            ]
        )
    skin(mat, rows, bone)


def plate(mat, bone, points, normal, depth=0.9, inset=0.1):
    # A folded polygon with a chamfered leading edge and a slightly raised ridge.
    d = Vector(normal).normalized()
    outline = [Vector(pt) for pt in points]
    centre = sum(outline, Vector()) / len(outline)
    if (
        sum(
            (b - centre).cross(a - centre).dot(d)
            for a, b in zip(outline, outline[1:] + outline[:1])
        )
        > 0
    ):
        outline.reverse()
    rings = [
        ring([centre + (pt - centre) * k + d * t for pt in outline], bone)
        for k, t in ((1, -depth), (1, -depth * 0.23), (1 - inset, 0))
    ]
    face(rings[0][::-1], mat)
    peak = ring([centre + 0.15 * d], bone)[0]
    for j in range(len(outline)):
        for lo, hi in zip(rings, rings[1:]):
            face([lo[j - 1], lo[j], hi[j], hi[j - 1]], mat)
        face([rings[-1][j - 1], rings[-1][j], peak], mat)


def side_cap(mat, bone, side, x, y, z, r, h, n=10):
    # Flanged rotary joint normal to the limb.
    rows = []
    for k, a in ((-0.55, 0.84), (-0.34, 1), (0.27, 1), (0.5, 0.85)):
        rows.append(
            [
                (
                    side * (x + h * k),
                    y + a * r * cos(2 * pi * i / n),
                    z + side * a * r * sin(2 * pi * i / n),
                )
                for i in range(n)
            ]
        )
    skin(mat, rows, bone)


H, T, P, K = "Head", "Chest", "Pelvis", "Pack"
front = (0, -1, 0)
back = (0, 1, 0)
sides = [(1, "L"), (-1, "R")]


# A wraparound optical shield. Its lower rim climbs towards the ear ports.
# Two aft swept feathers echo the crest of an egret in the coastal wind.
loft(
    "Graphite",
    H,
    [
        (146, 0, -0.7, 5.8, 6.4),
        (150, 0, -1, 9, 10),
        (156, 0, -0.6, 11, 11.5),
        (165, 0, -0.6, 11.6, 12.5),
        (173, 0, 0, 9, 10),
        (176, 0, 0, 5.3, 6),
    ],
    20,
    0.85,
)
loft(
    "Porcelain",
    H,
    [
        (147.6, 0, -1.5, 6.4, 7.6, 1.1),
        (149.2, 0, -1.9, 8.1, 9.3, 1.8),
        (152.2, 0, -1, 9.9, 11, 2),
        (154.4, 0, -0.8, 11, 11.2, 1.9, 1.5),
    ],
    20,
)


def shield(a, t, r=0):
    u, v = sin(a), cos(a)
    convex = sin(t * pi)
    return (
        (11.15 + 0.85 * convex + r) * u,
        -1.15 - (12.95 + 0.88 * convex + r) * v,
        154.5 + 4.27 * (1 - v) + t * (14.65 - 4.2 * (1 - v)) + 0.46 * u * u,
    )


angles = [1.65 * (j / 14 - 1) for j in range(29)]
# Double skin with a dark lip around the curved glass.
for mat, t0, t1, r in [
    ("Glass", 0, 1, 0),
    ("Strait", 0.06, 0.14, 0.065),
    ("Surf", 0.81, 0.86, 0.08),
    ("Strait", 0.86, 0.98, 0.08),
]:
    rows = []
    for t in (
        (t0, (t0 + t1) / 2, t1)
        if t1 - t0 < 0.32
        else (0, 0.15, 0.32, 0.5, 0.68, 0.84, 1)
    ):
        rows.append(
            [shield(a, t, r) for a in angles]
            + [shield(a, t, r - 0.34) for a in angles[::-1]]
        )
    skin(mat, rows, H)
for t in (0.02, 0.985):
    strand("Alloy", H, [shield(a, t, 0.11) for a in angles], 0.32)
strand("Signal", H, [shield(a, 0.79, 0.18) for a in angles[3:26]], 0.16)
loft(
    "Mist",
    H,
    [
        (166.5, 0, -0.8, 12.3, 13.33, -1.9),
        (169, 0, -1, 12.59, 13.85, -1.65),
        (172.1, 0, -0.7, 11.84, 12.3, -1.55),
    ],
    24,
    0.93,
)
loft(
    "Porcelain",
    H,
    [
        (168.4, 0, -1.22, 12.68, 14.25, -1.18),
        (170.6, 0, -1.2, 12.64, 13.89, -0.66),
        (175.7, 0, -0.04, 10.65, 10.72, 0.18),
        (178.7, 0, 0.79, 6.14, 7.05, 0.21),
        (179.22, 0, 0.85, 3.7, 3.83, 0.27),
    ],
    24,
    0.93,
)
ferrule("Flex", H, 0, 0, 146.7, 6.1, 6.35, 9.7)
ferrule("Alloy", H, 0, 0, 146.1, 6.5, 6.7, 1.8)
for s, side in sides:
    normal = (s, 0, 0)
    plate(
        "Strait",
        H,
        [
            (s * 11, -7, 151.6),
            (s * 12.1, -2, 161.9),
            (s * 11.6, 6.3, 164.8),
            (s * 9.8, 9.6, 154.1),
            (s * 8.1, 3.1, 149.8),
        ],
        normal,
        2,
    )
    for mat, x, r, h in [
        ("Graphite", 11.52, 5.6, 3.6),
        ("Alloy", 13.2, 4.73, 1.14),
        ("Surf", 13.77, 3.87, 0.9),
        ("Flex", 14.11, 3.11, 0.94),
        ("Signal", 14.59, 1.87, 0.47),
    ]:
        side_cap(mat, H, s, x, 2.1, 161.74, r, h, 16)
    plate(
        "Porcelain",
        H,
        [
            (s * 13.4, 3.7, 165.7),
            (s * 12.4, 9.2, 170.5),
            (s * 9.3, 19.3, 173.8),
            (s * 12.7, 13.4, 165.8),
            (s * 13.75, 6.3, 161),
        ],
        normal,
        2.2,
    )
    plate(
        "Surf",
        H,
        [
            (s * 12.6, 6.2, 161.1),
            (s * 12.6, 11.3, 165.1),
            (s * 10, 16.8, 166.1),
            (s * 10.9, 12.4, 161.1),
            (s * 11, 7.8, 157.9),
        ],
        normal,
        2,
    )
    strand(
        "Amber",
        H,
        [(s * 13.5, 4.1, 165.9), (s * 12.65, 9.2, 170.7), (s * 9.5, 19.2, 173.87)],
        0.37,
    )
    strand(
        "Strait",
        H,
        [
            (s * 3, -14.83, 170.1),
            (s * 3.3, -12.62, 174.74),
            (s * 3.4, -8.41, 177.75),
            (s * 3.45, -3.1, 179.3),
            (s * 3.23, 2, 179.4),
            (s * 3.2, 7.9, 178.62),
            (s * 2.1, 11.66, 175.17),
        ],
        0.54,
    )
    for t in range(3):
        x = 3.2 + 1.42 * t
        strand(
            "Graphite",
            H,
            [
                (s * x, -12.24 + 0.43 * t, 151.1),
                (s * (x + 0.75), -12.18 + 0.43 * t, 153.07),
            ],
            0.36,
        )
    # Thin reflected sky stripes at the outer lens, off the sight line.
    strand(
        "Mist",
        H,
        [shield(s * (0.97 + 0.15 * t), t, 0.19) for t in (0.39, 0.49, 0.61, 0.72)],
        0.12,
    )
    strand(
        "Surf",
        H,
        [shield(s * (1.055 + 0.16 * t), t, 0.19) for t in (0.51, 0.62, 0.72)],
        0.115,
    )
# Navigation repeater at the nape is visible from the follow camera.
ferrule("Strait", H, 0, 10.5, 161.4, 7.15, 2, 7.1, 14, 0.48)
for i in range(3):
    z = 159.5 + 1.7 * i
    strand(
        "Signal" if i == 1 else "Alloy",
        H,
        [(-4.76, 12.41, z + 0.54), (0, 12.84, z), (4.76, 12.41, z + 0.54)],
        0.33,
    )


# The floating waist allows the chest to fold over the hips on the bike.
loft(
    "Flex",
    P,
    [
        (84, 0, 1, 10, 7),
        (89, 0, 0.6, 15.5, 9.5),
        (96, 0, 0, 16.5, 10.1),
        (103, 0, 0, 13.3, 9.5),
        (107, 0, 0, 12.4, 8.5),
    ],
)
loft(
    "Flex",
    T,
    [
        (99, 0, 0.3, 11.5, 8.1),
        (106, 0, 0.3, 12.3, 8.7),
        (114, 0, 0.4, 12.8, 9.3),
        (125, 0, 0, 16.3, 11.8),
        (136, 0, 0, 17, 10.7),
        (142, 0, 0, 11, 7.4),
    ],
    16,
)
loft(
    "Strait",
    T,
    [
        (117, 0, 0.44, 13.9, 10.2, 0, 2),
        (121, 0, 0.05, 16, 11.4, 0, 1.8),
        (131, 0, 0, 18, 12.74),
        (137, 0, 0, 17.9, 10.5),
        (141.7, 0, 0, 12.1, 7.66),
    ],
    16,
)
for j in range(3):
    z = 104.4 + 5.22 * j
    loft(
        ["Graphite", "Strait", "Mist"][j],
        T,
        [
            (z, 0, 0, 12 + j * 0.7, 9.85 + 0.42 * j, 0, 1.9),
            (z + 0.96, 0, 0, 13.25 + 0.7 * j, 10.32 + 0.42 * j, 0, 1.65),
            (z + 4.99, 0, 0, 13.52 + 0.7 * j, 10.44 + 0.42 * j, 0, 1.65),
            (z + 5.42, 0, 0, 12 + 0.7 * j, 10 + 0.42 * j, 0, 1.6),
        ],
        16,
    )
    strand(
        "Alloy",
        T,
        [
            (-8.3, -9.84 - 0.4 * j, z + 3.72),
            (0, -10.72 - 0.42 * j, z + 2.18),
            (8.3, -9.84 - 0.4 * j, z + 3.72),
        ],
        0.29,
    )
ferrule("Alloy", P, 0, 0, 97.2, 16.3, 10.5, 6.6, 16)
ferrule("Graphite", P, 0, 0, 97.7, 16.72, 10.95, 4.89, 16)
ferrule("Strait", P, 0, -10.8, 97.3, 5.2, 1.9, 5.4, 10, 0.49)
ferrule("Amber", P, 0, -12.3, 97.35, 3.39, 0.8, 2.1, 8, 0.48)
ferrule("Mist", T, 0, 0, 141.8, 11.2, 8.46, 4.6, 16)
ferrule("Strait", T, 0, 0, 143.85, 9.45, 8.08, 2.3, 16)
# Matching flight feathers on the cuirass and dorsal fairing.
for s, side in sides:

    def mirror(points):
        return [(s * x, y, z) for x, y, z in points]

    for j in range(2):
        z = 119.2 + j * 5.2
        plate(
            "Porcelain" if j else "Mist",
            T,
            mirror(
                [
                    (1.02, -14.71 - j * 0.86, z + 1),
                    (8.4, -14.06 - j * 0.86, z + 2.09),
                    (16.89, -9.65 - j * 0.86, z + 6.18),
                    (15.5, -9.17 - j * 0.86, z + 11.72),
                    (6.24, -13.56 - j * 0.86, z + 8.91),
                    (1.01, -14.17 - j * 0.86, z + 6.2),
                ]
            ),
            front,
            2.66,
            0.12,
        )
        strand(
            "Strait",
            T,
            mirror(
                [
                    (1.1, -14.94 - j * 0.86, z + 1.21),
                    (8.44, -14.37 - j * 0.86, z + 2.27),
                    (16.22, -10.6 - j * 0.86, z + 6.13),
                ]
            ),
            0.45,
        )
    plate(
        "Porcelain",
        T,
        mirror(
            [
                (0.65, -15.46, 132.77),
                (7.1, -14.46, 136.23),
                (16.16, -11.06, 137.52),
                (14.79, -6.17, 141.7),
                (8.22, -7.66, 142.1),
                (0.9, -11.22, 138.17),
            ]
        ),
        front,
        2.9,
    )
    strand(
        "Signal",
        T,
        mirror(
            [
                (1, -15.36, 131.42),
                (6.79, -14.86, 134.68),
                (12.5, -12.87, 135.35),
                (16.34, -10.66, 135.8),
            ]
        ),
        0.54,
    )
    strand("Amber", T, mirror([(11.34, -11.89, 137.31), (14.95, -10.69, 137.97)]), 0.39)
    plate(
        "Mist",
        P,
        mirror(
            [
                (3, -10.74, 93.74),
                (7, -10.27, 89.74),
                (14, -7.66, 90.06),
                (15.14, -6.45, 95.23),
                (6.79, -10.82, 95.77),
            ]
        ),
        front,
        2.14,
    )
    plate(
        "Strait",
        P,
        mirror(
            [
                (2.11, 10.8, 94.5),
                (11.77, 8.45, 94.6),
                (14.53, 6.87, 89.09),
                (6.31, 10.77, 86.84),
                (2.18, 10.8, 90.73),
            ]
        ),
        back,
        2.44,
    )
    strand(
        "Alloy",
        P,
        mirror([(3, 11.23, 92.55), (10.66, 9.17, 92.04), (13.41, 7.95, 90.32)]),
        0.57,
    )
    for i in range(2):
        ferrule(
            "Mist" if i == 0 else "Amber",
            P,
            s * (9 + 2.64 * i),
            -10.39 + 0.53 * i,
            98.02,
            0.79,
            0.71,
            3.47,
            6,
        )
    side_cap("Graphite", P, s, 15.3, 0, 92.36, 5.2, 3)
    side_cap("Mist", P, s, 16.74, 0, 92.36, 4.14, 1.44)
    side_cap("Strait", P, s, 17.27, 0, 92.36, 2.68, 1.24)
    for j in range(3):
        strand(
            "Alloy",
            T,
            mirror(
                [
                    (12.76, -5.1, 106.5 + 5 * j),
                    (14.7 + j * 0.55, -2.9, 109.32 + 5 * j),
                    (14.9 + j * 0.55, 3.13, 110.8 + 5 * j),
                ]
            ),
            0.57,
        )
    # Back feathers swept inboard towards a narrow illuminated spine.
    for j in range(3):
        z = 114.4 + j * 6.08
        plate(
            "Porcelain" if j != 1 else "Mist",
            K,
            mirror(
                [
                    (1.4, 20.72, z + 0.3),
                    (7.6, 20.13, z + 2.8),
                    (13, 17.46, z + 8.37),
                    (12.29, 16.8, z + 13.26),
                    (5.8, 19.85, z + 8.55),
                    (1.43, 21.3, z + 6.4),
                ]
            ),
            back,
            2.82,
            0.12,
        )
        strand(
            "Strait",
            K,
            mirror(
                [
                    (1.54, 21.2, z + 0.51),
                    (7.56, 20.45, z + 3.32),
                    (12.74, 17.93, z + 8.54),
                ]
            ),
            0.57,
        )
    strand("Amber", K, mirror([(7.25, 20.73, 131.6), (11.7, 18.74, 135.8)]), 0.65)
    for j in range(3):
        strand(
            "Graphite",
            K,
            mirror([(3.46, 21.26, 123.53 + 2 * j), (7.38, 20.59, 125.03 + 2 * j)]),
            0.32,
        )
    jet = "Jet_" + side
    x = 14.4 * s
    loft(
        "Graphite",
        jet,
        [
            (114, x, 15, 3.42, 3.42),
            (118, x, 15, 4.62, 4.62),
            (129, x, 15, 4.4, 4.7),
            (137, x, 15, 3.55, 3.86),
            (139, x, 15, 2.6, 3.04),
        ],
    )
    ferrule("Strait", jet, x, 15, 127, 5.2, 5.4, 14.9)
    ferrule("Porcelain", jet, x, 15, 131.7, 5.4, 5.62, 7.19)
    for z, col, r in [
        (114.61, "Signal", 4.12),
        (116.41, "Alloy", 4.85),
        (118.96, "Amber", 5.13),
        (126.6, "Surf", 5.41),
    ]:
        ferrule(col, jet, x, 15, z, r, r + 0.2, 1.57)
    for j in range(3):
        k = j - 1
        strand(
            "Signal" if not k else "Alloy",
            jet,
            [(x + 1.74 * k, 20.46, 121.21), (x + 1.74 * k, 20.46, 125.42)],
            0.32,
        )
loft(
    "Graphite",
    K,
    [
        (112, 0, 12.5, 6, 3.5),
        (117, 0, 13.92, 11.2, 5.5),
        (130, 0, 14.1, 12.6, 6.42),
        (137, 0, 12.77, 11.2, 5.61),
        (141, 0, 9.18, 7.69, 3.1),
    ],
    14,
    0.57,
)
ferrule("Strait", K, 0, 20.4, 126.8, 2.95, 1.92, 23, 10, 0.6)
for j in range(4):
    ferrule(
        "Signal" if j != 3 else "Amber",
        K,
        0,
        22.46,
        120.1 + j * 4.44,
        1.26,
        0.4,
        3.34,
        8,
        0.54,
    )
for j in range(3):
    strand(
        "Graphite",
        K,
        [
            (-3.68, 17.96, 136.2 + j * 1.56),
            (0, 18.13, 136.2 + j * 1.56),
            (3.68, 17.96, 136.2 + j * 1.56),
        ],
        0.39,
    )


# Mechanical stops sit on single bones. The flexible gaskets remain visible
# between rigid plates in the extreme elbow and knee angles of Bike and Drop.
for s, side in sides:
    shoulder, fore, hand = [
        prefix + side for prefix in ("UpperArm_", "Forearm_", "Hand_")
    ]
    thigh, shin, boot = [prefix + side for prefix in ("Thigh_", "Shin_", "Boot_")]
    side_axis = (s, 0, 0)

    def mirror(points):
        return [(x * s, y, z) for x, y, z in points]

    joint("Flex", shoulder, 19.64 * s, 0, 133.7, 6.73, 7.48, 7.73)
    loft(
        "Graphite",
        shoulder,
        [
            (108, s * 24, 0, 4.14, 4.24),
            (112, s * 23, 0, 5.2, 5.01),
            (121, s * 21.92, 0.09, 4.86, 5.24),
            (129, s * 19.75, 0, 5.64, 6.09),
            (136, s * 18.91, 0, 4.9, 5.26),
        ],
    )
    # Swept shoulder vanes pick up the outer edge of the chest feathers.
    loft(
        "Porcelain",
        shoulder,
        [
            (127.05, s * 21.64, 0, 6.7, 7.81, 0, 1.18),
            (129.3, s * 21.58, 0, 8.16, 9.3),
            (135.69, s * 20.17, 0, 8.16, 9.11),
            (140.25, s * 18.61, 0, 6.31, 7.61),
            (141.62, s * 18.2, 0, 4.41, 5.9),
        ],
        16,
        0.74,
    )
    loft(
        "Strait",
        shoulder,
        [
            (122.64, s * 22.31, 0, 6.25, 6.78),
            (124.45, s * 22.16, 0, 7.02, 7.86),
            (128.14, s * 21.75, 0, 7.1, 8.02),
            (129, s * 21.34, 0, 6.26, 6.7),
        ],
        14,
    )
    ferrule("Surf", shoulder, s * 22.24, 0, 124.04, 7.34, 8.24, 1.23)
    plate(
        "Mist",
        shoulder,
        mirror(
            [
                (29.65, 0, 129.29),
                (28.77, 6.65, 132.7),
                (27.14, 5.85, 137.8),
                (27.39, -5.91, 137.12),
                (28.65, -6.27, 133),
            ]
        ),
        side_axis,
        2.75,
    )
    for j in range(3):
        strand(
            "Amber" if j == 0 else "Strait",
            shoulder,
            mirror(
                [
                    (29.22 - j * 0.45, -3.75, 132.03 + 2 * j),
                    (29.55 - j * 0.43, 0, 131.04 + 2 * j),
                    (29.19 - j * 0.4, 3.75, 132.03 + 2 * j),
                ]
            ),
            0.38,
        )
    ferrule("Mist", shoulder, 22.2 * s, 0, 117.88, 6.68, 6.82, 7.51)
    ferrule("Graphite", shoulder, 22.37 * s, 0, 114.33, 6.44, 6.72, 1.48)
    for j in range(2):
        strand(
            "Graphite",
            shoulder,
            mirror(
                [
                    (28.7, -2.54, 116.59 + j * 2.09),
                    (28.91, 0, 116.93 + j * 2.09),
                    (28.37, 3.76, 117.32 + j * 2.09),
                ]
            ),
            0.38,
        )
    joint("Flex", fore, 24 * s, 0, 108, 5.28, 5.23, 6.1)
    for mat, x, r, h in [
        ("Graphite", 28.24, 4.36, 2.7),
        ("Alloy", 29.46, 3.55, 1.63),
        ("Surf", 30.33, 2.06, 0.86),
    ]:
        side_cap(mat, fore, s, x, 0, 108, r, h)
    loft(
        "Porcelain",
        fore,
        [
            (86.5, 26.61 * s, -1.96, 3.83, 3.68),
            (89.63, 26.25 * s, -1.7, 4.77, 4.53),
            (99.54, s * 25, -0.82, 6.32, 6.09),
            (104.53, s * 24.57, -0.25, 6.13, 6.17),
            (105.4, s * 24.45, -0.2, 5.24, 5.31),
        ],
    )
    plate(
        "Strait",
        fore,
        mirror(
            [
                (31.52, -1.43, 89.41),
                (31.53, 2.21, 97.61),
                (31.42, 1.95, 104.41),
                (31.43, -4.12, 104.08),
                (31.69, -4.86, 96.6),
            ]
        ),
        side_axis,
        2.09,
    )
    strand(
        "Signal", fore, mirror([(31.92, -1.56, 93.13), (31.94, -1.37, 101.83)]), 0.43
    )
    ferrule("Graphite", fore, 26.47 * s, -1.96, 87.8, 4.67, 4.46, 3.41)
    ferrule("Amber", fore, 26.27 * s, -1.88, 89.56, 4.89, 4.71, 1.13)
    ferrule("Strait", fore, 24.66 * s, -0.44, 103.11, 6.35, 6.55, 1.58)
    # Flexible segmented gloves. The grip is also the canopy line endpoint.
    joint("Flex", hand, s * 26.41, -2, 82.9, 3.14, 4.67, 5.89)
    plate(
        "Mist",
        hand,
        mirror(
            [
                (29.41, -4.8, 79.2),
                (29.39, 1.5, 80.24),
                (29.44, 1, 85.15),
                (29.51, -5.17, 85.76),
            ]
        ),
        side_axis,
        1.88,
    )
    for j in range(4):
        y = -5.03 + j * 2.01
        z = 74.14 + abs(j - 1) * 0.95
        strand(
            "Graphite",
            hand,
            mirror([(26.66, y, 80.6), (26.34, y, z + 1.63), (24.87, y, z)]),
            1.02,
        )
        ferrule("Alloy", hand, 26.38 * s, y, 78.33, 1.24, 1.08, 1.81, 6)
    strand(
        "Flex",
        hand,
        mirror([(25, -5.34, 83.52), (23.85, -6.12, 80.92), (23.45, -5.85, 78.11)]),
        1.49,
    )
    # Hip sleeves, outer stabilizers, knee disks and carbon shin channels.
    x = 9 * s
    loft(
        "Flex",
        thigh,
        [
            (48, x, -1, 5.35, 5.38),
            (54, x, -1, 5.74, 5.96),
            (68, x, 0, 7.32, 7.72),
            (84, x, 0.44, 8.1, 8.61),
            (89, x, 0, 8.33, 8.9),
            (94, x, 0, 6.85, 7.45),
        ],
    )
    loft(
        "Mist",
        thigh,
        [
            (55.93, x, -1, 6.02, 6.17, 0, 1.15),
            (59, x, -0.64, 6.75, 7.55),
            (71.41, x, 0, 8.21, 8.68),
            (77.24, x, 0.26, 8.1, 8.4, 0, 1.4),
            (79.49, x, 0.19, 7.41, 8.06),
        ],
        14,
    )
    loft(
        "Porcelain",
        thigh,
        [
            (60.43, x, -3.26, 5.08, 5.22, 0, 2.3),
            (66.33, x, -3.01, 6.35, 6.29),
            (76.92, x, -2, 7.08, 7.12),
            (78.47, x, -1.83, 6.12, 6.04),
        ],
        14,
        0.68,
    )
    ferrule("Strait", thigh, x, 0.19, 80.35, 8.64, 9.98, 4.99)
    plate(
        "Strait",
        thigh,
        mirror(
            [
                (16.05, -1, 58.4),
                (17.05, 4.72, 65.12),
                (17.63, 4.73, 80.47),
                (17.69, -5.09, 80.47),
                (16.98, -4.63, 63),
            ]
        ),
        side_axis,
        3.4,
    )
    for j in range(2):
        strand(
            "Surf" if j else "Amber",
            thigh,
            mirror(
                [
                    (17.31, j * 1.45 - 1.67, 65.62 + 3 * j),
                    (17.91, j * 1.45 - 1.67, 76.58),
                ]
            ),
            0.42,
        )
    # Chevron ridges and an inset shackle break up the long leg plates.
    for j in range(2):
        strand(
            "Alloy" if j else "Strait",
            thigh,
            [
                (x - 4, -8.94, 64.53 + 2.5 * j),
                (x, -9.95, 63.09 + 2.5 * j),
                (x + 4, -8.94, 64.53 + 2.5 * j),
            ],
            0.4,
        )
    strand("Strait", thigh, mirror([(13.8, -8.64, 68.2), (14.4, -8.06, 75.88)]), 0.67)
    strand("Amber", thigh, mirror([(14.4, -8.06, 75.88), (14.49, -7.93, 77.44)]), 0.72)
    for j in range(2):
        strand(
            "Strait",
            thigh,
            [
                (x - 5, 7.19, 64.29 + 1.84 * j),
                (x, 8.42, 62.81 + 1.84 * j),
                (x + 5, 7.16, 64.29 + 1.84 * j),
            ],
            0.46,
        )
    ferrule("Graphite", thigh, x, -0.77, 56.55, 6.12, 6.45, 3.7)
    joint("Flex", shin, x, -1.01, 49, 5.81, 6.01, 7.73)
    for mat, a, r, t in [
        ("Graphite", 14.54, 5.12, 2.41),
        ("Alloy", 15.36, 4.44, 1.39),
        ("Strait", 16.2, 3.01, 0.89),
        ("Amber", 16.79, 1.69, 0.59),
    ]:
        side_cap(mat, shin, s, a, -1, 49, r, t)
    joint("Strait", shin, x, -5.68, 49, 5.64, 4.21, 6.39)
    plate(
        "Porcelain",
        shin,
        [
            (x, -10.83, 43.34),
            (x + 5.41, -10.08, 48.11),
            (x + 4.51, -9.83, 53),
            (x, -10.35, 55.68),
            (x - 4.51, -9.83, 53),
            (x - 5.41, -10.08, 48.11),
        ],
        front,
        2.94,
    )
    strand(
        "Strait",
        shin,
        [(x - 3.2, -10.42, 50.45), (x, -10.79, 49.1), (x + 3.2, -10.42, 50.45)],
        0.56,
    )
    loft(
        "Graphite",
        shin,
        [
            (10, x, 0, 4.27, 4.38),
            (18.32, x, 0.41, 4.85, 5.36),
            (33.43, x, 1.14, 6.91, 7.41),
            (40.14, x, 0.43, 6.57, 7.17),
            (45, x, -0.88, 5.41, 5.69),
        ],
        14,
    )
    loft(
        "Porcelain",
        shin,
        [
            (14.03, x, -0.74, 4.72, 5.01, 0, 1.27),
            (21.81, x, -0.54, 5.83, 6.04),
            (35.45, x, 0.05, 7.33, 7.81),
            (41.13, x, -0.32, 6.88, 7.54, 0, 1.32),
            (43.62, x, -0.71, 6.42, 6.86),
        ],
        14,
    )
    plate(
        "Strait",
        shin,
        mirror(
            [
                (9, -6.87, 17.14),
                (13.52, -8.44, 31.47),
                (14.4, -8.33, 41.42),
                (9, -9.41, 38.4),
                (3.6, -8.33, 41.4),
                (4.48, -8.44, 31.47),
            ]
        ),
        front,
        2.47,
    )
    strand("Signal", shin, [(x, -8.05, 23.25), (x, -9.28, 34.38)], 0.46)
    plate(
        "Strait",
        shin,
        mirror(
            [
                (9, 6.52, 18.41),
                (14, 7.55, 31.47),
                (13.4, 8.21, 39.61),
                (9, 9.56, 41.09),
                (4.6, 8.21, 39.61),
                (4, 7.55, 31.47),
            ]
        ),
        back,
        2.42,
    )
    for j in range(4):
        z = 29.92 + 2.64 * j
        strand(
            "Surf" if j == 3 else "Graphite",
            shin,
            [(x - 3.4, 8.34, z), (x, 9.52, z - 0.86), (x + 3.4, 8.34, z)],
            0.54,
        )
    ferrule("Strait", shin, x, 0, 15.16, 5.39, 6.09, 4.63)
    ferrule("Amber", shin, x, 0, 16.22, 5.61, 6.39, 1.19)
    # Broad heel and rocker sole. Toe height remains clear of the ground.
    for j in range(3):
        strand(
            "Graphite",
            boot,
            [
                (x - 4.6, -12 + 5.2 * j, 0.62),
                (x, -13 + 5.2 * j, 0.45),
                (x + 4.6, -12 + 5.2 * j, 0.62),
            ],
            0.39,
        )
    joint("Flex", boot, x, 0, 10, 5.2, 5.4, 5.4)
    loft(
        "Graphite",
        boot,
        [
            (0.48, x, -5.01, 5.54, 10.89),
            (0.94, x, -5.76, 6.14, 12.34),
            (2.29, x, -5.84, 6.32, 12.81),
            (3.33, x, -5.34, 6.08, 12.1),
        ],
        16,
        0.56,
    )
    loft(
        "Porcelain",
        boot,
        [
            (2.89, x, -5.64, 6.16, 12.4),
            (5.54, x, -5.93, 6.26, 12.29),
            (8.93, x, -3.27, 5.82, 9.71, 1.12),
            (12.6, x, 0.11, 5.22, 5.81),
        ],
        16,
        0.57,
    )
    loft(
        "Strait",
        boot,
        [
            (2.81, x, -14.41, 5.97, 4.57),
            (5.88, x, -14.38, 5.81, 4.51),
            (7.74, x, -13.44, 4.99, 3.61),
        ],
        12,
        0.6,
    )
    side_cap("Graphite", boot, s, 14.45, -0.21, 9.66, 3.36, 2.48)
    side_cap("Surf", boot, s, 15.61, -0.21, 9.66, 2.19, 0.85)
    strand(
        "Amber",
        boot,
        [(x - 4.52, 6.16, 6.04), (x, 6.86, 5.67), (x + 4.52, 6.16, 6.04)],
        0.83,
    )


# Replace only the suit. Preserve the armature, action names and bind transforms.
mesh.from_pydata(vertices, [], faces)
if mesh.validate():
    raise ValueError("Invalid armor topology")
for poly, (colour, smooth) in zip(mesh.polygons, shades, strict=True):
    poly.material_index = colour
    poly.use_smooth = smooth
mesh.update()
for bone, indices in weights.items():
    assert rig.data.bones.get(bone) is not None, bone
    group = body.vertex_groups.get(bone) or body.vertex_groups.new(name=bone)
    group.add(indices, 1, "REPLACE")
assert len([g for g in body.modifiers if g.type == "ARMATURE"]) == 1
assert len(weights) >= 18
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
rig.animation_data.action = bpy.data.actions["Idle"]
sc.frame_set(1)
output = ROOT / "source-code/frontend-web-ux/public/assets/egret.glb"
bpy.ops.export_scene.gltf(
    filepath=str(output),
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
print("EGRET", len(vertices), len(faces), len(weights), output, flush=True)
sc.camera.location = (2.12, -5.26, 1.26)
sc.camera.rotation_euler = (
    (Vector((0, 0, 0.91)) - sc.camera.location).to_track_quat("-Z", "Y").to_euler()
)
sc.camera.data.lens = 86
sc.render.resolution_x = 700
sc.render.resolution_y = 960
sc.cycles.samples = 32
sc.render.filepath = "//egret.png"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "models/egret.blend"), compress=True)
bpy.ops.render.render(write_still=True)
