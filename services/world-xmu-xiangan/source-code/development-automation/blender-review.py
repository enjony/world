"""Build an editable, metre-scale core campus review in a new Blender file."""
import json
import base64
import tempfile
import sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

source, target = map(Path, sys.argv[sys.argv.index("--") + 1:])
if target.exists() or target.suffix != ".blend":
    raise ValueError("Choose a new .blend file")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.length_unit = "METERS"
axes = Matrix.Rotation(1.5707963267948966, 4, "X")
groups = {}
materials = {}


def group(name):
    if name not in groups:
        groups[name] = bpy.data.collections.new(name)
        scene.collection.children.link(groups[name])
    return groups[name]


def transform(values):
    return axes @ Matrix([values[i:i+4] for i in range(0, 16, 4)]).transposed()


bay = bpy.data.collections.new("XA02 Window assembly")
frames = []
payload = json.loads(source.read_text(encoding="utf8"))
images = {}
asset_dir = Path(__file__).resolve().parents[2] / "models" / "materials"


def packed(name, normal=False):
    key = name + ("_nor_gl" if normal else "_diff")
    if key not in images:
        path = asset_dir / (key + "_1k.jpg")
        image = bpy.data.images.load(str(path))
        if normal:
            image.colorspace_settings.name = "Non-Color"
        image.pack()
        image.filepath = "//" + path.name
        images[key] = image
    return images[key]


def surface_detail(mat, water):
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    connect = mat.node_tree.links.new
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .16 if water else .78
    bsdf.inputs["IOR"].default_value = 1.333 if water else 1.45
    coords = nodes.new("ShaderNodeTexCoord")
    coords.location = (-1100, 0)
    for i, scale in enumerate((.025, 3.8) if water else (2.2, 11)):
        noise = nodes.new("ShaderNodeTexNoise")
        noise.location = (-860, 280 - i * 420)
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 3
        connect(coords.outputs["Object" if water else "Generated"], noise.inputs["Vector"])
        if i == 0:
            ramp = nodes.new("ShaderNodeValToRGB")
            ramp.location = (-480, 280)
            low, high = ramp.color_ramp.elements
            low.position, high.position = .23, .76
            low.color = (.008,.075,.103,1) if water else (.012,.046,.009,1)
            high.color = (.045,.32,.42,1) if water else (.15,.34,.05,1)
            connect(noise.outputs["Fac"], ramp.inputs["Fac"])
            connect(ramp.outputs["Color"], bsdf.inputs["Base Color"])
        else:
            bump = nodes.new("ShaderNodeBump")
            bump.location = (-410,-140)
            bump.inputs["Strength"].default_value = .26 if water else .65
            bump.inputs["Distance"].default_value = .018 if water else .14
            connect(noise.outputs["Fac"], bump.inputs["Height"])
            connect(bump.outputs["Normal"], bsdf.inputs["Normal"])
with tempfile.TemporaryDirectory() as temp:
    for key in ("gate", "brick", "plaster"):
        path = Path(temp) / (key + ".png")
        path.write_bytes(base64.b64decode(payload["textures"][key].split(",")[1]))
        image = bpy.data.images.load(str(path))
        image.pack()
        image.filepath = "//" + path.name
        images[key] = image
for item in payload["objects"]:
    name = item["name"]
    mesh = bpy.data.meshes.new(name)
    v = item["vertices"]
    f = item["indices"] or range(len(v)//3)
    mesh.from_pydata(list(zip(*[iter(v)]*3)), [], list(zip(*[iter(f)]*3)))
    mesh.update()
    color = tuple(item["color"])
    texture = item.get("texture")
    water = item.get("water", False)
    crown = name.startswith("Trees_") and name.endswith("Crown")
    key = (color, texture, water, crown)
    if texture:
        layer = mesh.uv_layers.new(name="Elevation")
        uv = item["uv"]
        for loop in mesh.loops:
            i = 2 * loop.vertex_index
            layer.data[loop.index].uv = uv[i:i+2]
    if key not in materials:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*color, 1)
        if texture:
            mat.use_nodes = True
            nodes = mat.node_tree.nodes
            img = nodes.new("ShaderNodeTexImage")
            img.image = images[texture] if texture in images else packed(texture)
            img.location = (-800, 260)
            bsdf = nodes.get("Principled BSDF")
            connect = mat.node_tree.links.new
            tint = nodes.new("ShaderNodeMixRGB")
            tint.blend_type = "MULTIPLY"
            tint.location = (-400,260)
            tint.inputs[0].default_value = 1
            tint.inputs[2].default_value = (*color,1) if texture not in ("brick","plaster","gate") else (1,1,1,1)
            connect(img.outputs["Color"], tint.inputs[1])
            connect(tint.outputs[0], bsdf.inputs["Base Color"])
            if item.get("normal"):
                normal = nodes.new("ShaderNodeTexImage")
                normal.location = (-800,-100)
                normal.image = packed(item["normal"], True)
                decode = nodes.new("ShaderNodeNormalMap")
                decode.location = (-400,-100)
                decode.inputs["Strength"].default_value = .65
                connect(normal.outputs["Color"], decode.inputs["Color"])
                connect(decode.outputs["Normal"], bsdf.inputs["Normal"])
        elif water or crown:
            surface_detail(mat, water)
        materials[key] = mat
    mesh.materials.append(materials[key])
    obj = bpy.data.objects.new(name, mesh)
    matrices = item["matrices"]
    if name.startswith("Trees_"):
        for i,values in enumerate(matrices):
            tree = obj if i == 0 else bpy.data.objects.new(name,mesh)
            group("Trees").objects.link(tree)
            tree.matrix_world = transform(values)
    elif len(matrices) > 1:
        if not frames:
            frames = [transform(m) for m in matrices]
        local = frames[0].inverted() @ transform(matrices[0])
        for frame, values in zip(frames, matrices, strict=True):
            delta = frame @ local - transform(values)
            assert max(abs(n) for row in delta for n in row) < .001
        bay.objects.link(obj)
        obj.matrix_world = local
    else:
        group(name.split("_")[0]).objects.link(obj)
        obj.matrix_world = transform(matrices[0])

for frame in frames:
    window = bpy.data.objects.new("Window", None)
    window.instance_type = "COLLECTION"
    window.instance_collection = bay
    window.matrix_world = frame
    window.empty_display_size = .1
    group("XA02").objects.link(window)

for name, pos, aim in [
    ("Gate", (-72, 320, 19.2), (-72, 310, 18.9)),
    ("Furong", (302,-493,33), (302,-543,29)),
    ("South shore", (-100, -35, 13.9), (-100, -120, 13)),
    ("Library", (-84, 185, 16), (-84, 100, 32)),
    ("Lin Jican", (420, -240, 54), (358, -311, 20)),
    ("East stand", (764, -290, 25), (725, -290, 29)),
    ("Campus", (1050, 1150, 1260), (0, -230, 0)),
]:
    camera = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    camera.data.lens = 29
    camera.data.clip_end = 6000
    group("Review").objects.link(camera)
    camera.location = Vector((pos[0], -pos[1], pos[2]))
    direction = Vector((aim[0], -aim[1], aim[2])) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z","Y").to_euler()
    scene.camera = camera
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.world = bpy.data.worlds.new("Review daylight")
scene.world.color = (.75,.82,.95)
sun = bpy.data.objects.new("Afternoon",bpy.data.lights.new("Sun","SUN"))
sun.data.energy = 2.1
sun.rotation_euler = (.55,-.45,-.25)
group("Review").objects.link(sun)
scene.display.shading.color_type = "MATERIAL"
scene.display.shading.light = "STUDIO"
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
bpy.context.view_layer.update()
print("Core review", len(frames), len(scene.objects), len(groups))
bpy.ops.wm.save_as_mainfile(filepath=str(target.resolve()), compress=True)
