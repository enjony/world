"""Campus sports surfaces and fittings for the editable Blender site model.

Pitch boundaries and sport tags come from the OSM extract. The two main
tracks use the axes of the existing stands and colours from the photo survey.
Court layouts within those boundaries, including Dongyuan, are inferred.
"""

import json
from math import atan2, cos, hypot, pi, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

ROOT = Path(__file__).resolve().parents[2]
WHITE = (0.94, 0.93, 0.82)
NET = (0.71, 0.77, 0.72)
STEEL = (0.055, 0.16, 0.16)
TURF = (0.104, 0.292, 0.058)
STRIPE = (0.147, 0.365, 0.073)
RED = (0.48, 0.084, 0.046)
BLUE = (0.029, 0.19, 0.392)
COURT = (0.046, 0.273, 0.236)
INK = 0.073


def corners(x, y, w, d):
    return [(x-w, y-d), (x+w, y-d), (x+w, y+d), (x-w, y+d)]


def axes(polygon):
    """Long axis of a minimum-area box in the east/north grid."""
    choices = []
    for (x, y), (u, v) in zip(polygon, polygon[1:] + polygon[:1]):
        a = atan2(v-y, u-x)
        c, s = cos(a), sin(a)
        xx, yy = zip(*[(c*i+s*j, c*j-s*i) for i, j in polygon])
        w, d = max(xx)-min(xx), max(yy)-min(yy)
        i, j = (max(xx)+min(xx))/2, (max(yy)+min(yy))/2
        choices.append((w*d, (i*c-j*s, i*s+j*c, a if w >= d else a+pi/2),
                        max(w, d), min(w, d)))
    return min(choices)[1:]


class Surface:
    """One mesh per mapped field, one material shared across all 44 meshes."""

    def __init__(self):
        self.xyz, self.colors, self.faces = [], [], []
        self.frame(0, 0, 0)

    def frame(self, x, y, angle):
        self.x, self.y = x, y
        self.c, self.s = cos(angle), sin(angle)

    def point(self, x, y, z):
        return (self.x + self.c*x - self.s*y, self.y + self.s*x + self.c*y, z)

    def patch(self, points, faces, color):
        start = len(self.xyz)
        self.xyz.extend(self.point(*v) for v in points)
        self.colors.extend([*color, 1.0] * len(points))
        self.faces.extend(tuple(start+i for i in face) for face in faces)

    def polygon(self, ring, z, color):
        points = [Vector((x, y, z)) for x, y in ring]
        area = sum(p.x*q.y - p.y*q.x for p, q in zip(points, points[1:] + points[:1]))
        if area < 0:
            points.reverse()
        self.patch(points, tessellate_polygon([points]), color)

    def strip(self, left, right, z, color):
        points = [(x, y, z) for pair in zip(left, right) for x, y in pair]
        faces = [(i, i+1, i+3, i+2) for i in range(0, len(points)-2, 2)]
        self.patch(points, faces, color)

    def line(self, x, y, u, v, width=0.14, z=INK, color=WHITE):
        a = atan2(v-y, u-x)
        dx, dy = -sin(a)*width/2, cos(a)*width/2
        self.strip([(x+dx, y+dy), (u+dx, v+dy)],
                   [(x-dx, y-dy), (u-dx, v-dy)], z, color)

    def arc(self, x, y, radius, width, start=0, end=tau, z=INK, color=WHITE, count=36):
        def edge(r):
            angles = [start + (end-start)*i/count for i in range(count+1)]
            return [(x+cos(a)*r, y+sin(a)*r) for a in angles]

        self.strip(edge(radius-width/2), edge(radius+width/2), z, color)

    def box(self, x, y, z, w, d, h, color):
        points = [(u, v, z+k*h) for k in (-0.5, 0.5) for u, v in corners(x, y, w/2, d/2)]
        self.patch(points, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
                            (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], color)

    def finish(self, folder, key, mat):
        name = "field-" + str(key)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.xyz, [], self.faces)
        mesh.materials.append(mat)
        attr = mesh.color_attributes.new(name="Sports", type="BYTE_COLOR", domain="POINT")
        attr.data.foreach_set("color", self.colors)
        mesh.color_attributes.active_color = attr
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        obj.color = (*TURF, 1)
        folder.objects.link(obj)


def track(m, straight, radius, lanes, spacing, rubber):
    """Both lane edges are tangent to the straights at the same station."""
    def oval(r):
        points = []
        for side in (1, -1):
            for j in range(49):
                a = pi*(j/48 - 0.5)
                points.append((side*(straight+r*cos(a)), side*r*sin(a)))
        return points + points[:1]

    m.polygon(oval(radius)[:-1], 0.037, TURF)
    for j in range(lanes):
        r = radius + j*spacing
        color = tuple(v*(0.92 if j % 2 else 1) for v in rubber)
        m.strip(oval(r), oval(r+spacing), 0.044, color)
        # Staggered start positions, measured along the far bend.
        a = 0.4 + j*0.155
        m.line(straight+r*cos(a), r*sin(a), straight+(r+spacing)*cos(a),
               (r+spacing)*sin(a), 0.17, 0.068)
    for j in range(lanes+1):
        r = radius+j*spacing
        m.strip(oval(r-0.067), oval(r+0.067), 0.064, WHITE)
    for side in (-1, 1):
        m.line(side*straight, side*radius, side*straight, side*(radius+lanes*spacing),
               0.18, 0.068)


def goal(m, end, half, height, deep):
    back = end + (deep if end > 0 else -deep)
    base = 0.058
    top = height+base
    for y in (-half, half):
        m.box(end, y, base+height/2, 0.115, 0.115, height, WHITE)
        m.box(back, y, base+height/2, 0.054, 0.054, height, NET)
        for z in (base+0.035, top):
            m.box((end+back)/2, y, z, deep, 0.062, 0.062, WHITE)
    m.box(end, 0, top, 0.126, 2*half+0.12, 0.126, WHITE)
    # Thin double-sided ribbons form open grids, including the roof and sides.
    n = round(half*8)
    for j in range(n+1):
        y = half*(2*j/n-1)
        m.patch([(x, y+d, z) for x, z in ((back, base), (back, top), (end, top))
                 for d in (-0.012, 0.012)], [(0, 1, 3, 2), (2, 3, 5, 4)], NET)
    for j in range(9):
        z = base+height*j/8
        m.patch([(x, y, z+d) for x, y in ((end, -half), (back, -half),
                 (back, half), (end, half)) for d in (-0.012, 0.012)],
                [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6)], NET)
    for j in range(1, 6):
        x = end + (back-end)*j/6
        m.patch([(x+d, y, z) for y, z in ((-half, base), (-half, top),
                 (half, top), (half, base)) for d in (-0.012, 0.012)],
                [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6)], NET)


def football(m, length, width):
    a, b = length/2, width/2
    count = 16 if length > 70 else 10
    for j in range(count):
        x = (j+0.5)*length/count - a
        m.polygon(corners(x, 0, a/count, b), 0.053, TURF if j % 2 else STRIPE)
    stroke = 0.18 if length > 50 else 0.12
    scale = min(1, length/90, width/55)
    m.line(0, -b, 0, b, stroke)
    m.arc(0, 0, 9.15*scale, stroke, z=0.076)
    m.polygon(corners(0, 0, stroke, stroke), 0.078, WHITE)
    for sign in (-1, 1):
        end = sign*a
        m.line(-a, sign*b, a, sign*b, stroke)
        m.line(end, -b, end, b, stroke)
        for depth, half in ((16.5, 20.16), (5.5, 9.16)):
            x = end - sign*depth*scale
            v = half*scale
            m.line(x, -v, x, v, stroke)
            for side in (-v, v):
                m.line(x, side, end, side, stroke)
        x = end-sign*11*scale
        m.polygon(corners(x, 0, stroke, stroke), 0.075, WHITE)
        angle = pi if sign > 0 else 0
        m.arc(x, 0, 9.15*scale, stroke, angle-0.925, angle+0.925, count=18)
        goal(m, end, min(3.66, width*0.125), min(2.44, width*0.135), min(1.85, length*0.04))


def basketball(m, x, y, length=28, width=15):
    a, b = length/2, width/2
    m.polygon(corners(x, y, a, b), 0.043, COURT)
    m.line(x, y-b, x, y+b)
    m.arc(x, y, 1.8, 0.13, z=0.077)
    for sign in (-1, 1):
        end = x+sign*a
        m.line(x-a, y+sign*b, x+a, y+sign*b)
        m.line(end, y-b, end, y+b)
        lane = 5.8*min(1, length/28)
        free = end-sign*lane
        m.polygon(corners((end+free)/2, y, lane/2, 2.45), 0.054, RED)
        m.line(free, y-2.45, free, y+2.45)
        for side in (-2.45, 2.45):
            m.line(free, y+side, end, y+side)
        m.arc(free, y, 1.8, 0.125, z=0.077)
        angle = pi if sign > 0 else 0
        m.arc(end-sign*1.55, y, min(6.75, b-0.3), 0.14, angle-pi/2, angle+pi/2)
        m.box(end+sign*0.49, y, 1.78, 0.18, 0.2, 3.44, STEEL)
        m.box(end-sign*0.38, y, 3.4, 1.78, 0.15, 0.15, STEEL)
        m.box(end-sign*1.25, y, 3.51, 0.1, 1.8, 1.05, WHITE)
        rim = end-sign*1.55
        m.arc(rim, y, 0.23, 0.052, z=3.1, color=RED, count=14)
        for k in range(8):
            u, v = 0.205*cos(k*pi/4), 0.205*sin(k*pi/4)
            m.box(rim+u, y+v, 2.93, 0.021, 0.021, 0.34, WHITE)
        m.arc(rim, y, 0.205, 0.026, z=2.76, color=WHITE, count=14)


def build(folder, data):
    survey = json.loads((ROOT / "data/osm/siming.json").read_bytes())
    fields = data.get("fields", survey["fields"])
    holes = json.loads((ROOT / "artifacts/rebuild/astra/insets.json").read_bytes())
    material = bpy.data.materials.new("Sports grounds")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Sports"
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.82
    material.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    for key, poly in fields:
        m = Surface()
        sport = survey["tags"].get(str(key), {}).get("sport", "")
        site = [(x, -z) for x, z in poly]
        frame, long, short = axes(site)
        # Retain inner polygons, e.g. the football pitch in the middle of
        # way 1486219858. The surrounding deck must not cross the pitch.
        base = RED if sport == "basketball" else TURF
        if sport == "athletics":
            base = (0.34, 0.48, 0.26)
        if key in (1486219858, 152570610):
            base = (0.183, 0.305, 0.233)
        for ring in holes.get(str(key), {}).get("triangles", [poly]):
            m.polygon([(x, -z) for x, z in ring], 0.057 if sport == "athletics" else 0.024, base)
        m.frame(*frame)
        if key == 1485932619:
            # Shangxian. Parallel to Jiannan's curved stone terraces.
            m.frame(-733.95, -96.7, -0.194)
            track(m, 55, 34, 6, 1.16, RED)
            football(m, 102, 63)
        elif key == 1485989280:
            # Yanwu. Outer edge at 37.78 m, short of the canopy at 38.4 m.
            m.frame(-974.7, 92.8, 1.12)
            track(m, 45, 31.3, 6, 1.08, BLUE)
            football(m, 88, 60)
        elif key == 152570610:
            # Dongyuan has an L-shaped survey boundary. The long arm fits
            # a compact training pitch, the lower wing four separate courts.
            m.frame(-407.7, 178, -1.3866)
            x, y, _ = m.point(-56, 20, 0)
            m.frame(x, y, -1.3866)
            track(m, 35, 14.35, 4, 1.04, RED)
            football(m, 68, 26)
            for u in (7, 39):
                for v in (30, 48):
                    basketball(m, u, v)
        elif sport == "soccer;running":
            track(m, 41, 20.5, 4, 1.1, RED)
            football(m, 80, 39)
        elif sport == "soccer":
            football(m, long*0.85, short*0.87)
        elif sport == "basketball":
            if key == 1486219856:
                # L-shaped complex around the adjacent rectangular court.
                m.frame(1297.2, 653.5, -0.8182)
                for u, offsets in ((-20, (-28, -10)), (-60, (-28, -10, 8, 26))):
                    for v in offsets:
                        basketball(m, u, v)
            elif key == 1486219859:
                for x in (-18, 18):
                    basketball(m, x, 0)
            elif key == 1486239299:
                for y in (-7.5, 7.5):
                    basketball(m, 0, y, 28, 14)
            else:
                basketball(m, 0, 0, min(28, long-1.8), min(15, short-0.8))
        elif sport == "athletics":
            # Throwing sectors. Their circles sit at the narrow end.
            m.frame(0, 0, 0)
            (x, y), *rest = site
            u, v = rest[-1]
            if len(site) > 10:
                circle = site[5:]
                x, y = (sum(v)/len(v) for v in zip(*circle))
                m.arc(x, y, 1.15, 0.12)
                for a, b in site[1:4:2]:
                    m.line(x, y, a, b, 0.105)
            else:
                for a, b in (site[0], site[-2]):
                    m.line(u, v, a, b, 0.13)
        elif key != 1486219858:
            # Untagged courts keep neutral perimeter marks, without inventing
            # a specific sport or adding unsupported equipment.
            m.frame(0, 0, 0)
            for i, (x, y) in enumerate(site):
                u, v = site[i-1]
                m.line(u, v, x, y, 0.12)
        m.finish(folder, key, material)
    return len(fields)
