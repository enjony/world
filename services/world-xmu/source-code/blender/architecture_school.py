"""Sandbox-only interpretation of the Architecture and Civil Engineering school.

Local metres, right and seaward, turned clockwise from game east/south.
The 2025 admissions film shows five east storeys, paired gables and a membrane.
The roof outline and courts are approximate. No surveyed building ID exists.
"""

from pathlib import Path
from math import cos, radians, sin, tau
import hashlib
import json

import bpy
from landmark_trim import Trim

ROOT = Path(__file__).resolve().parents[2]
SOURCES = Path("data/survey/architecture-school/sources.json")
TARGET = (-982, 8, 152)
FRAME = (TARGET[0], TARGET[2], radians(-9.5))
STONE, LIGHT, BASE = "e4decf", "f5f1df", "a79988"
GLASS, FRAME_COLOR, TILE = "335e79", "e9e8de", "c4795a"
FLOOR = 3.65
PLINTH = 0.28

# x bounds, south bounds, estimated floor count. Subtract contact intervals
# before allocating bays so that windows never appear behind another wing.
WINGS = {
    "south-west": (-29, -6, 2, 11, 5),
    "centre": (-6, 6, 2, 13, 5),
    "south-east": (6, 31, 2, 11, 5),
    "west": (-29, -18, -45, 2, 5),
    "north": (-18, 14, -25, -16, 5),
    "gallery": (-3, 3, -16, 2, 5),
    "east": (25, 31, -16, 2, 5),
}


def edges(name):
    left, right, back, front, levels = WINGS[name]
    for wall, axis, facing, a, b in (
        (front, 0, 1, left, right),
        (back, 0, -1, left, right),
        (right, 1, 1, back, front),
        (left, 1, -1, back, front),
    ):
        cuts = {a, b}
        adjacent = []
        for x0, x1, y0, y1, height in WINGS.values():
            u, v, p, q = (y0, y1, x0, x1) if axis else (x0, x1, y0, y1)
            if (p if facing > 0 else q) != wall or v <= a or u >= b:
                continue
            cuts.update((max(a, u), min(b, v)))
            adjacent.append((u, v, height))
        cuts = sorted(cuts)
        for u, v in zip(cuts, cuts[1:]):
            lo = max([0] + [n for l, r, n in adjacent if l <= u and v <= r])
            if lo < levels:
                yield axis, wall, facing, u, v, lo, levels


def facade(m, axis, wall, sign, start, end, first, levels):
    def part(t, offset, h, w, d, height, tint):
        normal = wall + sign * offset
        if axis:
            m.block(normal, t, h, d, w, height, tint)
        else:
            m.block(t, normal, h, w, d, height, tint)

    span = end - start
    mid = (start + end) / 2
    east = axis and wall == 31
    bays = max(1, round(span / 3.9))
    pitch = span / bays
    for level in range(first, levels):
        if east:
            bays = (
                (3 if level in (0, 4) else 2) if span == 9 else (6 if level == 4 else 4)
            )
            pitch = span / bays
        floor = PLINTH + FLOOR * level
        head = floor + 2.87
        sill = floor + 0.79
        # Thick shell with clear reveals. The sill and lintel rows run
        # along the complete edge. Corner returns stay inside the slab.
        for z, h in ((floor + 0.46, 0.66), (head + 0.39, 0.78)):
            part(mid, -0.18, z, span, 0.36, h, STONE)
        if level == 0:
            part(mid, 0.04, 0.36, span, 0.08, 0.39, BASE)
        for i in range(bays):
            t = start + (i + 0.5) * pitch
            w = (
                min(1.96, pitch * 0.53)
                if not east
                else (pitch * 0.82 if span == 18 and level == 4 else 1.09)
            )
            # On short return walls close the masonry, leaving no slit.
            if pitch < 2:
                part(t, -0.18, (head + sill) / 2, pitch, 0.36, head - sill, STONE)
                continue
            for s in (-1, 1):
                part(
                    t + s * (pitch + w) / 4,
                    -0.18,
                    (head + sill) / 2,
                    (pitch - w) / 2,
                    0.36,
                    head - sill,
                    STONE,
                )
                part(
                    t + s * (w / 2 - 0.041),
                    -0.115,
                    (head + sill) / 2,
                    0.082,
                    0.11,
                    head - sill,
                    FRAME_COLOR,
                )
            part(t, -0.19, (head + sill) / 2, w - 0.16, 0.041, head - sill, GLASS)
            part(t, -0.1, (head + sill) / 2, 0.056, 0.1, head - sill, FRAME_COLOR)
            part(t, -0.09, head - 0.48, w, 0.08, 0.067, FRAME_COLOR)
            part(t, 0.075, sill, w + 0.34, 0.235, 0.122, LIGHT)
            part(t, 0.046, head + 0.035, w + 0.28, 0.115, 0.14, LIGHT)
        part(mid, 0.043, floor + FLOOR - 0.14, span, 0.086, 0.116, LIGHT)


def pitched(m, x, y, length, width, h, vertical=False):
    """Closed hipped clay tile roof and ridge, including thin stepped courses."""

    def pt(u, v, z):
        return (x - v, y + u, z) if vertical else (x + u, y + v, z)

    a, b = length / 2, width / 2
    hip = min(0.44 * width, a * 0.79)
    rise = min(2.45, width * 0.227)

    def ring(t, offset):
        return [
            pt(i * (a - t * hip), j * (b * (1 - t) + 0.06), h + t * rise + offset)
            for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))
        ]

    m.loft([ring(0, -0.18), ring(0, 0), ring(1, 0)], TILE)
    for i in range(12):
        t = i / 12
        # Separate shallow courses following each of the two broad pitches.
        for sign in (-1, 1):

            def strip(e):
                return [
                    pt(p * (a - s * hip), sign * (b * (1 - s) + 0.06), h + s * rise + e)
                    for p, s in ((-1, t), (1, t), (1, t + 0.027), (-1, t + 0.027))
                ]

            rows = [strip(-0.014), strip(0.041)]
            if sign < 0:
                rows = [row[::-1] for row in rows]
            m.loft(rows, "cd6945")
    m.block(
        x,
        y,
        h + rise + 0.081,
        *((0.31, 2 * (a - hip) + 0.12) if vertical else (2 * (a - hip) + 0.12, 0.31)),
        0.17,
        "a24329",
    )


def school(m):
    for name, (l, r, n, s, levels) in WINGS.items():
        x, y = (l + r) / 2, (n + s) / 2
        w, d = r - l, s - n
        m.block(x, y, -0.031, w, d, 0.622, BASE)
        for level in range(levels):
            m.block(x, y, PLINTH + level * FLOOR + 0.065, w, d, 0.13, STONE)
        for segment in edges(name):
            facade(m, *segment)
        h = PLINTH + levels * FLOOR
        m.block(x, y, h + 0.09, w, d, 0.18, LIGHT)
        if name == "centre":
            pitched(m, x, y, 12.5, 11.6, h + 0.36)
            continue
        if name == "gallery":
            continue
        vertical = d > w
        length, width = (d, w) if vertical else (w, d)
        pitched(m, x, y, length + 0.55, width + 0.65, h + 0.36, vertical)


def atrium(m):
    # Hall and gallery photographs. The precise orientation of the railings,
    # arched doorway and pane grid relative to the roof is inferred.
    h = PLINTH + 5 * FLOOR
    m.block(14, -7, -0.065, 22, 18, 0.69, "895637")
    # End screen between the two wings. Leave an actual 2.6 m opening,
    # including the shallow segment above the head of the jambs.
    y = -16
    for i in range(5):
        x = 14.12 + i * 2.69
        m.block(x, y, h / 2 + 0.14, 0.24, 0.46, h - 0.28, LIGHT)
        if i < 4:
            m.block(x + 1.345, y, (h + 3.45) / 2, 2.45, 0.098, h - 3.45, "819e9c")
    for j in range(11):
        m.block(19.5, y, 3.45 + j * 1.53, 11, 0.29, 0.13, LIGHT)
    for sign in (-1, 1):
        m.block(19.5 + sign * 3.42, y, 1.86, 4.16, 0.48, 3.17, STONE)
    for i in range(12):

        def rim(at):
            u = at / 6 - 1
            x = 19.5 + u * 1.34
            low = 3.18 - 0.52 * u * u
            return [
                (x, y + dy, z)
                for dy, z in ((0.24, low), (-0.24, low), (-0.24, 3.45), (0.24, 3.45))
            ]

        m.loft([rim(i), rim(i + 1)], LIGHT)
    # The plaque is visible at 00:27 in the 2024 admissions film. Its
    # placement relative to the entrance is estimated.
    m.block(22.77, -16.27, 2.28, 1.7, 0.064, 0.57, "b2744e")
    for z in [2.05, 2.51]:
        m.block(22.77, -16.315, z, 1.62, 0.028, 0.026, "83462e")
    for level in (1, 2, 3, 4):
        z = PLINTH + level * FLOOR
        m.block(4.24, -7, z, 2.48, 18, 0.23, LIGHT)
        for i in range(10):
            m.block(5.39, 1.85 - i * 1.95, z + 0.56, 0.08, 0.085, 1.07, "716e66")
        for j in range(5):
            m.block(5.39, -7, z + 0.28 + j * 0.208, 0.085, 18, 0.055, "a09785")


def roof(m):
    # 2025 admissions film, 7.3s and 8.5s. Paired masonry gables with
    # round medallions, perforated screen and the high white hall canopy.
    h = PLINTH + 5 * FLOOR
    for y in (6.5, -12.4):
        m.loft(
            [
                [
                    (x, y + dy, z)
                    for dy, z in (
                        (4, h - 0.12),
                        (-4, h - 0.12),
                        (-4, h + 0.48),
                        (0, h + 2.75),
                        (4, h + 0.48),
                    )
                ]
                for x in (30.7, 31.12)
            ],
            STONE,
        )
        m.loft(
            [
                [
                    (
                        x,
                        y - 0.51 * cos(i * tau / 20),
                        h + 0.88 + 0.51 * sin(i * tau / 20),
                    )
                    for i in range(20)
                ]
                for x in (31.12, 31.22)
            ],
            LIGHT,
        )
        for sign in (-1, 1):
            m.block(31.08, y + sign * 4, h / 2, 0.16, 0.22, h, "d3c8b7")
    for i in range(13):
        m.block(14 + i * 11 / 12, -16.67, 7.61, 0.104, 0.76, 15.63, LIGHT)
    for i in range(7):
        m.block(19.5, -17, 1.55 + 2.24 * i, 11.26, 0.146, 0.12, LIGHT)
    # Taper the high membrane to its central peak. The edge stays above
    # the adjoining clay eaves. Six trussed stations sit on the hall edge.
    z0 = h + 2.74
    m.loft(
        [
            [
                (14 + i * 11.41 * t, -7 + j * 9.65 * t, z)
                for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))
            ]
            for t, z in [
                (1, z0 - 0.17),
                (1, z0),
                (0.57, z0 + 0.49),
                (0.21, z0 + 1.1),
                (0.027, z0 + 2.22),
            ]
        ],
        "fcfbef",
    )
    for y in (-15.9, 1.9):
        for j in range(6):
            for sign in (-1, 1):

                def box(x, z):
                    return [
                        (x + i * 0.078, y + k * 0.077, z)
                        for i, k in ((-1, 1), (1, 1), (1, -1), (-1, -1))
                    ]

                x = 4.95 + 3.62 * j
                m.loft([box(x + sign * 1.68, h - 0.15), box(x, z0 - 0.02)], LIGHT)


def build(folder):
    reference = json.loads((ROOT / SOURCES).read_bytes())
    for row in reference["references"]:
        path = ROOT / SOURCES.parent / row["file"]
        if hashlib.sha256(path.read_bytes()).hexdigest() != row["sha256"]:
            raise ValueError(f"Architecture reference changed: {path}")
    material = bpy.data.materials.new("曾呈奎楼 · 石材与陶瓦")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Trim"
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.73
    material.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    notes = "大学路 182 号曾呈奎楼 A 座。按校图、学院 2025 年航拍与中庭照片补绘。位置、翼楼边界、层高、门窗及中庭朝向均为估算，无独立 OSM 编号。"
    result = dict(
        name=reference["name"],
        target=list(TARGET),
        sources=[
            reference["addressSource"],
            "https://archt.xmu.edu.cn/info/1422/18724.htm",
            reference["map"],
            reference["overhead"]["source"],
            str(SOURCES),
        ],
        notes=notes,
    )
    for key, label, draw in (
        ("school", "楼翼与红瓦", school),
        ("atrium", "中庭与回廊", atrium),
        ("roof", "中庭顶盖", roof),
    ):
        m = Trim()
        draw(m)
        report = m.finish(folder, material, "architecture-" + key, FRAME)
        ob = folder.objects["trim-architecture-" + key]
        ob.name = "曾呈奎楼 · " + label
        ob.color = (0.76, 0.72, 0.64, 1)
        ob["sources"] = str(SOURCES)
        ob["estimate"] = notes
        result[key] = report
    return result
