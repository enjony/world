"""Open the fine model's studio and independently import its Sculta GLB.

Blender 4.5 LTS. Only writes sibling whitebox files. Set WHITE_STILLS to
an output folder for optional 12-sample matching previews.
"""

import hashlib
import json
import os
import sys
from pathlib import Path

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view

ROOT = Path(__file__).resolve().parents[2]
WHITE = ROOT / "dist/landmarks/white"
FINE = ROOT / "dist/landmarks/fine"


def cut_junctions(scene, key):
    # Sculta exports individual seams with split normals. Weld the coincident
    # edge vertices in the modifier stack for a closed input to Exact Boolean.
    junctions = {
        "activity": ("activity_2_body", ("activity_1_body", "activity_3_body")),
        "north-dining": ("north_dining_rear_1_body", ("north_dining_rear_2_body",)),
    }
    if key not in junctions:
        return
    keep, trim = junctions[key]
    for name in (keep, *trim):
        obj = scene.objects[name]
        weld = obj.modifiers.new("Sculta | close split edges", "WELD")
        weld.merge_threshold = 0.001
        if name != keep:
            cut = obj.modifiers.new("Sculta | adjoining roof", "BOOLEAN")
            cut.object = scene.objects[keep]
            cut.operation = "DIFFERENCE"
            cut.solver = "EXACT"
    # Inspect the evaluated mesh. The GLB and original vertices remain untouched.
    deps = bpy.context.evaluated_depsgraph_get()
    for name in (keep, *trim):
        mesh = bmesh.new()
        try:
            mesh.from_mesh(scene.objects[name].evaluated_get(deps).data)
            assert mesh.faces and all(e.is_manifold for e in mesh.edges), name
            assert mesh.calc_volume(signed=True) > 0, name
            if name in trim:
                assert len(mesh.verts) > 8, name + " roof overlap was not removed"
        finally:
            mesh.free()


def white_studio(site):
    key = site["id"]
    source = WHITE / f"{key}.glb"
    native = WHITE / f"{key}.blend"
    assert source.is_file() and (FINE / f"{key}.blend").is_file()
    bpy.ops.wm.open_mainfile(filepath=str(FINE / f"{key}.blend"), use_scripts=False)
    scene = bpy.context.scene
    assert scene["building"] == site["name"] and scene.render.engine == "CYCLES"
    # Keep only the original camera, light, world and shadow receiver.
    receiver = scene.objects["Studio | shadow receiver"]
    camera = scene.camera
    rig = {camera, receiver, *(o for o in scene.objects if o.type == "LIGHT")}
    assert len(rig) == 3
    for obj in list(scene.objects):
        if obj not in rig:
            bpy.data.objects.remove(obj, do_unlink=True)
    for collection in list(bpy.data.collections):
        if not collection.objects and not collection.children:
            bpy.data.collections.remove(collection)
    for k in ("reference", "interpretation"):
        if k in scene:
            del scene[k]
    bpy.data.orphans_purge(do_recursive=True)
    assert set(scene.objects) == rig
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection
    status = bpy.ops.import_scene.gltf(filepath=str(source), merge_vertices=False, import_shading="NORMALS")
    assert status == {"FINISHED"}
    scene["sculta_glb"] = source.name
    scene["source_sha256"] = hashlib.sha256(source.read_bytes()).hexdigest()
    meshes = [o for o in scene.objects if o.type == "MESH" and o != receiver]
    names = {o.name for o in meshes}
    assert all(wing.replace("-", "_") + "_body" in names for wing in site["wings"])
    clay = bpy.data.materials.new("Sculta | warm porcelain")
    clay.use_nodes = True
    clay.diffuse_color = (0.92, 0.88, 0.79, 1.0)
    bsdf = clay.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = clay.diffuse_color
    bsdf.inputs["Roughness"].default_value = 0.84
    bpy.context.view_layer.update()
    for o in meshes:
        assert not o.hide_render and not o.hide_viewport
        o.data.materials.clear()
        o.data.materials.append(clay)
        for vertex in o.data.vertices:
            p = world_to_camera_view(scene, camera, o.matrix_world @ vertex.co)
            assert 0 < p.x < 1 and 0 < p.y < 1 and 0 < p.z < camera.data.clip_end, (key, o.name, p)
    cut_junctions(scene, key)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(native), compress=True)
    triangles = sum(len(o.data.loop_triangles) for o in meshes)
    print("SCULTA", key, len(meshes), triangles, scene["source_sha256"], flush=True)
    folder = os.environ.get("WHITE_STILLS")
    if folder:
        target = Path(folder).resolve()
        target.mkdir(parents=True, exist_ok=True)
        scene.cycles.samples = 12
        scene.render.filepath = str(target / f"{key}.png")
        assert bpy.ops.render.render(write_still=True) == {"FINISHED"}
        print("RENDERED", key, flush=True)


if __name__ == "__main__":
    sites = json.loads((WHITE / "footprints.json").read_text(encoding="utf-8"))
    selected = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    assert set(selected).issubset({s["id"] for s in sites})
    for site in sites:
        if not selected or site["id"] in selected:
            white_studio(site)
