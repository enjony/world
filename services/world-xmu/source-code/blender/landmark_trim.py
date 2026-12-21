"""Add photograph-backed details to the sandbox, leaving siming.blend intact.

Each mesh is local to its building. The offsets below are metres along the
facade, outward from the wall, and up, as in the architectural schedule.
"""

from math import cos, pi, sin, tau

import bpy


def paint(hexcode):
    return tuple(((v/255 + 0.055) / 1.055)**2.4 for v in bytes.fromhex(hexcode)) + (1,)


class Trim:
    def __init__(self):
        self.xyz, self.faces, self.rgb = [], [], []
        self.pieces = 0

    def loft(self, sections, color):
        """Connect closed rings and cap the ends of every separate piece."""
        n = len(sections[0])
        rgba = paint(color)
        for k, section in enumerate(sections):
            start = len(self.xyz)
            ring = tuple(range(start, start+n))
            self.xyz.extend((x, -f, z) for x, f, z in section)
            self.rgb.extend(rgba*n)
            if k == 0:
                self.faces.append(ring[::-1])
            else:
                for j in range(n):
                    a, b = ring[j-1], ring[j]
                    self.faces.append((a-n, b-n, b, a))
        self.faces.append(ring)
        self.pieces += 1

    def block(self, x, f, z, w, d, h, color):
        self.loft([[(x+i*w/2, f+j*d/2, z+level*h/2)
                    for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
                   for level in (-1, 1)], color)

    def finish(self, folder, material, key, frame):
        name = "trim-" + key
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.xyz, [], self.faces)
        mesh.materials.append(material)
        attr = mesh.color_attributes.new(name="Trim", type="BYTE_COLOR", domain="POINT")
        attr.data.foreach_set("color", self.rgb)
        mesh.color_attributes.active_color = attr
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        x, south, yaw = frame
        obj.location = (x, -south, 0)
        obj.rotation_euler.z = yaw
        folder.objects.link(obj)
        return {"parts": self.pieces, "triangles": len(mesh.loop_triangles)}


def crown(m):
    # 颂恩楼/04 and /01. The open metal crest rises from the existing
    # 9 m square coping, clear of the central mast and roof platform.
    for sign in (-1, 1):
        for x in (-4.45, -1.5, 1.5, 4.45):
            m.block(x, sign*4.45, 84.75, 0.44, 0.44, 0.19, "aaa69b")
            m.block(x, sign*4.45, 85.72, 0.205, 0.21, 1.82, "d5d2c8")
            if abs(x) < 4:
                m.block(sign*4.45, x, 84.75, 0.44, 0.44, 0.19, "aaa69b")
                m.block(sign*4.45, x, 85.72, 0.21, 0.205, 1.82, "d5d2c8")
        for h, w in ((85.33, 0.105), (86.42, 0.19)):
            m.block(0, sign*4.45, h, 9.18, 0.215, w, "bcb9ad")
            m.block(sign*4.45, 0, h, 0.215, 8.72, w, "bcb9ad")
        # Slight lift towards both ends of the cap, visible against the sky.
        for width, depth, rise, tint in ((0.46, 0.15, 0, "77746b"), (0.64, 0.105, 0.12, "e8e3d7")):
            rings = []
            for j in range(-16, 17):
                t = j/16
                h = 86.61 + 0.69*t**4 + rise
                rings.append([(5.68*t, sign*4.45+i*width/2, h+k*depth/2)
                              for i, k in ((1, -1), (-1, -1), (-1, 1), (1, 1))])
            m.loft(rings, tint)
        for j in range(-9, 10):
            t = j/10
            h = 0.69*t**4 + 0.08
            m.block(t*5, sign*4.45, 86.5+h/2, 0.08, 0.13, h, "c4c0b7")


def medallions(m):
    # 建南大会堂/02. The two outer oculi already have diamond-shaped beds.
    # Extend the cardinal tips and add a recessed bronze bead to each ring.
    centre = 24 * 0.33 + (9.64 - 3.48)  # landing + oculus height in jiannan.ts
    for x in (-4.4, 4.4):
        for i in range(4):
            a = i*pi/2
            sections = []
            for r, width, depth in ((0.55, 0.52, 0.325), (0.86, 0.29, 0.32),
                                    (1.045, 0.275, 0.293), (1.09, 0.33, 0.294)):
                sections.append([(x+r*cos(a)-u*width*sin(a)/2, y,
                                  centre+r*sin(a)+u*width*cos(a)/2)
                                 for u, y in ((-1, 0.03), (1, 0.03), (1, depth), (-1, depth))])
            m.loft(sections, "746b5e")
        rings = []
        for j in range(49):
            a = j*tau/48
            rings.append([(x+r*cos(a), y, centre+r*sin(a))
                          for r, y in ((0.482, 0.392), (0.482, 0.442),
                                       (0.524, 0.442), (0.524, 0.392))])
        m.loft(rings, "927b5d")


def stair_caps(m):
    # 科学艺术中心/02 and /04. Continuous scalloped stone parapets fitted
    # to the 19 existing 0.40 m treads, without moving the landing or rails.
    for x in (-14.4, 14.4):
        cap = []
        for j in range(19):
            top = 4.12 - 0.17*j
            filler = []
            for i in range(5):
                t = j+i/4
                f = 50.08 + 0.4*t
                # Four convex arcs continuous along the stair run.
                z = 4.33 - 0.17*t + 0.34*abs(sin(pi*t/4.75))
                filler.append([(x+u, f, h) for u, h in
                               ((-0.433, top-0.018), (0.433, top-0.018),
                                (0.433, z), (-0.433, z))])
                if not j or i:
                    cap.append([(x+u, f, z+h) for u, h in
                                ((-0.495, -0.012), (0.495, -0.012), (0.495, 0.089),
                                 (0.455, 0.131), (-0.455, 0.131), (-0.495, 0.089))])
            m.loft(filler, "d6cdbd")
        m.loft(cap, "eee9df")


def podium(m):
    # 海韵北区教工住宅/01–03. Keep the windows and balcony slabs of the
    # representative fourth block open. Attach darker spandrels and reveals
    # to the two lower floors, and a louvred service opening at the end wall.
    brick = "855f50"
    for side in (-1, 1):
        for h, depth in ((0.39, 0.72), (3.25, 0.85), (6.22, 0.59)):
            m.block(0, side*10.52, h, 48.12, 0.135, depth, brick)
            m.block(side*24.04, 0, h, 0.13, 21.17, depth, brick)
        m.block(0, side*10.6, 6.59, 48.4, 0.26, 0.17, "dec7ad")
        m.block(side*24.13, 0, 6.59, 0.25, 21.46, 0.17, "dec7ad")
        for y, w in ((-8.58, 3.76), (-2.5, 1.6), (2.5, 1.6), (8.58, 3.76)):
            m.block(side*24.025, y, 3.22, 0.096, w, 6.38, brick)
        for j in range(22):
            m.block(side*24.094, -10.32+0.155*j, 3.23, 0.053, 0.054, 6.33, "a07a67")
        for j in range(-4, 4):
            m.block((j+0.5)*6.576, side*10.527, 3.23, 0.85, 0.092, 6.42, brick)
        for j in range(12):
            m.block(side*24.17, 0, 0.94+j*0.135, 0.066, 3.25, 0.065, "675a52")


def build(folder):
    material = bpy.data.materials.new("Landmark trim")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    rgb = nodes.new("ShaderNodeVertexColor")
    rgb.layer_name = "Trim"
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.69
    material.node_tree.links.new(rgb.outputs["Color"], shader.inputs["Base Color"])
    result = {}
    for name, frame, detail in (
        ("songen", (-757, -337, 1.16), crown),
        ("jiannan", (-728.2, 25.93, -0.194), medallions),
        ("science", (-702, -151.1, pi/2-0.4), stair_caps),
        ("haiyun-staff", (1112, -451, -0.1), podium),
    ):
        m = Trim()
        detail(m)
        result[name] = m.finish(folder, material, name, frame)
    return result
