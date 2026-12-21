"""Read-only Blender audits of the player and registered photographic views.

From the repository root, with BLENDER set to the Blender 4.5 executable:
"$BLENDER" -b --factory-startup --disable-autoexec models/hero.blend \
    --python-exit-code 1 -P source-code/blender/audit_cameras.py

Requires artifacts/rebuild/astra/blocks.json from the campus ENU build.
No .blend file is saved. Only completed JSON reports replace previous runs.
"""

import hashlib
import json
import math
import runpy
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SKILL = ROOT / ".agents/skills/city-sandbox-astra/scripts"
REPORTS = ROOT / "artifacts/rebuild/astra"
WEB = ROOT / "source-code/frontend-web-ux"
SOURCE = ROOT / "real-world/sources.json"
VIEWS = WEB / "src/pages/home/reference-views.json"
HERO = ROOT / "models/hero.blend"
GLB = WEB / "public/assets/hero.glb"
BLOCKS = REPORTS / "blocks.json"


def load(path):
    return json.loads(path.read_bytes())


def save(path, report):
    path.write_text(
        json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )


def sources(*files):
    return {
        str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in files
    }


def motion(folder):
    sc = bpy.context.scene
    animator = sc.objects["Lanyu"].animation_data
    body = sc.objects["Hero"]
    samples = len(body.data.vertices)
    script = SKILL / "motion_audit.py"
    original, start, args = animator.action, sc.frame_current, sys.argv
    raw = GLB.read_bytes()
    doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
    clips = sorted(a["name"] for a in doc["animations"])
    if not clips or clips != sorted(a.name for a in bpy.data.actions):
        raise ValueError("Runtime and Blender action inventories differ")
    summary = {
        "input_sha256": sources(HERO, GLB, script),
        "active_on_load": original.name,
        "runtime_clips": clips,
        "mesh": body.name,
        "vertex_count": samples,
        "scope": "Evaluated local vertices, all integer frames of each in-place action. GLB clip names checked, not GLB playback. Runtime movement, foot contact and frame appearance are not tested.",
        "actions": [],
    }
    try:
        for name in clips:
            action = bpy.data.actions[name]
            animator.action = action
            first, last = map(int, action.frame_range)
            frames = list(range(first, last + 1))
            path = folder / f"motion-{name.lower()}.json"
            sys.argv = [
                str(script),
                "--",
                "--out",
                str(path),
                "--match",
                "^Hero$",
                "--frames",
                *map(str, frames),
                "--samples",
                str(samples),
                "--limit",
                "0",
                "--expect",
                "deform",
            ]
            runpy.run_path(str(script), run_name="__main__")
            report = load(path)
            report["action"] = name
            save(path, report)
            (mesh,) = report["objects"]
            if (
                mesh["initial_vertices"] != samples
                or report["review"]
                or mesh["count_changed"]
            ):
                raise ValueError(f"Unexpected skin or deformation result for {name}")
            summary["actions"].append(
                {
                    "action": name,
                    "report": path.name,
                    "frames": len(frames),
                    "state": mesh["state"],
                    "peak_local_m": mesh["local_delta"] * sc.unit_settings.scale_length,
                    "origin_travel_m": mesh["horizontal_m"],
                    "max_bbox_height_px": mesh["max_bbox_height_px"],
                }
            )
    finally:
        sys.argv = args
        animator.action = original
        sc.frame_set(start)
    save(folder / "motion.json", summary)


def project(sc, photo, frame):
    # viewpoints.ts uses the registered *vertical* FOV unchanged for both
    # portrait and landscape photos. Convert east/up/south to east/north/up.
    x, y, z, tx, ty, tz, vfov, _light = photo["camera"]
    w, h = photo["width"], photo["height"]
    sc.render.resolution_x, sc.render.resolution_y = w, h
    eye = Vector((x, -z, y))
    target = Vector((tx, -tz, ty))
    direction = target - eye
    cam = sc.camera
    cam.location = eye
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = direction.to_track_quat("-Z", "Y")
    lens = cam.data
    lens.sensor_fit = "VERTICAL"
    lens.sensor_height = 24
    lens.lens = 12 / math.tan(math.radians(vfov) / 2)
    lens.clip_start = 15 if y > 120 else 0.72 if y > 25 else 0.13
    lens.clip_end = 2400
    sc.frame_set(frame)
    dep = bpy.context.evaluated_depsgraph_get()
    actual = cam.evaluated_get(dep)
    projection = actual.calc_matrix_camera(dep, x=w, y=h)
    actual_fov = math.degrees(2 * math.atan(1 / projection[1][1]))
    axis = actual.matrix_world.to_3x3() @ Vector((0, 0, -1))
    if (
        abs(actual_fov - vfov) > 1e-4
        or abs(projection[1][1] / projection[0][0] - w / h) > 1e-5
        or (axis - direction.normalized()).length > 1e-5
    ):
        raise ValueError(f"Camera mismatch for {photo['key']}")
    return actual


def shots(folder):
    script = SKILL / "shot_budget.py"
    budget = runpy.run_path(str(script))
    data = load(BLOCKS)
    records = data["buildings"]
    if data["meta"]["axes"] != "east,north,up metres" or len(records) != 224:
        raise ValueError("Expected all 224 campus footprints in local ENU metres")
    photos = load(SOURCE)
    registry = load(VIEWS)
    if len(photos) != sum(map(len, registry.values())) or len(
        {p["key"] for p in photos}
    ) != len(photos):
        raise ValueError("Photo registry is incomplete")
    bounds = np.asarray([budget["corners"](r) for r in records], dtype=float)
    sc = bpy.data.scenes.new("Siming photo views")
    bpy.context.window.scene = sc
    cam = bpy.data.objects.new("Survey", bpy.data.cameras.new("Survey"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.frame_start, sc.frame_end = 1, len(photos)
    sc.render.resolution_percentage = 100
    sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1
    report = {
        "scene": sc.name,
        "blender": bpy.app.version_string,
        "input_sha256": sources(SOURCE, VIEWS, BLOCKS, script),
        "registered_photos": len(photos),
        "scenes": len(registry),
        "records": len(records),
        "method": "Projected ENU AABB. No occlusion test. Each frame is an independent registered photo view, not a flight. Photo-matched estimates, not measured camera calibration.",
        "dimensions": "Original photo width and height in pixels. Game camera is east, up, south, then target in the same axes, vertical FOV in degrees, lighting preset.",
        "priority_method": "The tool promotes near-plane crossings to the full long edge. Rank by maximum long-edge fraction then count of candidate views. Separate non-crossing peaks exclude that override. Zero observations imply no sampled frustum overlap.",
        "step": 1,
        "shots": [],
    }
    priorities = [
        {
            "record": i,
            "id": r["id"],
            "name": r["name"],
            "views": 0,
            "near_crossings": 0,
            "max_fraction": 0,
            "peak_key": None,
            "non_crossing_fraction": 0,
            "non_crossing_key": None,
        }
        for i, r in enumerate(records)
    ]
    for frame, photo in enumerate(photos, 1):
        index = int(Path(photo["file"]).stem) - 1
        if photo["camera"] != registry[photo["scene"]][index]:
            raise ValueError(f"Unmatched camera for {photo['file']}")
        camera = project(sc, photo, frame)
        # Apply the same clip.w test as shot_budget.py to distinguish
        # conservative near-plane overrides from measured bounding box spans.
        dep = bpy.context.evaluated_depsgraph_get()
        w, h = photo["width"], photo["height"]
        matrix = (
            camera.calc_matrix_camera(dep, x=w, y=h)
            @ camera.matrix_world.normalized().inverted()
        )
        near = ((bounds @ np.asarray(matrix[3])) < camera.data.clip_start).any(axis=1)
        path = folder / "single-shot.json"
        # Each still has its own aspect and resolution, so no interpolation
        # or shared fixed film gate is appropriate across these exposures.
        budget["main"](
            [
                str(BLOCKS),
                str(path),
                "--scene",
                sc.name,
                "--range",
                str(frame),
                str(frame),
            ]
        )
        (shot,) = load(path)["shots"]
        path.unlink()
        shot.update(
            {k: photo[k] for k in ("key", "scene", "file", "width", "height", "camera")}
        )
        shot["clip_m"] = [round(camera.data.clip_start, 3), int(camera.data.clip_end)]
        for row in shot["ranked"]:
            i = row["record"]
            row["near_crossing"] = bool(near[i])
            frac = round(row["peak_px"] / max(w, h), 6)
            priority = priorities[i]
            priority["views"] += 1
            priority["near_crossings"] += int(near[i])
            if frac > priority["max_fraction"]:
                priority.update(max_fraction=frac, peak_key=photo["key"])
            if not near[i] and frac > priority["non_crossing_fraction"]:
                priority.update(
                    non_crossing_fraction=frac, non_crossing_key=photo["key"]
                )
        report["shots"].append(shot)
    report["priority"] = sorted(
        priorities, key=lambda p: (-p["max_fraction"], -p["views"], p["record"])
    )
    report["records_in_frusta"] = sum(p["views"] > 0 for p in priorities)
    report["near_crossing_pairs"] = sum(p["near_crossings"] for p in priorities)
    report["candidate_pairs"] = sum(p["views"] for p in priorities)
    save(folder / "shots.json", report)
    print(
        "PHOTO VIEWS",
        len(photos),
        "CANDIDATES",
        report["candidate_pairs"],
        "FOOTPRINTS",
        report["records_in_frusta"],
    )


if __name__ == "__main__":
    if not bpy.app.background or Path(bpy.data.filepath).resolve() != HERO:
        raise RuntimeError(
            "Run in background with models/hero.blend, as described above"
        )
    with TemporaryDirectory(dir=REPORTS) as temp:
        folder = Path(temp)
        motion(folder)
        shots(folder)
        for file in folder.glob("*.json"):
            file.replace(REPORTS / file.name)
