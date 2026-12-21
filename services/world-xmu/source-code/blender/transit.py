"""Build the bus stop and urban bus kit in Blender 4.5 LTS.

Metres. +X is the travel direction and -Y points towards the pavement.
The browser places these local prototypes along roads in the Siming scene.
"""

from math import cos, sin, pi
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from baicheng import Bridge, ROOT

STEEL, POST, INK, GLASS = "bbc9cd", "536875", "192e39", "415f70"
PALE, GREEN, STRIPE, WOOD = "e8eee8", "087969", "39b29c", "996344"
YELLOW, LAMP = "f7bd43", "fff7da"


class Part(Bridge):
    def box(self, x, y, z, w, d, h, colour, radius=0):
        a, b, r = w / 2, d / 2, radius
        if r:
            assert 0 < r < min(a, b)
            path = [(-a + r, -b), (a - r, -b), (a, -b + r), (a, b - r),
                    (a - r, b), (-a + r, b), (-a, b - r), (-a, -b + r)]
        else:
            path = [(-a, -b), (a, -b), (a, b), (-a, b)]
        self.loft([[(x + u, y + v, height) for u, v in path]
                   for height in (z - h / 2, z + h / 2)], colour)

    def tube(self, a, b, radius, colour, n=8):
        self.post(Vector(a), Vector(b), radius, colour, sides=n)

    def finish(self, name, offset):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        assert not mesh.validate(), name
        bm = bmesh.new()
        bm.from_mesh(mesh)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges), name
        assert all(f.calc_area() > 1e-7 for f in bm.faces), name
        bm.free()
        # Keep each hard edge and bake the palette to per-corner colours.
        # All pieces of a prototype can then be drawn in one instanced pass.
        tint = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
        for poly, colour, smooth in zip(mesh.polygons, self.materials, self.smooth, strict=True):
            poly.use_smooth = smooth
            rgba = [v / 255 for v in bytes.fromhex(colour)] + [1]
            for i in poly.loop_indices:
                tint.data[i].color_srgb = rgba
        mesh.calc_loop_triangles()
        print(name, len(mesh.loop_triangles), "triangles")
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = offset
        return obj


def timetable(m, x, y, lone=False):
    # The green header and cream timetable receive the local name and
    # direction-specific lines in the game, without shipping a font atlas.
    if lone:
        m.tube((x, y, -.27), (x, y, 2.86), .075, STEEL)
        m.box(x, y, .04, .36, .33, .36, POST, .045)
    m.box(x, y, 1.55, 1.05, .115, 1.66, POST, .032)
    m.box(x, y+.061, 1.55, .984, .021, 1.58, PALE)
    m.box(x, y+.026, 2.174, 1.02, .105, .358, GREEN)
    m.box(x, y-.06, 1.55, .91, .021, 1.47, GREEN)
    if lone:
        m.tube((x, y-.057, 2.75), (x, y+.057, 2.75), .321, PALE, 20)
        m.tube((x, y-.058, 2.75), (x, y+.058, 2.75), .29, GREEN, 20)
        m.box(x, y+.07, 2.762, .343, .03, .283, PALE)
        m.box(x, y+.09, 2.793, .271, .018, .134, GREEN)
        for side in (-1, 1):
            m.box(x+side*.115, y+.065, 2.588, .048, .06, .062, PALE)


def shelter():
    m = Part()
    b = m.box
    # Slim cantilevers support a pitched metal roof with a rolled eave.
    for x in (-3.52, -1.19, 1.19, 3.52):
        b(x, -.93, 1.36, .125, .16, 3.23, POST)
        b(x, -.93, .142, .245, .262, .421, STEEL, .036)
        b(x, .077, 2.89, .103, 2.19, .118, POST)
        m.tube((x, -.91, 2.22), (x, .68, 2.891), .057, STEEL)
    cross = [(-1.25, 2.93), (1.18, 2.98), (1.29, 3.01), (1.29, 3.09),
             (1.14, 3.16), (.28, 3.201), (-1.18, 3.091), (-1.25, 3.06)]
    m.loft([[(x, y, z) for y, z in cross] for x in (-4.08, 4.08)], STEEL)
    for i in range(-7, 8):
        b(.53*i, .16, 3.167, .037, 1.86, .068, "909fa8")
    b(0, 1.088, 2.827, 8.19, .254, .374, GREEN, .074)
    b(0, 1.13, 3.034, 8.19, .188, .067, STRIPE)
    b(0, 1.136, 2.627, 8.12, .141, .047, PALE)
    for x in (-2.41, 0, 2.41):
        b(x, -.025, 2.926, 1.95, .115, .047, LAMP)
    for x in (-2.35, 2.35):
        for z in (.655, 2.27):
            b(x, -.932, z, 2.31, .087, .075, POST)
        b(x, -.949, 1.435, 2.208, .056, 1.638, "88a7af")
        for z in (1.15, 1.206):
            b(x, -.914, z, 2.19, .018, .028, PALE)
        # Hardwood seat and steel end rests.
        for s in (-1, 1):
            u = x + .849*s
            b(u, -.546, .181, .083, .361, .533, POST)
            b(u, -.545, .537, .057, .051, .327, STEEL)
            b(u, -.556, .706, .057, .383, .059, STEEL)
        for k in range(4):
            b(x, -.722+k*.128, .45, 2.125, .117, .065, WOOD)
    b(0, -.967, 1.535, 1.24, .078, 1.63, POST)
    b(0, -.92, .858, .121, .082, 1.788, POST)
    timetable(m, 0, -.84)
    return m


def flag():
    m = Part()
    timetable(m, 0, 0, True)
    return m


def coach():
    """10.4 m battery bus with two kerbside doors, painted belt and HVAC."""
    m = Part()
    b = m.box
    b(0, 0, .456, 9.926, 2.13, .362, INK, .106)
    b(0, 0, 1.556, 10.38, 2.436, 2.263, PALE, .204)
    b(0, 0, .564, 10.418, 2.452, .289, GREEN, .202)
    b(0, 0, 2.059, 10.43, 2.457, 1.659, INK, .196)
    b(0, 0, 2.957, 10.364, 2.439, .18, STRIPE, .205)
    b(0, 0, 3.072, 9.968, 2.14, .103, PALE, .124)
    b(-1.43, 0, 3.194, 3.127, 1.754, .209, PALE, .169)
    for i in range(7):
        b(-2.487+i*.356, 0, 3.303, .132, 1.216, .023, POST)
    for s in (-1, 1):
        b(0, s*1.225, 1.122, 9.928, .036, .192, GREEN)
        b(0, s*1.225, .986, 9.925, .016, .067, STRIPE)
        for j in range(8):
            x = -4.34 + j*1.24
            if s == -1 and j in (3, 7):
                continue
            b(x, s*1.228, 2.083, 1.173, .026, 1.202, GLASS)
            b(x, s*1.24, 2.493, 1.141, .018, .272, "536f81")
            b(x, s*1.246, 2.345, 1.177, .011, .035, INK)
        for x in (-2.948, 2.808):
            m.tube((x, s*1.184, .462), (x, s*1.25, .462), .454, "1e272c", 16)
        for x in (-4.733, 1.309, 4.987):
            b(x, s*1.246, .704, .174, .027, .061, YELLOW)
        b(4.882, s*1.394, 2.66, .071, .468, .062, POST)
        b(4.871, s*1.591, 2.436, .179, .083, .442, INK)
        b(-5.159, s*.921, .829, .124, .169, .603, "c34d46")
        b(5.202, s*.788, .888, .085, .439, .214, INK)
        b(5.256, s*.788, .896, .051, .382, .093, LAMP)
        b(5.258, s*.918, .967, .05, .108, .044, YELLOW)
    for x in (-.62, 4.34):
        b(x, -1.242, 1.56, 1.249, .083, 2.322, INK)
        for s in (-1, 1):
            b(x+s*.295, -1.292, 1.592, .494, .025, 2.009, GLASS)
            b(x+s*.156, -1.311, 1.389, .025, .028, .548, YELLOW)
            b(x+s*.295, -1.31, .923, .482, .023, .041, PALE)
        b(x, -1.284, .422, 1.259, .088, .086, STEEL)
    b(5.225, 0, 1.846, .039, 2.092, 1.313, GLASS)
    b(5.247, 0, 2.35, .016, 2.084, .217, "577487")
    b(5.227, 0, 2.682, .042, 1.998, .341, "111821")
    b(-5.224, 0, 2.077, .043, 2.104, 1.113, GLASS)
    for i in range(4):
        b(-5.204, 0, .752+i*.094, .036, 1.337, .041, POST)
    for x in (5.232, -5.232):
        b(x, 0, .623, .028, .494, .168, "7cc27b")
    return m


def wheel():
    m = Part()
    for r, y, depth, colour, n in [(.463, 0, .167, "202427", 16), (.321, 0, .195, STEEL, 16),
                                   (.228, 0, .214, POST, 12), (.129, 0, .233, STEEL, 10)]:
        m.tube((0, y-depth/2, 0), (0, y+depth/2, 0), r, colour, n)
    for i in range(6):
        a = i * pi / 3
        m.box(.178*cos(a), 0, .178*sin(a), .044, .226, .044, PALE)
    return m


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    objects = [
        shelter().finish("Shelter", (0, 0, 0)),
        flag().finish("Flag", (5.65, 0, 0)),
        coach().finish("Coach", (0, 3.51, 0)),
        wheel().finish("Wheel", (-2.948, 2.231, .463)),
    ]
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "models/transit.blend"), compress=True)
    for obj in objects:
        obj.location = (0, 0, 0)
    out = ROOT / "source-code/frontend-web-ux/src/pages/home/transit.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out), export_format='GLB', export_materials='NONE',
        export_vertex_color='ACTIVE', export_yup=True, export_animations=False,
        export_apply=True, export_extras=False, export_texcoords=False,
    )
    print("Exported", out.name, out.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
