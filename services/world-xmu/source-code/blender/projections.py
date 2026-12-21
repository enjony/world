"""Orthographic survey plates from siming.blend. Host Python uses Pillow.
Blender reads the master without saving it. See data/survey/README.md.
"""

import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "source-code/frontend-web-ux/public/assets"
ITEMS = json.loads((ROOT / "data/survey/landmarks.json").read_text())
# The entry fronts in src/pages/home use Campus.place(x, z, yaw).
# Last three numbers restrict grouped lots by component centre in the local
# frame (half width, rear limit, front limit). This is a selection, not a crop.
FRONTS = {
    "qunxian": (-977, -250, -0.437, 38.1, -35, 2.6),
    "songen": (-757, -337, 1.16, 35.4, -20, 38),
    "jiannan": (-728.2, 25.93, -0.194, 28, -74, 2.9),
    "danan": (-745.8, -510, -1.972, 10.8, -1.52, 1.52),
    "library": (-834, -448, 0),
    "furong": (-198.4, -116.9, math.atan2(69.4, 1003.8) - math.pi / 2, 7.2, -6, 1.2),
    "art": (494.0, 435.56, math.atan2(1.8, 16.3), 23.6, -36.9, 5.4),
    "law": (245, 254, math.pi, 28.9, -31.99, 12.7),
    "haiyun-teaching": (906, 486, math.pi / 2 - 0.21),
    "haiyun-student": (892, -270, 0.644),
    "haiyun-staff": (1112, -451, -0.1),
    "science": (-702, -151.1, math.pi / 2 - 0.4),
    "ziqin": (-492, -141, 0.25),
    "mingpei": (-1140, -234, -0.42),
    "pool": (-1240, -150, math.pi / 2 - 0.54),
}
WIDTH, HEIGHT = 2400, 800
RENDER_H = 550


def catalog():
    manifest = json.loads((ROOT / "models/manifest.json").read_text())
    osm = {v: int(k) for k, v in manifest["mapping"].items()}
    rows = []
    for item in ITEMS:
        key = item["id"]
        (lot,) = item["lots"]
        x, y, _ = manifest["entries"][lot]["origin"]
        if key == "furong":
            x, y = -198.4, 116.9
        rows.append(
            {
                "id": key,
                "name": item["name"],
                "osm_id": osm.get(lot),
                "x": round(x, 1),
                "z": round(-y, 1),
            }
        )
    (ASSETS / "projections.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n"
    )
    return rows


def components(master, item):
    import numpy as np
    from mathutils import Euler

    key = item["id"]
    x, z, yaw, *limits = FRONTS[key]
    c, s = math.cos(yaw), math.sin(yaw)
    local = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    offset = np.array([x, -z, 0])
    coords, colors, indices = [], [], []
    count = 0
    for obj in master.objects:
        if not obj.parent or obj.parent.get("lot") not in item["lots"]:
            continue
        matrix = obj.matrix_world
        if obj.get("body"):
            mesh = obj.data
            rows = [
                (np.array(matrix.translation), np.array(matrix.to_3x3()), obj.color)
            ]
        else:
            mesh = obj["module"].data
            data = obj.data
            parent_rotation = np.array(matrix.to_3x3())
            angles = data.attributes["angles"].data
            scale = data.attributes["size"].data
            paint = data.color_attributes["paint"].data
            rows = (
                (
                    np.array(matrix @ pt.co),
                    (parent_rotation @ np.array(Euler(angles[i].vector).to_matrix()))
                    * np.array(scale[i].vector),
                    paint[i].color,
                )
                for i, pt in enumerate(data.vertices)
            )
        mesh.calc_loop_triangles()
        xyz = np.array([tuple(v.co) for v in mesh.vertices])
        faces = np.array(
            [tuple(t.vertices) for t in mesh.loop_triangles], dtype=np.int32
        )
        for center, rot, color in rows:
            at = local @ (center - offset)
            if key == "furong" and obj.name == "vault":
                # Section only. Trim the free end of the swept tunnel to 6 m.
                points = (xyz @ (local @ rot).T) + at
                points[:, 1] = np.minimum(points[:, 1], 6)
            else:
                if limits and (
                    abs(at[0]) > limits[0] or not limits[1] <= -at[1] <= limits[2]
                ):
                    continue
                points = (xyz @ (local @ rot).T) + at
                if key == "qunxian" and (
                    np.ptp(points[:, 0]) > 80
                    or (-at[1] > 1 and abs(at[0]) > 13)
                    or (-at[1] > 1 and np.ptp(points[:, 2]) > 3)  # palm trunks
                ):
                    continue
                if key == "art" and np.ptp(points[:, 0]) > 52:
                    continue
                if key == "jiannan" and (
                    np.ptp(points[:, 0]) > 58 or np.ptp(points[:, 1]) > 83
                ):
                    continue
                if key == "furong" and (
                    np.ptp(points[:, 1]) > 7 or obj.name == "east-portal"
                ):
                    continue
            coords.append(points)
            indices.append(faces + count)
            colors.append(np.tile(tuple(color), (len(points), 1)))
            count += len(points)
    return np.vstack(coords), np.vstack(indices), np.vstack(colors)


def studio():
    import bpy
    from mathutils import Vector

    scene = bpy.data.scenes.new("正交立面")
    bpy.context.window.scene = scene
    scene.render.engine = "CYCLES"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = RENDER_H
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 6
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = -0.35
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 1
    scene.cycles.use_denoising = True
    scene.world = bpy.data.worlds.new("阴天")
    scene.world.color = (0.67, 0.75, 0.83)
    light = bpy.data.lights.new("日光", "SUN")
    light.energy = 2.0
    light.angle = 0.15
    sun = bpy.data.objects.new("光源", light)
    sun.rotation_euler = Vector((0.54, 0.82, -1.05)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    camera = bpy.data.objects.new("立面相机", bpy.data.cameras.new("正交"))
    camera.rotation_euler.x = math.pi / 2
    camera.data.type = "ORTHO"
    scene.collection.objects.link(camera)
    scene.camera = camera
    mat = bpy.data.materials.new("模型原色")
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.new("ShaderNodeBsdfDiffuse")
    attr = tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "paint"
    tree.links.new(attr.outputs["Color"], shader.inputs["Color"])
    tree.links.new(shader.outputs[0], tree.nodes["Material Output"].inputs[0])
    return scene, mat


def render(directory, keys):
    import bpy
    import numpy as np

    bpy.context.view_layer.update()
    master = bpy.context.scene
    scene, mat = studio()
    for item in ITEMS:
        key = item["id"]
        if key not in keys:
            continue
        pts, faces, colors = components(master, item)
        size = np.ptp(pts, axis=0)
        assert np.all((size > 0.5) & (size < 220)), (key, size)
        pts -= (np.max(pts, axis=0) + np.min(pts, axis=0)) / 2
        widths = [size[0], size[1], size[0]]
        scale = min((WIDTH - 350) / sum(widths), (RENDER_H - 30) / size[2])
        gap = (WIDTH - sum(widths) * scale) / 3
        centers = []
        at = 0
        mesh = bpy.data.meshes.new(key)
        mesh.from_pydata(pts.tolist(), [], faces.tolist())
        mesh.update()
        mesh.materials.append(mat)
        paint = mesh.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
        paint.data.foreach_set("color", np.asarray(colors, dtype=np.float32).ravel())
        for i, w in enumerate(widths):
            step = gap + w * scale
            center = at + step / 2
            centers.append(center)
            view = bpy.data.objects.new(key + str(i), mesh)
            scene.collection.objects.link(view)
            view.location.x = (center - WIDTH / 2) / scale
            view.rotation_euler.z = -i * math.pi / 2
            at += step
        scene.camera.data.ortho_scale = WIDTH / scale
        scene.camera.location = (0, -350, 0)
        scene.render.filepath = str(directory / f"{key}.png")
        (directory / f"{key}.json").write_text(
            json.dumps([scale, centers, size.tolist()])
        )
        print("RENDER", key, size, flush=True)
        bpy.ops.render.render(write_still=True, scene=scene.name)
        for ob in list(scene.objects):
            if ob.type == "MESH":
                bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(mesh)


def plate(folder, item, index):
    from PIL import Image, ImageDraw, ImageFont

    key = item["id"]
    scale, centers, size = json.loads((folder / f"{key}.json").read_text())
    elevation = Image.open(folder / f"{key}.png").convert("RGBA")
    assert elevation.size == (WIDTH, RENDER_H)
    paper = Image.new("RGB", (WIDTH, HEIGHT), "#f8f8f3")
    d = ImageDraw.Draw(paper)

    def write(x, y, word, px=30, ink="#254b4c", anchor="lm"):
        font = ImageFont.truetype(
            os.getenv("SURVEY_FONT", "/System/Library/Fonts/Hiragino Sans GB.ttc"), px
        )
        d.text((x, y), word, font=font, fill=ink, anchor=anchor)

    baseline = round(366 + scale * size[2] / 2)
    for x in range(0, WIDTH, 40):
        d.line((x, 98, x, 714), fill="#e5eae5" if x % 200 == 0 else "#eef0ea")
    for y in range(baseline - 680, 715, 40):
        if y > 98:
            d.line(
                (0, y, WIDTH, y),
                fill="#e5eae5" if (y - baseline) % 200 == 0 else "#eef0ea",
            )
    d.line((0, 98, WIDTH, 98), fill="#afc1b9", width=2)
    d.line((0, 714, WIDTH, 714), fill="#afc1b9", width=2)
    d.line((25, baseline, WIDTH - 25, baseline), fill="#78938d", width=2)
    for x in centers:
        d.line((x - 12, baseline, x + 12, baseline), fill="#b45335", width=3)
    paper.paste(elevation, (0, 366 - RENDER_H // 2), elevation)
    d.rectangle((48, 28, 57, 70), fill="#ae553a")
    write(82, 47, item["name"], 44, "#173b3e")
    write(
        WIDTH - 52,
        47,
        "厦门大学    /    思明校区   ·   海韵园      "
        + f"{index:02d}  /  {len(ITEMS):02d}",
        32,
        anchor="rm",
    )
    for i, (x, label) in enumerate(zip(centers, ("正面", "右侧", "背面"))):
        az = (180 - math.degrees(FRONTS[key][2]) - 90 * i) % 360
        if key == "furong" and i == 2:
            label = "截面"
        write(
            x, baseline + 43, f"{label}   {round(az) % 360:03d}°", 32, "#214749", "mm"
        )
    write(
        46, 754, "Blender  模型正投影     /     方位角按立面外法线标注，正北为 0°", 28
    )
    span = max(n for n in (1, 2, 5, 10, 20, 25, 50, 100) if scale * n <= 315)
    end = WIDTH - 149
    start = round(end - span * scale)
    write(start - 18, 754, "0", 27, anchor="rm")
    write(end + 20, 754, f"{span} m", 27)
    for i in range(4):
        a = round(start + (end - start) * i / 4)
        b = round(start + (end - start) * (i + 1) / 4)
        d.rectangle(
            (a, 749, b, 763),
            outline="#254b4c",
            fill=("#254b4c" if i % 2 == 0 else "#f8f8f3"),
            width=2,
        )
    target = ASSETS / f"projection-{key}.webp"
    paper.save(target, quality=92, method=5)
    print(target.name)


def generate():
    keys = sys.argv[1:] or [item["id"] for item in ITEMS]
    if set(keys) - FRONTS.keys():
        raise SystemExit("Unknown projection ID")
    blender = os.getenv(
        "BLENDER",
        str(Path.home() / "Applications/Blender-4.5.18.app/Contents/MacOS/Blender"),
    )
    with tempfile.TemporaryDirectory() as scratch:
        subprocess.run(
            [
                blender,
                "--background",
                "--factory-startup",
                str(ROOT / "models/siming.blend"),
                "--python-exit-code",
                "1",
                "--python",
                str(Path(__file__).resolve()),
                "--",
                scratch,
                *keys,
            ],
            check=True,
        )
        for i, item in enumerate(ITEMS, 1):
            if item["id"] in keys:
                plate(Path(scratch), item, i)
    catalog()


if __name__ == "__main__":
    if "--" in sys.argv:
        folder, *keys = sys.argv[sys.argv.index("--") + 1 :]
        render(Path(folder), keys)
    else:
        generate()
