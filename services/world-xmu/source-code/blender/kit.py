"""Shared Z-up mesh prototypes for the XMU campus.

X runs across the facade and Y passes through the wall.  The assembler owns
object transforms, material slots and instance colour.  Tint is a linear
multiplier on the latter, and intentionally has values above one.
"""

from itertools import product
from math import cos, pi, sin

import bmesh
import bpy


class _Part:
    def __init__(self):
        self.xyz = []
        self.faces = []
        self.tint = []
        self.smooth = set()

    def point(self, x, y, z, tint=1.0):
        self.xyz.append((x, y, z))
        self.tint.append((tint, tint, tint, 1.0))
        return len(self.xyz) - 1

    def strip(self, a, b, smooth=False):
        """Sweep two closed profiles, sharing vertices at every return."""
        for j in range(len(a)):
            if smooth:
                self.smooth.add(len(self.faces))
            self.faces.append((a[j - 1], a[j], b[j], b[j - 1]))

    def capped(self, a, b):
        self.faces.append(tuple(reversed(a)))
        self.strip(a, b)
        self.faces.append(tuple(b))

    def finish(self, name):
        mesh = bpy.data.meshes.new("Haiyun_" + name)
        mesh.from_pydata(self.xyz, [], self.faces)
        for i in self.smooth:
            mesh.polygons[i].use_smooth = True
        tint = mesh.color_attributes.new(
            name="Tint", type="FLOAT_COLOR", domain="POINT"
        )
        tint.data.foreach_set("color", [v for rgba in self.tint for v in rgba])

        # Flips caused by mirrored sash profiles are resolved per closed shell.
        # Keep the straight frame edges sharp and only smooth the column shaft.
        bm = bmesh.new()
        try:
            bm.from_mesh(mesh)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            bm.to_mesh(mesh)
        finally:
            bm.free()
        mesh.update()
        return mesh


def _window(m):
    # A 1.80 m x 0.20 m x 2.00 m sash before instance scaling. The glazing
    # sits 75 mm behind both faces, with a 90 mm frame and a high transom.
    def loop(y, w, h, value):
        return [
            m.point(x * w, y, z * h, value)
            for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]

    outside = []
    for sign in (-1, 1):
        frame = loop(sign * 0.50, 0.50, 0.50, 2.15)
        rebate = loop(sign * 0.50, 0.45, 0.455, 1.89)
        pane = loop(sign * 0.125, 0.45, 0.455, 0.94)
        outside.append(frame)
        m.strip(frame, rebate)
        m.strip(rebate, pane)
        m.faces.append(tuple(pane))

        # One continuous upright with two shorter, sloping glazing beads.
        # Each bead meets the side of the upright without crossing through it.
        upright = [
            [
                m.point(x, sign * y, z, shade)
                for x, y, shade in (
                    (-0.012, 0.125, 1.12),
                    (0.012, 0.125, 1.12),
                    (0.012, 0.435, 2.24),
                    (-0.012, 0.435, 2.24),
                )
            ]
            for z in (-0.455, 0.455)
        ]
        m.capped(*upright)
        for side in (-1, 1):
            transom = [
                [
                    m.point(side * x, sign * y, z, shade)
                    for y, z, shade in (
                        (0.125, 0.154, 1.08),
                        (0.125, 0.177, 1.62),
                        (0.398, 0.160, 2.20),
                    )
                ]
                for x in (0.012, 0.45)
            ]
            m.capped(*transom)
    m.strip(*outside)


def _wall(m):
    # A single planar chamfer on all twelve edges. Each of the eight corners
    # has three face-bound vertices and closes with a small triangular facet.
    vertices = {}
    for corner in product((-1, 1), repeat=3):
        for axis in range(3):
            xyz = [v * (0.50 if i == axis else 0.492) for i, v in enumerate(corner)]
            vertices[corner, axis] = m.point(*xyz)
        m.faces.append(tuple(vertices[corner, i] for i in range(3)))

    for axis in range(3):
        a, b = (axis + 1) % 3, (axis + 2) % 3
        for sign in (-1, 1):
            face = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                corner = [0, 0, 0]
                corner[axis], corner[a], corner[b] = sign, u, v
                face.append(vertices[tuple(corner), axis])
            m.faces.append(tuple(face))

        for u, v in product((-1, 1), repeat=2):
            edge = []
            for sign, normal in ((-1, a), (1, a), (1, b), (-1, b)):
                corner = [0, 0, 0]
                corner[axis], corner[a], corner[b] = sign, u, v
                edge.append(vertices[tuple(corner), normal])
            m.faces.append(tuple(edge))


def _post(m):
    # Octagonal plinth, tapered shaft, necking and projecting capital.
    profile = [
        (-0.500, 1.000, 0.79),
        (-0.461, 1.000, 1.07),
        (-0.437, 0.935, 1.13),
        (-0.413, 0.906, 0.88),
        (0.403, 0.754, 0.99),
        (0.422, 0.798, 0.74),
        (0.465, 0.850, 1.11),
        (0.500, 0.850, 1.00),
    ]
    rings = []
    for z, r, shade in profile:
        ring = [
            m.point(r * cos(i * pi / 4), r * sin(i * pi / 4), z, shade)
            for i in range(8)
        ]
        if rings:
            m.strip(rings[-1], ring, smooth=len(rings) == 4)
        rings.append(ring)
    m.faces.extend((tuple(reversed(rings[0])), tuple(rings[-1])))


def _roof(m):
    # Square hip roof. The four slopes share corner ribs and rise gently at
    # the eaves. The soffit, drip edge and fascia follow the same upturn.
    # Each course is (half-span, height, corner lift, rib relief, base tint).
    courses = [
        (0.885, -0.500, 0.000, 0.000, 0.62),
        (1.000, -0.462, 0.104, 0.000, 0.69),
        (1.000, -0.409, 0.104, 0.032, 1.04),
        (0.747, -0.147, 0.044, 0.029, 0.97),
        (0.362, 0.431, 0.010, 0.017, 1.03),
        (0.320, 0.500, 0.000, 0.000, 1.08),
    ]
    divisions = 16
    rings = []
    for span, z, lift, relief, shade in courses:
        ring = []
        for side in range(4):
            for i in range(divisions):
                u = 2 * i / divisions - 1
                x, y = ((u, -1), (1, u), (-u, 1), (-1, -u))[side]
                corner = abs(u) ** 5
                crest = 1 if i % 2 == 0 else 0
                height = z + lift * corner + relief * crest
                tint = shade
                if relief:
                    tint *= 1.08 if crest else 0.83
                ring.append(m.point(x * span, y * span, height, tint))
        if rings:
            m.strip(rings[-1], ring)
        rings.append(ring)

    # Triangle fans avoid tessellating a cap full of collinear perimeter
    # vertices. They also keep the footprint flat for seating on the cornice.
    for ring, z, shade in ((rings[0], -0.5, 0.64), (rings[-1], 0.5, 1.03)):
        centre = m.point(0, 0, z, shade)
        for i in range(len(ring)):
            m.faces.append((centre, ring[i - 1], ring[i]))


_BUILDERS = {"window": _window, "wall": _wall, "post": _post, "roof": _roof}


def component(kind: str) -> bpy.types.Mesh:
    """Build one local-space prototype. The caller can instance the returned mesh."""
    if kind not in _BUILDERS:
        raise ValueError(f"Unknown campus mesh {kind!r}")
    part = _Part()
    _BUILDERS[kind](part)
    return part.finish(kind)
