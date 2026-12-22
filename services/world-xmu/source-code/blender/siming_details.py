"""Recover small local meshes from the XMU Siming R2 architectural study.

Use Blender 5.3.1 or its bpy wheel. No embedded scripts, lights, materials,
textures, custom properties or other campus data are imported into the game.
Each range is a whole island or contiguous set of islands in the joined mesh.
The input digest pins that topology. Other revisions need a fresh selection.
"""

import hashlib
import sys
from pathlib import Path

import bpy  # isort: split

# The bpy wheel registers bmesh on the first import.
import bmesh
import numpy as np

SOURCE = "776ffdff0cff3f40ea72e0f70c6555941516abc4f0a5fa9aa6371a77ff71f677"


def building(code):
    return next(
        ob.data
        for ob in bpy.context.scene.objects
        if ob.type == "MESH" and ob.get("组团编号") == code
    )


def detail(source, name, spans, origin, scale=(1, 1, 1), tint=None):
    # Axes on each R2 façade are right, inward, up. Rebase at a repeatable
    # attachment point, never at the geodetic origin of either campus.
    ids = [i for lo, hi in spans for i in range(lo, hi)]
    index = {v: k for k, v in enumerate(ids)}
    co = np.array([source.vertices[i].co[:] for i in ids])
    co = (co - origin) * scale
    faces, colors = [], []
    palette = {i: m.diffuse_color[:] for i, m in enumerate(source.materials)}
    for face in source.polygons:
        vertices = face.vertices[:]
        if vertices[0] not in index:
            if any(i in index for i in vertices):
                raise ValueError("Partial component in " + name)
            continue
        faces.append(tuple(index[i] for i in vertices))
        c = palette[face.material_index]
        if tint:
            c = tint(face.material_index, c)
        colors.append(c)
    geom = bpy.data.meshes.new(name)
    geom.from_pydata(co.tolist(), [], faces)
    if geom.validate() or not faces:
        raise ValueError("Invalid selection " + name)
    paint = geom.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="CORNER")
    for poly, color in zip(geom.polygons, colors, strict=True):
        for loop in poly.loop_indices:
            paint.data[loop].color = color
    bm = bmesh.new()
    bm.from_mesh(geom)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    # The unlit surfaces of a window pane face outwards (local -Y).
    for face in bm.faces:
        if all(e.is_boundary for e in face.edges) and face.normal.y > 0:
            face.normal_flip()
    bm.to_mesh(geom)
    bm.free()
    geom.update()
    obj = bpy.data.objects.new(name, geom)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def remove_hidden_faces(obj, buried, expected):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    discard = [f for f in bm.faces if buried(f)]
    if len(discard) != expected:
        raise ValueError("Check hidden faces for " + obj.name)
    bmesh.ops.delete(bm, geom=discard, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def save(folder, name, *parts):
    path = folder / (name + ".glb")
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        use_selection=True,
        export_format="GLB",
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_normals=False,
        export_animations=False,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
        export_texcoords=False,
        export_yup=True,
    )
    counts = {obj.name: len(obj.data.loop_triangles) for obj in parts}
    print("DETAIL", path.name, path.stat().st_size, counts)
    if path.stat().st_size >= 100_000:
        raise ValueError("Split the export before use")


def extract(folder):
    hall = building("B006")
    save(
        folder,
        "jiannan-eaves",
        detail(hall, "Pendant", [(77982, 78296)], (0.481, -36.75, 16.68)),
        detail(hall, "Tile", [(85308, 85338)], (0, -36.88, 16.802)),
        detail(hall, "Beam", [(74672, 74704)], (0, -35.594, 16.68)),
    )
    qun = building("B013")

    # Preserve dark openings behind the carved screens, as in the photos.
    def shade(slot, rgba):
        if slot == 24:
            return (0.018, 0.015, 0.012, 1)
        if slot in (9, 4):
            return (0.12, 0.093, 0.066, 1)
        return rgba

    # In the source the underside of the curved ridge is a single sheet.
    # Give it a stone backing down to the existing line of short finials.
    ridge = detail(qun, "Ridge", [(107948, 108392)], (0, -7.33, 18.9885), (1.095, 1.31, 0.90))
    base = bmesh.new()
    base.from_mesh(ridge.data)
    base.verts.ensure_lookup_table()
    strip = [base.verts[i] for i in range(60)]
    faces = [f for f in base.faces if all(v.index < 60 for v in f.verts)]
    for i, v in enumerate(strip):
        v.co.y = -0.14
        if i < 30:
            v.co.z = -0.19 + 0.24 * (abs(v.co.x) / 6.11) ** 6
    solid = bmesh.ops.extrude_face_region(base, geom=faces)
    for v in solid["geom"]:
        if isinstance(v, bmesh.types.BMVert):
            v.co.y = 0.14
    bmesh.ops.recalc_face_normals(base, faces=list(base.faces))
    # Blender emits the extruded side faces in arbitrary order. Order them
    # by their corners so identical re-exports keep the same content hash.
    base.verts.index_update()
    for i, face in enumerate(sorted(base.faces, key=lambda f: sorted(v.index for v in f.verts))):
        face.index = i
    base.faces.sort()
    base.to_mesh(ridge.data)
    base.free()
    ridge.data.update()

    save(
        folder,
        "qunxian-carvings",
        ridge,
        detail(qun, "Roundel", [(71104, 71560)], (8.89, -16.226, 11.043), (0.76, 1, 0.815), shade),
        detail(qun, "Corbel", [(74920, 75118)], (0, -16.74, 13.17)),
    )
    dorm = building("B016")

    # Restrained brick courses match the photographed pier. Keep the pale
    # granite capitals. The three halls share a common set of window bays.
    def brick(slot, rgba):
        if slot == 4:
            return (0.195, 0.067, 0.042, 1)
        if slot == 6:
            return (0.033, 0.067, 0.078, 1)
        return rgba

    celadon = detail(dorm, "Celadon", [(22390, 22439)], (-47.93054, -5.751, 4.00074))
    # Fit the belly over the existing 12.6 × 13.2 cm core and tuck the ends
    # into the rail and sill. The narrowest section still encloses the shaft.
    for i, vertex in enumerate(celadon.data.vertices):
        ring = i // 7
        radius = (0.136, 0.107, 0.184, 0.192, 0.106, 0.118, 0.138)[ring]
        vertex.co.xy = vertex.co.xy.normalized() * radius
        vertex.co.z = (0, 0.106, 0.308, 0.632, 0.716, 0.785, 0.851)[ring]
    # The upper and lower seven-sided caps lie at least 13 mm inside
    # the balcony rail and slab at all 896 placements. Keep every ring.
    remove_hidden_faces(celadon, lambda face: len(face.verts) == 7, 2)

    casement = detail(
        dorm, "Casement", [(64348, 64464)], (8.582, -3.59, 5.37), (1.14, 1, 1.05), brick
    )
    # The glass quad is followed by 14 rectangular rails. A face is
    # invisible if a single rail encloses every corner by at least 1 mm.
    rails = np.array([v.co[:] for v in casement.data.vertices[4:]]).reshape(14, 8, 3)
    lo, hi = rails.min(axis=1) + 0.001, rails.max(axis=1) - 0.001

    def inside_rail(face):
        points = np.array([v.co[:] for v in face.verts])
        return np.any(np.all((lo < points.min(axis=0)) & (hi > points.max(axis=0)), axis=1))

    remove_hidden_faces(casement, inside_rail, 12)

    save(
        folder,
        "furong-arcade",
        detail(dorm, "Pier", [(61660, 61708)], (17.242, -5.66, 0.65), (1.12, 1.1, 1.14), brick),
        casement,
        celadon,
    )
    tower = building("B001")

    def stone(slot, rgba):
        if slot == 20:
            return (0.015, 0.024, 0.026, 1)
        if slot == 25:
            return (0.124, 0.118, 0.095, 1)
        return rgba

    # The frontal and oblique photographs show straight glass behind the
    # piers. Use the flat lights from beside the study's curved centre bay.
    # The same aluminium rails span a single sash or one curtain panel.
    def window(name, spans, width, height, tint):
        bottom = min(v.co.z for v in tower.vertices[11617:11625])
        top = max(v.co.z for v in tower.vertices[11617:11625])
        part = detail(
            tower,
            name,
            [*spans, (11781, 11797)],
            (0, -14.727, bottom),
            (width, 1, height / (top - bottom)),
            tint,
        )
        # Shorten the source's full-width head and sill to the opening.
        for v in part.data.vertices[-16:]:
            v.co.x = 1.338 if v.co.x > 0 else -1.338
        part.data.update()
        return part

    def glass(slot, rgba):
        if slot == 14:
            return (0.031, 0.05, 0.046, 1)
        return (0.037, 0.182, 0.198, 1)

    def curtain(slot, rgba):
        return glass(slot, rgba) if slot == 14 else (0.064, 0.30, 0.301, 1)

    save(
        folder,
        "songen-bays",
        window("Sash", [(11609, 11613), (11617, 11693), (11697, 11705)], 0.457, 2.71, glass),
        window("Curtain", [(11633, 11645), (11653, 11665), (11677, 11685)], 0.906, 1.91, curtain),
        detail(
            tower, "Rosette", [(33742, 34198)], (11.94, -14.817, 76.938), (1.09, 1.35, 1.11), stone
        ),
    )


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    source, folder = map(Path, args)
    if not bpy.app.background or bpy.app.version[:2] != (5, 3):
        raise ValueError("Use background Blender 5.3 with -- INPUT.blend NEW_DIRECTORY")
    with source.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != SOURCE:
            raise ValueError("Use the reviewed Siming R2 input")
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    bpy.ops.wm.open_mainfile(filepath=str(source.resolve()), load_ui=False, use_scripts=False)
    folder.mkdir(parents=True, exist_ok=False)
    extract(folder.resolve())


if __name__ == "__main__":
    main()
