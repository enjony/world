"""Context surfaces for orientation inside Blender. Runtime has its own animated water and terrain."""

import bpy
import json
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


def build(scene, data):
    folder = bpy.data.collections.new("场地 · 参照底图")
    scene.collection.children.link(folder)

    def place(name, mesh, color):
        ob = bpy.data.objects.new(name, mesh)
        folder.objects.link(ob)
        ob.color = (*color, 1.0)
        ob.hide_select = True
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = ob.color
        mesh.materials.append(mat)
        return ob

    def polygons(name, items, color):
        v = []
        f = []
        for contour, h in items:
            pts = [Vector((x, -z, h)) for x, z in contour]
            start = len(v)
            for t in tessellate_polygon([pts]):
                idx = [start + i for i in t]
                a,b,c=(pts[i] for i in t)
                f.append(idx if (b-a).cross(c-a).z>0 else idx[::-1])
            v.extend(pts)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(v, [], f)
        mesh.update()
        return place(name, mesh, color)

    # The OSM inner rings must remain dry on both the white and coloured sites.
    insets=json.loads((Path(__file__).resolve().parents[2]/"artifacts/rebuild/astra/insets.json").read_bytes())
    def with_holes(items, level):
        for key,ring in items:
            pieces=insets.get(str(key),{}).get("triangles",[ring])
            for part in pieces:
                yield part,41.1 if key==152570681 else level

    extent=data.get("extent",3500)
    polygons(
        "厦门湾",
        [([(-extent, -extent), (-extent, extent), (extent, extent), (extent, -extent)], -1.5)],
        (0.082, 0.275, 0.367),
    )
    polygons("思明校区 · 陆地", [(data["land"], -0.25)], (0.35, 0.48, 0.275))
    polygons(
        "湖泊与水库",
        with_holes(data["water"],0.045),
        (0.09, 0.365, 0.377),
    )
    polygons("运动场", with_holes(data["fields"],0.012), (0.31, 0.55, 0.18))
    polygons("沙滩", [(p, -0.11) for p in data["sand"]], (0.86, 0.72, 0.49))
    verts = data["hill"]
    m = data["cols"]
    faces = [
        (i, i + m, i + m + 1, i + 1) for i in range(len(verts) - m) if i % m != m - 1
    ]
    mesh = bpy.data.meshes.new("山体")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    place("山体", mesh, (0.195, 0.335, 0.156))
    v = []
    f = []
    for w, route in data["tracks"]:
        for a, b in zip(route, route[1:]):
            A = Vector(a)
            B = Vector(b)
            D = (B - A).normalized()
            normal = Vector((-D.y, D.x, 0)) * w * 0.5
            i = len(v)
            v.extend((A - normal, B - normal, B + normal, A + normal))
            f.append((i, i + 1, i + 2, i + 3))
    mesh = bpy.data.meshes.new("路网")
    mesh.from_pydata(v, [], f)
    mesh.update()
    place("路网", mesh, (0.46, 0.45, 0.41))
