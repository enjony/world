"""Add the ENU landscape and original landmarks to a copy of the Astra model.

Blender background only. Inputs are the audited .blend and native.ts output.
Preserve the metric building objects, source IDs and openings. Never overwrite.
"""

from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
import numpy as np


def material(name, color=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.78
    if color:
        mat.diffuse_color = (*color, 1.0)
        bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    else:
        node = tree.nodes.new("ShaderNodeVertexColor")
        node.layer_name = "Paint"
        node.location = (-300, 250)
        tree.links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def add_mesh(record, stream, layer, mat, totals):
    n, count = record["vertices"], record["faces"]
    assert stream.tell() == record["offset"]
    xyz = np.fromfile(stream, dtype="<f4", count=n * 3).reshape(-1, 3)
    rgb = np.fromfile(stream, dtype="<f4", count=n * 3).reshape(-1, 3)
    idx = np.fromfile(stream, dtype="<i4", count=count * 3).reshape(-1, 3)
    assert idx.min() >= 0 and idx.max() < n
    assert np.isfinite(xyz).all() and np.isfinite(rgb).all()
    a, b, c = (xyz[idx[:, i]] for i in range(3))
    keep = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-8
    totals["zero_area_omitted"] += int(count - keep.sum())
    idx = idx[keep]
    count = len(idx)
    if not count:
        return
    # Reuse vertices at identical positions and colours. Preserve hard material
    # boundaries and keep each layer independently editable.
    raw = np.ascontiguousarray(np.concatenate((xyz, rgb), axis=1))
    palette = raw.view(np.dtype((np.void, raw.dtype.itemsize * 6))).ravel()
    _, unique, remap = np.unique(palette, return_index=True, return_inverse=True)
    idx = remap[idx].astype(np.int32, copy=False)
    xyz, rgb = xyz[unique], rgb[unique]
    n = len(xyz)
    title = f"{record['cell']:04d} · {record['name']}"
    mesh = bpy.data.meshes.new(title)
    mesh.vertices.add(n)
    mesh.vertices.foreach_set("co", xyz.ravel())
    mesh.loops.add(count * 3)
    mesh.loops.foreach_set("vertex_index", idx.ravel())
    mesh.polygons.add(count)
    mesh.polygons.foreach_set("loop_start", np.arange(0, count * 3, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    # Mesh.validate can remove repeated triangles where pieces share a cap.
    # Record this count explicitly, and reject any change to the vertex count.
    mesh.validate(verbose=False)
    assert len(mesh.vertices) == n and 0 < len(mesh.polygons) <= count
    totals["overlapping_faces_omitted"] += count - len(mesh.polygons)
    paint = mesh.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
    rgba = np.ones((n, 4), np.float32)
    rgba[:, :3] = rgb
    paint.data.foreach_set("color", rgba.ravel())
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(title, mesh)
    layer.objects.link(obj)
    obj.location = record["center"]
    obj["survey_cell"] = record["cell"]
    obj["layer"] = record["layer"]
    if record["layer"] == "surface":
        # Coplanar cartographic sheets (land, water, roads) receive direct
        # light and building shadows, but should never occlude
        # one another in Cycles shadow or indirect diffuse ray queries.
        obj.visible_shadow = False
        obj.visible_diffuse = False
    if "key" in record:
        obj["landmark"] = record["key"]
    totals["imported_triangles"] += len(mesh.polygons)
    totals["vertices"] += n
    totals[record["layer"]] += 1


def make_camera(layer, name, target, angle, tilt, width):
    camera = bpy.data.cameras.new(name)
    camera.type = "ORTHO"
    camera.ortho_scale = width
    distance = width * 1.8
    camera.clip_start = 0.1
    camera.clip_end = distance * 4 + 1500
    obj = bpy.data.objects.new(name, camera)
    layer.objects.link(obj)
    offset = Vector(
        (-math.sin(angle) * math.cos(tilt), -math.cos(angle) * math.cos(tilt), math.sin(tilt))
    )
    obj.location = Vector(target) + offset * distance
    obj.rotation_euler = (-offset).to_track_quat("-Z", "Y").to_euler()
    return obj


def photo_cameras(layer):
    # Reuse the two independently fitted exterior views. The focal length
    # is defined on the unscaled image width, regardless of sensor choice.
    survey = Path(__file__).resolve().parents[3] / "data/survey"
    plan = json.loads((survey / "orient.json").read_text())
    views = json.loads((survey / "orient-views.json").read_text())
    a = plan["azimuth"]
    x, z = plan["origin"]

    def enu(uvh):
        u, v, h = uvh
        return Vector((u * math.cos(a) - v * math.sin(a),
                      -u * math.sin(a) - v * math.cos(a), h))

    for i, view in enumerate(views, 20):
        label = "湖上朝西" if view["side"] == "east" else "商场朝东"
        name = f"{i} · 东方之门 · {label} · 2019 航拍视角"
        cam = bpy.data.cameras.new(name)
        cam.type = "PERSP"
        cam.sensor_fit = "HORIZONTAL"
        cam.sensor_width = 36
        cam.lens = view["focalPx"] * cam.sensor_width / view["image"][0]
        cam.clip_start, cam.clip_end = 0.7, 11000
        obj = bpy.data.objects.new(name, cam)
        layer.objects.link(obj)
        obj.location = Vector((x, -z, 0)) + enu(view["camera"])
        right, up, forward = [enu(view[k]) for k in ("right", "up", "forward")]
        assert right.cross(up).dot(-forward) > 0.99999
        obj.rotation_euler = Matrix((right, up, -forward)).transposed().to_euler()
        obj["landmark_id"] = "orient"
        obj["photo_side"] = view["side"]
        obj["reference"] = view["source"]
        obj["reference_size"] = view["image"]


def rig(scene, layers, cameras):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("太湖 · 天光")
    world.use_nodes = True
    sky = world.node_tree.nodes.get("Background")
    sky.inputs["Color"].default_value = (0.67, 0.80, 0.93, 1)
    sky.inputs["Strength"].default_value = 0.67
    scene.world = world
    source = bpy.data.lights.new("金鸡湖 · 晨光", "SUN")
    source.energy, source.angle = 3.15, math.radians(4)
    source.color = (1, 0.89, 0.73)
    sun = bpy.data.objects.new(source.name, source)
    layers["cameras"].objects.link(sun)
    sun.location = (4350, 450, 450)
    sun.rotation_euler = Vector((-0.63, 0.47, -1)).to_track_quat("-Z", "Y").to_euler()
    # Camera azimuth starts with the verified walking heading. The oblique
    # three-quarter view gives the roofs and side elevations enough space.
    shots = {
        "orient": (730, 133),
        "ifs": (940, 207),
        "scac": (595, 12),
        "skywalk": (654, 11),
        "suzhou-north": (612, 13),
        "museum-west": (327, 12),
        "tiger-hill": (121, 20),
        "yan": (223, 4),
        "bay": (690, 16),
        "tongli": (172, 4),
        "ciyun": (93, 13),
        "beisi": (173, 32),
        "panmen": (124, 23),
    }
    for i, site in enumerate(cameras, 1):
        key = site["id"]
        width, h = shots[key]
        label = f"{i:02d} · {site['district']} · {site['name']}"
        shot = make_camera(
            layers["cameras"],
            label,
            (site["x"], -site["z"], h),
            site["spawn"][2] + 0.41,
            0.53,
            width,
        )
        shot["landmark_id"] = key
        if key == "orient":
            scene.camera = shot
    make_camera(layers["cameras"], "14 · 吴中区 · 宝带桥", (1852, -6236, 1.5), -1.48, 0.52, 490)
    make_camera(layers["cameras"], "15 · 苏州六区 · 正北", (-21095, -17549, 0), 0, 1.569, 153000)
    for idx, label, angle, tilt, h, width in [
        (16, "东面 · 金鸡湖向西", 1.378 - math.pi, 0.255, 130, 880),
        (17, "西面 · 苏州中心向东", 1.378, 0.43, 128, 880),
        (18, "南面 · 裙房与塔楼", 1.378 - math.pi / 2, 0.45, 130, 900),
        (19, "正北总平 · 金鸡湖西岸", 0, math.pi / 2 - 0.0001, 0, 1320),
    ]:
        cam = make_camera(
            layers["cameras"], f"{idx} · 东方之门 · {label}", (4258.5, 431.3, h), angle, tilt, width
        )
        cam["landmark_id"] = "orient"
    photo_cameras(layers["cameras"])
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            space.clip_start, space.clip_end = 0.08, 290000
            space.region_3d.view_distance = 740
            space.region_3d.view_location = (4258, 431, 120)
            space.region_3d.view_perspective = "CAMERA"
            space.overlay.show_overlays = False
            space.shading.color_type = "VERTEX"


def main(folder, dest):
    assert bpy.app.background and bpy.data.filepath
    if dest.suffix != ".blend" or dest.exists():
        raise ValueError("Choose a fresh .blend path")
    manifest = json.loads((folder / "scene.json").read_bytes())
    assert manifest["city"] == "suzhou" and manifest["axes"] == "ENU" and manifest["units"] == "m"
    scene = bpy.context.scene
    assert scene["axis"] == "X east / Y north / Z up" and scene.unit_settings.scale_length == 1
    stats = manifest["stats"]
    buildings = [obj for obj in scene.objects if "source_id" in obj]
    assert len(buildings) == stats["mapped"] - stats["skipped"]
    assert len(json.loads(scene["reserved_source_ids"])) == stats["skipped"]
    assert sum(obj.get("courtyards", 0) for obj in buildings) == 252
    scene.name = "苏州 · 六区城市模型"
    scene["city"] = "suzhou"
    scene["survey_sha256"] = manifest["source"]
    scene["attribution"] = "© OpenStreetMap contributors, ODbL 1.0. Elevation from Mapzen Skadi."
    scene["note"] = "建筑占地参照地图，多数高度和外观为推定。估算楼群可按集合隐藏。"
    layers = {}
    for key, label in [
        ("surface", "02 · 地表 水域 道路"),
        ("bridges", "03 · 桥梁 高架 轨道"),
        ("estimated", "04 · 估算楼群 非实测"),
        ("landmarks", "05 · 重点建筑"),
        ("cameras", "06 · 各区机位与天光"),
        ("planting", "07 · 广场绿化"),
    ]:
        layer = bpy.data.collections.new(label)
        scene.collection.children.link(layer)
        layers[key] = layer
    white = material("原始占地 · 石灰白", (0.78, 0.75, 0.68))
    for b in buildings:
        b.data.materials.append(white)
    mats = {k: material(v.name) for k, v in layers.items() if k != "cameras"}
    totals = Counter()
    path = folder / "geometry.bin"
    assert path.stat().st_size == stats["bytes"]
    with path.open("rb") as data:
        assert hashlib.file_digest(data, "sha256").hexdigest() == manifest["geometry"]
        data.seek(0)
        for i, row in enumerate(manifest["entries"]):
            add_mesh(row, data, layers[row["layer"]], mats[row["layer"]], totals)
            if i % 300 == 0:
                print("ASSEMBLY", i, totals["imported_triangles"], flush=True)
        assert data.tell() == stats["bytes"]
    assert totals["landmarks"] == len(manifest["cameras"]) == 13
    assert totals["surface"] == stats["cells"]
    assert totals["planting"] == 1
    rig(scene, layers, manifest["cameras"])
    scene["assembly"] = json.dumps(totals)
    print("TOTALS", dict(totals), flush=True)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True, check_existing=True)


if __name__ == "__main__":
    folder, dest = map(Path, sys.argv[sys.argv.index("--") + 1 :])
    main(folder.resolve(), dest.resolve())
