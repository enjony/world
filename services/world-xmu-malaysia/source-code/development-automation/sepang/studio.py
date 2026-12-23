"""Create, read back and photograph independent survey or detail editions.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P studio.py -- --stage study --save
blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P studio.py -- --stage study --open --plates PATH --size 4096 --samples 48
"""
from pathlib import Path
import argparse
import bpy
import json
import math
from mathutils import Vector, Matrix
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from layout import plans, MODELS
from massing import massing

VIEWS = {
    "front": ((0,-1,0),(0,0,1)),
    "right": ((1,0,0),(0,0,1)),
    "plan": ((0,0,1),(0,1,0)),
    "axo": ((.52,-1,.51),(0,0,1)),
    "rear": ((0,1,0),(0,0,1)),
    "left": ((-1,0,0),(0,0,1)),
}


def collection(name):
    result = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(result)
    return result


def orient(direction, up=(0,0,1)):
    back = Vector(direction).normalized()
    x = Vector(up).cross(back).normalized()
    y = back.cross(x)
    return Matrix((x,y,back)).transposed()


def camera(name, points, rotation, cameras, border=1.083):
    coords = [rotation.transposed() @ p for p in points]
    low = Vector([min(c[i] for c in coords) for i in range(3)])
    high = Vector([max(c[i] for c in coords) for i in range(3)])
    mid = (low+high) * .5
    size = high-low
    lens = bpy.data.cameras.new(name)
    lens.type = 'ORTHO'
    lens.ortho_scale = max(size.x,size.y)*border
    lens.clip_start = .05
    lens.clip_end = 10000
    lens.display_size = 2.65
    eye = bpy.data.objects.new(name, lens)
    eye.location = rotation @ (mid + Vector((0,0, size.z+218)))
    eye.rotation_euler = rotation.to_euler()
    eye["aspect"] = max(.081, min(7.45, size.x/size.y))
    eye["width"] = size.x
    eye["height"] = size.y
    cameras.objects.link(eye)
    return eye


def lighting(scene):
    scene.world = bpy.data.worlds.new("Overcast fill")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs['Color'].default_value = (.80,.89,1,1)
    bg.inputs['Strength'].default_value = .60
    scene.render.engine = 'CYCLES'
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.use_denoising = True
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .017
    scene.cycles.samples = 48
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = -.14
    sun = bpy.data.lights.new("Key", 'SUN')
    sun.energy = 3.68
    sun.color = (1,.913,.79)
    sun.angle = math.radians(8.5)
    key = bpy.data.objects.new("Key",sun)
    key.rotation_euler = orient((-.62,-.79,1.12)).to_euler()
    key.location.z = 147
    scene.collection.objects.link(key)
    return key


def build(stage):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'Sunsuria · '+stage
    scene.unit_settings.system = 'METRIC'
    scene.render.resolution_x,scene.render.resolution_y = 2560,1700
    scene['coordinates'] = 'Local E/N metres from 101.7029 E, 2.8329 N, up Z'
    scene['source'] = '© OpenStreetMap contributors · ODbL 1.0'
    bpy.context.preferences.filepaths.save_version = 0
    lighting(scene)
    cameras = collection("90 · Orthographic cameras")
    cameras.hide_viewport = True
    bounds = []
    if stage == "study":
        make = massing
    else:
        from detail import detail
        make = detail
    for i, spec in enumerate(plans(), 1):
        group = collection(f"{i:02d} · {spec['name']}")
        group['site'] = spec['id']
        result = make(spec)
        parent = result.emit(group, (*spec['center'],0), stage=='study')
        bpy.context.view_layer.update()
        coords = [o.matrix_world @ Vector(q) for o in parent.children for q in o.bound_box]
        bounds.extend(coords)
        for title, (direction,up) in VIEWS.items():
            rotation = parent.matrix_world.to_3x3() @ orient(direction,up)
            camera(spec['id']+'.'+title, coords, rotation, cameras)
    scene.camera = camera("Overview",bounds,orient((.28,-1,1.23)),cameras,1.57)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                view = area.spaces.active
                view.clip_end = 12500
                view.overlay.show_floor = True
                view.shading.color_type = 'MATERIAL'
                view.region_3d.view_distance = 1780
                view.region_3d.view_location = (0,-180,0)
    return scene


def audit():
    result = {}
    all_triangles = 0
    for s in plans():
        parent = bpy.data.objects[s["name"]]
        members = [o for o in parent.children if o.type == 'MESH']
        assert members and parent['site']==s['id']
        layers = {}
        for child in members:
            mesh = child.data
            assert len(mesh.polygons)>0 and mesh.materials
            assert not mesh.validate(verbose=True), mesh.name
            assert all(t.material_index < len(mesh.materials) for t in mesh.polygons)
            assert all(math.isfinite(q) for v in mesh.vertices for q in v.co)
            mesh.calc_loop_triangles()
            degenerate = sum(t.area < 1e-8 for t in mesh.loop_triangles)
            if degenerate:
                raise ValueError((child.name,degenerate))
            layers[child.name] = dict(parts=child["elements"],triangles=len(mesh.loop_triangles),
                                      vertices=len(mesh.vertices),slots=len(mesh.materials))
            all_triangles += len(mesh.loop_triangles)
        for title in VIEWS:
            lens = bpy.data.objects[s["id"]+'.'+title].data
            assert lens.type == 'ORTHO' and lens.ortho_scale>0
        result[s['id']] = dict(way=s['way'],layers=layers,bays=parent["bays"])
    assert len(result) == 10 and not bpy.data.libraries
    assert all(im.packed_file or im.source != 'FILE' or not im.filepath for im in bpy.data.images)
    print("SCENE",len(result),"buildings",all_triangles,"triangles",flush=True)
    return result


def plates(args, scene):
    if args.metal:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = 'METAL'
        prefs.refresh_devices()
        assert any(d.type=='METAL' for d in prefs.devices)
        for device in prefs.devices:
            device.use = device.type=='METAL'
        scene.cycles.device = 'GPU'
    scene.cycles.samples = args.samples
    scene.render.use_persistent_data = True
    args.plates.mkdir(exist_ok=True,parents=True)
    key = bpy.data.objects["Key"]
    for s in plans():
        if args.only and s["id"] not in args.only.split(','):
            continue
        for group in scene.collection.children:
            group.hide_render = 'site' in group and group["site"] != s['id']
        for title in args.views.split(','):
            code = s['id']+'.'+title
            fn = args.plates/(code+'.png')
            if args.resume and fn.is_file():
                continue
            eye = bpy.data.objects[code]
            scene.camera = eye
            r = eye['aspect']
            scene.render.resolution_x = round(args.size*min(1,r))
            scene.render.resolution_y = round(args.size*min(1,1/r))
            # A consistent upper-left light in elevations, oblique on the plan.
            direction = Vector((-.78,.84,1.19 if title == "plan" else .92))
            key.rotation_euler = orient(eye.rotation_euler.to_matrix() @ direction).to_euler()
            scene.render.filepath = str(fn)
            print('PLATE',code,eye.data.ortho_scale,scene.render.resolution_x,scene.render.resolution_y,flush=True)
            bpy.ops.render.render(write_still=True)
            meta = {"site":s["id"],"stage":args.stage,"view":title,
                    "pixels":[scene.render.resolution_x,scene.render.resolution_y],
                    "scale":eye.data.ortho_scale,"width":eye["width"],"height":eye["height"],
                    "samples":args.samples,"engine":scene.render.engine,"way":s["way"]}
            fn.with_suffix('.json').write_text(json.dumps(meta,indent=2)+"\n")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--stage",choices=["study","detail"],default="study")
    p.add_argument("--open",action="store_true")
    p.add_argument("--save",action="store_true")
    p.add_argument("--metal",action="store_true")
    p.add_argument("--resume",action="store_true")
    p.add_argument("--size",type=int,default=4096)
    p.add_argument("--samples",type=int,default=48)
    p.add_argument("--views",default="front,right,plan")
    p.add_argument("--only")
    p.add_argument("--plates",type=Path)
    p.add_argument("--report",type=Path)
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    file=MODELS/("sunsuria-"+args.stage+".blend")
    if args.open:
        bpy.ops.wm.open_mainfile(filepath=str(file),load_ui=False, use_scripts=False)
        scene=bpy.context.scene
    else:
        scene=build(args.stage)
    result=audit()
    if args.report:
        args.report.write_text(json.dumps(result,indent=2)+"\n")
    if args.save:
        MODELS.mkdir(exist_ok=True,parents=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)
    if args.plates:
        plates(args,scene)

if __name__ == "__main__":
    main()
