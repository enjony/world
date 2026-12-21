"""Render the two sculpture portraits from the saved masters without saving scenes.

Blender -b --factory-startup -t 4 --python-exit-code 1 -P source-code/blender/portraits.py
For framing tests append -- --proof --out /tmp/portraits
"""
import argparse
import sys
from math import cos, radians, sin
from pathlib import Path
from typing import NamedTuple

import bpy
from mathutils import Vector

MODELS = Path(__file__).resolve().parents[2] / "models"


class View(NamedTuple):
    target: tuple[float, float, float]  # metres in the saved scene
    azimuth: float  # degrees off the frontal axis
    height: float  # vertical span at the target, in metres
    exposure: float  # relative light output for bronze and granite
    skylight: float
    fill_watts: int


VIEWS = {
    "chen-jiageng": View((0.0, -0.063, 6.295), -15, 0.73, 1.0, 0.72, 84),
    "luxun": View((0.14, -0.073, 4.25), 17, 0.776, 0.46, 0.42, 61),
}


def window(scene, name, focus, offset, width, height, watts, color):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = width, height
    data.energy = watts
    data.color = color
    light = bpy.data.objects.new(name, data)
    scene.collection.objects.link(light)
    light.location = focus + Vector(offset)
    light.rotation_euler = (focus - light.location).to_track_quat("-Z", "Y").to_euler()


def sky(scene, energy):
    world = bpy.data.worlds.new("Portrait sky")
    scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    connect = world.node_tree.links.new
    background = nodes["Background"]
    coords = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 13
    noise.inputs["Detail"].default_value = 1.3
    noise.inputs["Roughness"].default_value = 0.42
    connect(coords.outputs["Generated"], noise.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.008, 0.018, 0.025, 1)
    ramp.color_ramp.elements[1].position = 0.79
    ramp.color_ramp.elements[1].color = (0.21, 0.295, 0.255, 1)
    connect(noise.outputs["Fac"], ramp.inputs["Fac"])
    # Sky illumination stays independent of the softly mottled background.
    path = nodes.new("ShaderNodeLightPath")
    mix = nodes.new("ShaderNodeMixRGB")
    mix.inputs[1].default_value = (0.61 * energy, 0.74 * energy, 0.92 * energy, 1)
    connect(path.outputs["Is Camera Ray"], mix.inputs[0])
    connect(ramp.outputs["Color"], mix.inputs[2])
    connect(mix.outputs[0], background.inputs["Color"])


def portrait(name, proof, out):
    bpy.ops.wm.open_mainfile(
        filepath=str(MODELS / (name + ".blend")), load_ui=False, use_scripts=False
    )
    scene = bpy.context.scene
    for obj in scene.objects:
        if obj.type == "LIGHT":
            obj.hide_render = True
    view = VIEWS[name]
    focus = Vector(view.target)
    angle = radians(view.azimuth)
    cam = scene.camera
    cam.data.type = "PERSP"
    cam.data.lens = 132
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 36
    cam.data.dof.use_dof = False
    distance = view.height * cam.data.lens / cam.data.sensor_height
    cam.location = focus + Vector((sin(angle), -cos(angle), 0.087)) * distance
    cam.rotation_euler = (focus - cam.location).to_track_quat("-Z", "Y").to_euler()
    # Illuminate the far cheek, retaining soft fill on the nearer eye.
    side = 1 if angle < 0 else -1
    power = view.exposure
    sky(scene, power * view.skylight)
    window(
        scene, "Daylight", focus, (side * 2.35, -1.60, 1.8),
        1.5, 2.0, 495 * power, (1, 0.89, 0.73),
    )
    window(
        scene, "Sky fill", focus, (-side * 2.2, -1.5, 0.35),
        3, 2.4, view.fill_watts * power, (0.74, 0.86, 1),
    )
    window(
        scene, "Edge", focus, (-side * 1.5, 1.5, 1.8),
        1.3, 2, 430 * power, (1, 0.95, 0.87),
    )
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0
    render = scene.render
    render.engine = "CYCLES"
    render.threads_mode = "FIXED"
    render.threads = 4
    render.resolution_x, render.resolution_y = 3072, 4096
    render.resolution_percentage = 20 if proof else 100
    render.film_transparent = False
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGB"
    render.image_settings.color_depth = "8"
    render.image_settings.compression = 25
    render.filepath = str(out / (name + ("-proof.png" if proof else "-face.png")))
    cycles = scene.cycles
    cycles.device = "CPU"
    cycles.samples = 5 if proof else 16
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = 0.06 if proof else 0.035
    cycles.adaptive_min_samples = 3 if proof else 6
    cycles.max_bounces = 3
    cycles.diffuse_bounces = 2
    cycles.glossy_bounces = 2
    cycles.use_denoising = True
    cycles.denoiser = "OPENIMAGEDENOISE"
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proof", action="store_true")
    parser.add_argument("--out", type=Path, default=MODELS)
    parser.add_argument("--model", choices=VIEWS)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    args.out.mkdir(parents=True, exist_ok=True)
    for model in [args.model] if args.model else VIEWS:
        portrait(model, args.proof, args.out.resolve())
