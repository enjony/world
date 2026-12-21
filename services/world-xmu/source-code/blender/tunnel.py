"""Editable longitudinal tunnel sweep and solid portals. Local +Z is up."""

from math import sin, cos, pi, atan2
import bpy, bmesh
from mathutils import Vector


def build(anchor, collection):
    yaw = atan2(69.4, 1003.8)
    length = 1003.8 / cos(yaw)

    def place(name, mesh, at, angle, paint):
        obj = bpy.data.objects.new(name, mesh)
        obj.parent = anchor
        obj.location = Vector(at) - anchor.location
        obj.rotation_euler.z = angle
        obj.color = (*paint, 1.0)
        obj["body"] = True
        obj["finish"] = name
        collection.objects.link(obj)

    def arch(r):
        return [
            ((4 + r) * sin(a * pi / 48), 1.24 + (3.47 + r) * cos(a * pi / 48))
            for a in range(-24, 25)
        ]

    section = [(-4, 0), *arch(0), (4, 0)]
    n = len(section)
    vertices = [(x, -u, h) for x in (-length * 0.5, length * 0.5) for u, h in section]
    faces = [(j, j + n, j + n + 1, j + 1) for j in range(n - 1)]
    vertices.extend(
        (x, y, 0.012) for x in (-length * 0.5, length * 0.5) for y in (4, -4)
    )
    faces.append((2 * n, 2 * n + 1, 2 * n + 3, 2 * n + 2))
    vault = bpy.data.meshes.new("芙蓉隧道 · 纵向拱壳")
    vault.from_pydata(vertices, [], faces)
    vault.update()
    place("vault", vault, (303.5, 151.6, 0), yaw, (0.48, 0.44, 0.38))
    for side, at, angle, w, h, d in [
        ("west", (-198.4, 116.9, 0), yaw - pi / 2, 6.8, 9.4, 0.98),
        ("east", (805.4, 186.3, 0), yaw + pi / 2, 8, 6.8, 1.04),
    ]:
        inner = [(-4, -0.1), *arch(0), (4, -0.1)]
        for role, path, depth, distance in [
            ("portal", [(-w, -0.1), *inner, (w, -0.1), (w, h), (-w, h)], 0, d),
            (
                "trim",
                [*inner, (4.44, -0.1), *reversed(arch(0.44)), (-4.44, -0.1)],
                d,
                0.115,
            ),
        ]:
            bm = bmesh.new()
            base = bm.faces.new([bm.verts.new((u, -depth, v)) for u, v in path])
            new = bmesh.ops.extrude_face_region(bm, geom=[base])
            bmesh.ops.translate(
                bm,
                verts=[v for v in new["geom"] if isinstance(v, bmesh.types.BMVert)],
                vec=(0, -distance, 0),
            )
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            if bm.calc_volume(signed=True) < 0:
                bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
            mesh = bpy.data.meshes.new(side + " · " + role)
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()
            place(
                side + "-" + role,
                mesh,
                at,
                angle,
                (0.73, 0.67, 0.62) if role == "portal" else (0.52, 0.17, 0.09),
            )
