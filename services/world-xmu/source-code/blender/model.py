"""Build the editable Siming architectural master in Blender 4.5, in metres.
Input is a list of lot dimensions, bay anchors, surveyed outlines and custom profiles.
Z is up, Y is north. No three.js mesh file is used as the master model.
"""

import bpy, bmesh, json, math, sys
from collections import defaultdict, Counter
from pathlib import Path
from mathutils import Vector, Quaternion
from functools import lru_cache

sys.path.insert(0, str(Path(__file__).parent))
from kit import component
import tunnel
import survey
from site_context import build as make_site

root = Path(__file__).resolve().parents[2]
schedule = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "厦门大学 · 思明校区"
scene.unit_settings.system = "METRIC"
scene.unit_settings.length_unit = "METERS"
scene.world = bpy.data.worlds.new("海天")
scene.world.color = (0.47, 0.58, 0.69)
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene["plan_version"] = schedule["version"]
scene["coordinate_system"] = (
    "1 unit = 1 m, +X east, +Y north, +Z up. OSM origin 118.100 E 24.437 N"
)
scene["osm_ids"] = json.dumps(schedule["buildings"])
scene["source"] = (
    "OpenStreetMap contributors (ODbL), campus maps and photo interpretation. Approximate heights."
)
scene["notes"] = (
    "Edit a lot in Edit Mode. Point attributes size, angles, paint drive the architecture kit. Move the root Empty to move a whole lot."
)
names = {
    "409154036": "本部图书馆",
    "154987231": "艺术中心",
    "560033614": "芙蓉餐厅",
    "154987227": "芙蓉一",
    "154987221": "芙蓉二",
    "156166982": "芙蓉三",
    "154987217": "芙蓉四",
    "156122776": "颂恩楼",
    "154987228": "自钦楼",
    "560033573": "建南大会堂及上弦场",
    "564921671": "世茂双子塔 B",
    "564921672": "世茂双子塔 A",
}


def title(lot):
    if lot.startswith("OSM ") and lot[4:] in names:
        return names[lot[4:]] + " · " + lot[4:]
    return lot


@lru_cache(None)
def linear(key):
    def channel(c):
        v = c / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(channel(i) for i in bytes.fromhex(key))


def collection(name, parent):
    c = bpy.data.collections.new(name)
    parent.children.link(c)
    return c


master = collection("建筑 · Siming", scene.collection)
library = collection("构件库 · Modules", scene.collection)
library.hide_render = True
library.hide_viewport = True
kit_mat = bpy.data.materials.new("构件 · 实例饰面")
kit_mat.use_nodes = True
nodes = kit_mat.node_tree.nodes
paint = nodes.new("ShaderNodeAttribute")
paint.attribute_type = "INSTANCER"
paint.attribute_name = "paint"
paint.location = (-400, 40)
kit_mat.node_tree.links.new(
    paint.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"]
)
nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.65


def using_bmesh(kind, bm):
    mesh = bpy.data.meshes.new(kind)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return mesh


def module(kind):
    if kind in ("wall", "window", "post", "roof"):
        return component(kind)
    bm = bmesh.new()
    if kind == "block":
        bmesh.ops.create_cube(bm, size=1.0)
    elif kind == "disk":
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=48,
            radius1=1.0,
            radius2=1.0,
            depth=1.0,
        )
    elif kind in ("round", "ridge"):
        bmesh.ops.create_icosphere(
            bm, subdivisions=1 if kind == "round" else 3, radius=1.0
        )
    else:
        # Curved canopies, custom vaults and non-planar, surveyed profiles.
        shape = schedule["profiles"][kind]
        pts = shape["points"]
        idx = shape["triangles"]
        vs = [
            bm.verts.new((x, -z, y)) for x, y, z in zip(pts[0::3], pts[1::3], pts[2::3])
        ]
        for i in range(0, len(idx), 3):
            try:
                bm.faces.new([vs[j] for j in idx[i : i + 3]])
            except ValueError:
                pass
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
        bmesh.ops.dissolve_limit(
            bm, angle_limit=0.0008, verts=list(bm.verts), edges=list(bm.edges)
        )
    return using_bmesh(kind, bm)


# Make a shared Geometry Nodes modifier per module, with its own native mesh.
# Keeping the instances live allows a change to one window section to update all storeys.
@lru_cache(None)
def template(kind):
    mesh = module(kind)
    mesh.materials.append(kit_mat)
    model = bpy.data.objects.new("模件 · " + kind, mesh)
    library.objects.link(model)
    model["part_type"] = kind
    g = bpy.data.node_groups.new("排布 · " + kind, "GeometryNodeTree")
    g.interface.new_socket(
        name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"
    )
    g.interface.new_socket(
        name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"
    )
    N = g.nodes.new
    L = g.links.new
    inp = N("NodeGroupInput")
    inp.location = (-600, 450)
    source = N("GeometryNodeObjectInfo")
    source.location = (-580, 260)
    source.inputs["Object"].default_value = model
    inst = N("GeometryNodeInstanceOnPoints")
    inst.location = (-40, 300)
    target = N("NodeGroupOutput")
    target.location = (230, 300)
    L(inp.outputs[0], inst.inputs["Points"])
    L(source.outputs["Geometry"], inst.inputs["Instance"])
    for i, (attr, socket) in enumerate([("angles", "Rotation"), ("size", "Scale")]):
        a = N("GeometryNodeInputNamedAttribute")
        a.location = (-340, 50 - i * 195)
        a.data_type = "FLOAT_VECTOR"
        a.inputs["Name"].default_value = attr
        L(a.outputs["Attribute"], inst.inputs[socket])
    L(inst.outputs["Instances"], target.inputs[0])
    return model, g


def shell(outline, height, offset):
    # Extrude the actual ground polygon. No rectangular proxy for angled wings.
    bm = bmesh.new()
    verts = [bm.verts.new((x - offset.x, -z - offset.y, 0)) for x, z in outline]
    base = bm.faces.new(verts)
    if base.normal.z > 0:
        base.normal_flip()
    ret = bmesh.ops.extrude_face_region(bm, geom=[base])
    top = [v for v in ret["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, height))
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    return using_bmesh("建筑轮廓", bm)


def socket(mesh, key, values):
    attr = mesh.attributes.new(key, "FLOAT_VECTOR", "POINT")
    attr.data.foreach_set("vector", [v for vec in values for v in vec])


def colorattr(mesh, values):
    attr = mesh.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", [v for vec in values for v in (*vec, 1.0)])


lots = defaultdict(lambda: defaultdict(list))
for lot, kind, finish, c, x, y, z, w, h, d, qx, qy, qz, qw in schedule["parts"]:
    color = linear(c)
    if min(w, h, d) <= 0:
        raise ValueError((lot, w, h, d))
    if kind == "block":
        if (
            0.95 < w < 6.7
            and 1.2 < h < 4.25
            and 0.07 < d < 0.6
            and color[2] > color[0] * 1.27
            and color[0] < 0.16
        ):
            kind = "window"
        elif min(w, d) > 0.45 and h > 2.3 and max(w, d) > 1.4:
            kind = "wall"
    rot = Quaternion((qw, qx, -qz, qy)).normalized().to_euler("XYZ")
    lots[lot][(kind, finish)].append(((x, -z, y), tuple(rot), (w, d, h), color))
shells = {p["lot"]: p for p in schedule["footprints"]}
assert set(shells).issubset(lots)
for lot, batches in lots.items():
    points = [r[0] for rows in batches.values() for r in rows]
    origin = Vector(
        (
            sum(p[0] for p in points) / len(points),
            sum(p[1] for p in points) / len(points),
            0,
        )
    )
    lotcol = collection(title(lot), master)
    anchor = bpy.data.objects.new(title(lot), None)
    anchor["lot"] = lot
    anchor.location = origin
    anchor.empty_display_type = "PLAIN_AXES"
    anchor.empty_display_size = 1.5
    lotcol.objects.link(anchor)
    if lot == "芙蓉隧道":
        tunnel.build(anchor, lotcol)
    if lot in shells:
        footprint = shells[lot]
        base = Vector((*origin[:2], footprint["z"]))
        data = shell(footprint["outline"], footprint["height"], base)
        body = bpy.data.objects.new("主体 · " + title(lot), data)
        body.parent = anchor
        body.location = base - origin
        body["finish"] = ""
        body["body"] = True
        body.color = (*linear(footprint["tint"]), 1)
        m = bpy.data.materials.new("抹灰 · " + footprint["tint"])
        m.diffuse_color = body.color
        data.materials.append(m)
        lotcol.objects.link(body)
    for (kind, finish), rows in batches.items():
        model, g = template(kind)
        data = bpy.data.meshes.new("轴点 · " + kind)
        data.from_pydata([Vector(r[0]) - origin for r in rows], [], [])
        socket(data, "angles", [r[1] for r in rows])
        socket(data, "size", [r[2] for r in rows])
        colorattr(data, [r[3] for r in rows])
        data.update()
        obj = bpy.data.objects.new(title(lot) + " · " + kind, data)
        obj.parent = anchor
        obj["module"] = model
        obj["finish"] = finish
        obj.color = (*rows[0][3], 1)
        lotcol.objects.link(obj)
        obj.modifiers.new(name="立面与屋面", type="NODES").node_group = g

survey.attach(scene, master,schedule)
make_site(scene, schedule["context"])


def look_at(obj, point):
    obj.rotation_euler = (
        (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


camera = bpy.data.objects.new("全景相机", bpy.data.cameras.new("鸟瞰"))
scene.collection.objects.link(camera)
scene.camera = camera
camera.location = (-355, -1620, 1580)
camera.data.clip_start = 8
camera.data.clip_end = 6500
camera.data.lens = 27
look_at(camera, (-300, 110, 12))
sun = bpy.data.objects.new("南侧日照", bpy.data.lights.new("日光", "SUN"))
sun.data.energy = 3
sun.location = (360, -370, 700)
look_at(sun, (0, 0, 0))
scene.collection.objects.link(sun)
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type == "VIEW_3D":
            v = a.spaces.active
            v.clip_end = 10000
            v.clip_start = 1.5
            v.region_3d.view_location = (-590, 180, 10)
            v.region_3d.view_distance = 1340
            v.region_3d.view_rotation = camera.rotation_euler.to_quaternion()
            v.overlay.show_overlays = False
            v.shading.color_type = "OBJECT"
            v.shading.show_cavity = True
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version = 0
print("Campus lots", len(lots), "shells", len(shells), "modules", template.cache_info())
bpy.ops.wm.save_as_mainfile(filepath=str(root / "models/siming.blend"), compress=True)
