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
ANCHOR = (FRAME["x"], -FRAME["z"], FRAME["blenderLake"])
ANGLE = radians(360 - FRAME["bearingDeg"])
SHELTER = (FRAME["shelter"]["u"], FRAME["shelter"]["v"])
TARGET = FRAME["target"]
LOOK_AT = (TARGET[0], -TARGET[2], TARGET[1])
EYE = FRAME["eye"]
DIRECTION = (EYE[0]-TARGET[0], TARGET[2]-EYE[2], EYE[1]-TARGET[1])

# From the floating dock outward, as in valley-14.png. Distances are estimates.
DRAGONS = ((3, 0.5, 12.85), (2, -0.3, 15.45), (1, -1.1, 18.05))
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
            [
                [(x + u, y + v, z + t) for u, v in profile]
                for t in (-height / 2, height / 2)
            ],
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
        ob["placement"] = "Estimated from aerial imagery and shoreline photos"
        ob["lake_way"] = 152570681
        return ob


def dock():
    # A T of interlocking HDPE floats, with a continuous walkway at the centre.
    m = Equipment()
    for j in range(2, 24):
        cols = range(-16, 16) if j >= 20 else range(-3, 3)
        for i in cols:
            x, y = i * 0.5 + 0.25, j * 0.5 + 0.25
            m.block(
                x,
                y,
                0.08,
                0.493,
                0.493,
                0.38,
                LIGHT if (i + 2 * j) % 7 == 0 else BLUE,
                0.038,
            )
            if j % 2 == 0 and i % 2 == 0:
                m.rod(
                    (x - 0.25, y - 0.25, 0.20), (x - 0.25, y - 0.25, 0.277), 0.047, DARK
                )
    for x in (-7.6, -4.5, 4.5, 7.6):
        for y in (10.2, 11.8):
            m.rod((x, y, 0.25), (x, y, 0.37), 0.044, METAL)
            m.rod((x - 0.14, y, 0.37), (x + 0.14, y, 0.37), 0.033, METAL)
    # Bow and stern lines link each staggered hull to its inboard neighbour.
    for x in (-4.5, 4.5):
        tie = (x, 11.8, 0.34)
        for _, u, v in DRAGONS:
            m.rod(tie, (x + u, v - 0.37, 0.401), 0.013, IVORY)
            tie = (x + u, v + 0.37, 0.401)
    for side in (-1, 1):
        for u in (2.12, 3.24, 5.37):
            m.rod(
                (side * u, 9.39 if u > 4 else 8.81, 0.263),
                (side * 4.5, 10.2, 0.337),
                0.011,
                DARK,
            )
    # Short timber landing crossing the stone coping. Only its feet touch land.
    for j in range(25):
        m.block(
            0, -3.475 + j * 0.19, 0.296, 2.94, 0.182, 0.09, WOOD if j % 4 else "c68c59"
        )
    for i in range(3):
        m.block(
            0, -3.74 - i * 0.33, 0.226 - 0.146 * i - 0.21, 2.94, 0.34, 0.42, "998974"
        )
    for side in (-1, 1):
        x = side * 1.38
        m.block(x, -1.25, 0.19, 0.13, 4.7, 0.15, DARK)
        for y in (-3.34, -1.89, -0.44, 0.95):
            m.rod((x, y, -0.62), (x, y, 1.27), 0.048, METAL)
        for z in (0.82, 1.3):
            m.rod((x, -3.44, z), (x, 1.01, z), 0.041, METAL)

        # Safety ring with four reflective bands.
        def point(i, center=x - side * 0.08):
            return (
                center,
                -0.65 + 0.313 * cos(i * tau / 24),
                0.92 + 0.313 * sin(i * tau / 24),
            )

        for k in range(24):
            m.rod(point(k), point(k + 1), 0.069, IVORY if k % 6 == 0 else FIRE)
    return m


def shelter():
    """Open, thatched shore shelter beside the boats, as seen from the pontoon."""
    m = Equipment()
    beams, deck = "563623", "916342"
    m.block(0, 0, 0, 10, 3.8, 0.54, beams)
    for i in range(20):
        m.block(0, (i-9.5)*0.19, 0.306, 10.04, 0.181, 0.072, deck if i%3 else WOOD)
    for side in (-1, 1):
        for x in (-4.62, 0, 4.62):
            y = side * 1.52
            m.rod((x,y,0.32), (x,y,3.04), 0.097, beams)
            for sign in (-1, 1):
                if abs(x+sign)<5:
                    m.rod((x,y,2.02), (x+sign*0.71,y,2.84), 0.06, beams)
            m.rod((x,y,2.19), (x,y*0.54,2.84), 0.065, beams)
            m.block(x, 0, 2.96, 0.15, 4.04, 0.18, beams)
        m.block(0, side*1.52, 2.9, 10.12, 0.15, 0.2, beams)
    for i in range(34):
        for sign in (-1,1):
            x = (i-16.5)*0.25
            m.rod((x-0.43*sign,-1.51,0.45),(x+0.43*sign,-1.51,2.81),0.024,beams,sides=5)
    # Overlapping hipped courses with a thick straw edge and short ridge.
    for i in range(10):
        x, y, z = 5.5-i*0.24, 2.37-i*0.24, 2.81+i*0.146
        m.loft([[(sx*(x-r),sy*(y-r),z+h)
                 for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
                for r,h in [(0,0),(0,0.105),(min(y-0.035,0.299),0.294)]],
               ("b48a54","c69c62","bd9059")[i%3])
    m.rod((-3.46,0,4.37), (3.46,0,4.37), 0.14, "8e643d")
    # Stored hulls are distinct from the craft on the water. The open side
    # faces the blue walkway and follows the long axis of the shore platform.
    for x in (-3.52,-1.34):
        m.rod((x,-0.35,0.32), (x,-0.35,2.43), 0.058, METAL)
        for j in range(3):
            m.block(x,0.05,0.51+0.58*j,0.094,1,0.076,beams)
    for j,tint in enumerate((RED, "ffc328", IVORY)):
        h = 0.68+0.58*j
        m.loft([[(-2.42+2.05*t,0.105+0.34*(1-.9*t*t)*cos(i*tau/8),
                 h+0.135*sin(i*tau/8)+0.088*t*t) for i in range(8)]
                 for t in [i/6 for i in range(-6,7)]],tint,True)
    m.rod((0,0,2.44),(4.64,0,2.44),0.033,METAL)
    for j in range(8):
        x = 0.49+j*0.518
        m.rod((x,0,2.44),(x,0,2.19),0.021,METAL)
        m.block(x,0,1.88,0.45,0.138,0.62,DARK,0.049)
        for side in (-1,1):
            m.block(x+side*0.107,0.064,1.9,0.188,0.18,0.57,FIRE if j%3 else BLUE,0.039)
        for h in [1.72,1.88]:
            m.block(x,0.17,h,0.425,0.04,0.043,DARK)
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
        rings, [IVORY, FIRE, RED, RED, RED, FIRE, IVORY, IVORY, RED, WOOD, RED, IVORY]
    )
    for j in range(-4, 5):
        x = j * 0.98
        m.block(
            x, 0, 0.238, 0.285, 1.075 - 0.85 * abs(x / 6.04) ** 3.5, 0.07, WOOD, 0.025
        )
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
        m.rod(
            (6.17, side * 0.091, 1.14), (5.959, side * 0.175, 1.369), 0.044, GOLD, 0.014
        )
        m.rod(
            (6.51, side * 0.088, 1.042), (6.21, side * 0.344, 0.923), 0.018, GOLD, 0.008
        )
        m.rod(
            (6.19, side * 0.108, 1.058), (5.869, side * 0.177, 1.098), 0.089, RED, 0.013
        )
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
    for start in (11.55, 14.15, 16.75):
        for j in range(5):
            # Follow the open channel west of the inlet, clear of the north bank.
            x, v = 10 + 3.8 * j, start + 1.9 * j
            m.ball(x, v, 0.047, 0.183, 0.183, 0.157, RED if j % 2 == 0 else IVORY)
            if j == 4:
                m.rod((x, v, 0.06), (x, v, 0.779), 0.015, IVORY)
                m.block(x - 0.111, v, 0.697, 0.223, 0.014, 0.148, RED)
    return m


def build(folder):
    sources = json.loads((SOURCES / "sources.json").read_bytes())
    for ref in sources:
        if (
            hashlib.sha256((SOURCES / ref["file"]).read_bytes()).hexdigest()
            != ref["sha256"]
        ):
            raise ValueError("Siyuan Valley reference differs: " + ref["file"])
    materials = {}
    objects = []

    def add(m, *args):
        objects.append(m.emit(folder, materials, *args))

    add(dock(), "蓝色浮桥与登岸踏步", BLUE)
    for i, u, v in DRAGONS:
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
        add(m, f"龙舟 {i}", FIRE, u, v)
    for i, (u, color) in enumerate(
        zip((-3.24, -2.12, 2.12, 3.24), ("e1a329", RED, TEAL, BLUE)), 1
    ):
        add(small_craft(color), f"单人皮艇 {i}", color, u, 6.72, tau / 4)
    for i, u in enumerate((-5.37, 5.37), 1):
        add(small_craft(BLUE, True), f"立式桨板 {i}", IVORY, u, 7.83, tau / 4)
    add(buoys(), "水道浮标", RED)
    add(shelter(), "岸边草棚与木台", WOOD, *SHELTER, tau / 4)
    return {
        "name": "思源谷水库龙舟队水上训练基地",
        "targetGameXYZ": TARGET,
        "anchorGameXYZ": [ANCHOR[0], ANCHOR[2], -ANCHOR[1]],
        "waterWay": 152570681,
        "equipment": {
            "floatingDock": 1,
            "shoreShelter": 1,
            "storedHulls": 3,
            "lifeVests": 8,
            "dragonBoats": len(DRAGONS),
            "kayaks": 4,
            "paddleboards": 2,
            "buoys": 15,
        },
        "objects": len(objects),
        "triangles": sum(len(o.data.loop_triangles) for o in objects),
        "sources": list(dict.fromkeys(r["page"] for r in sources)),
        "referenceIndex": "data/survey/watersports/sources.json",
        "assumptions": "厦大体育教学部确认思源谷水库龙舟队基地。校方实拍可见蓝色拼接浮桥、三艘编号龙舟、皮艇、桨板与浮标。龙舟按 valley-14.png 从浮桥向外排列为 3、2、1。两套卫星图与对岸实拍交叉比对，取东南湾北侧凹槽口的西岸，详见 data/survey/watersports/location.md。草棚尺度、存放器材、浮桥布置、踏步、扶手、救生圈、船距、尺寸及常驻器材数量为场景推定。帆船训练另在临海码头。",
    }
