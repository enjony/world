"""Rebuild transparent branch clusters and palm blades from CC0 samples.

Input is the island_tree_01 leaves_diff and leaves_alpha 1k textures (see
data/survey/materials.json). No network, campus photos or cartographic pixels.
"""

from pathlib import Path
import sys
from PIL import Image, ImageDraw
import math
import random
import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt

folder = Path(sys.argv[1])
out = (
    Path(sys.argv[2])
    if len(sys.argv) > 2
    else Path(__file__).resolve().parents[1] / "frontend-web-ux/src/assets"
)
rng = random.Random(22911)


def open_map(kind):
    return Image.open(folder / ("island_tree_01-leaves_" + kind + "-1k.png"))


leaves = open_map("diff").convert("RGBA")
leaves.putalpha(open_map("alpha").convert("L"))
samples = []
for b in [
    (13, 5, 179, 418),
    (195, 4, 364, 414),
    (371, 5, 525, 365),
    (559, 14, 714, 383),
    (24, 633, 185, 996),
]:
    a = leaves.crop(b)
    samples.append(a.crop(a.getbbox()))


def texture(im, name, width):
    # Extend the colour of each leaf under transparent texels to keep mips dark.
    im = im.resize((width, width), Image.Resampling.LANCZOS)
    a = np.asarray(im)
    _, idx = distance_transform_edt(a[..., 3] < 64, return_indices=True)
    c = a[idx[0], idx[1], :3]
    Image.fromarray(np.dstack([c, a[..., 3]])).save(
        out / (name + ".webp"), method=6, quality=87, exact=True
    )


def spray(size, dense):
    surface = Image.new("RGBA", (size, size))
    draw = ImageDraw.Draw(surface)
    count = 26 if dense else 10
    pivot = size // 2
    branches = []
    for i in range(count):
        t = (i + 0.5) / count
        theta = i * math.pi * (3 - math.sqrt(5)) + 0.48 * rng.random()
        radius = (0.06 + 0.34 * math.sqrt(t)) * size
        end = (pivot + math.cos(theta) * radius, pivot + math.sin(theta) * radius)
        start = (pivot + rng.uniform(-0.07, 0.07) * size, pivot + rng.uniform(-0.07, 0.07) * size)
        mid = (start[0] * 0.59 + end[0] * 0.41, start[1] * 0.5 + end[1] * 0.5)
        draw.line(
            [(pivot, pivot), start, mid, end],
            (64, 49, 32, 255),
            round(size * (0.0026 if dense else 0.0042)),
        )
        for j in range(8 if dense else 6):
            phi = theta + (j % 2 - 0.5) * rng.uniform(1.15, 2.64)
            k = rng.uniform(0.41, 0.91)
            r = rng.uniform(0.059, 0.112) if dense else rng.uniform(0.107, 0.175)
            q = (
                end[0] * k + start[0] * (1 - k) + math.cos(phi) * r * size,
                end[1] * k + start[1] * (1 - k) + math.sin(phi) * r * size,
            )
            draw.line(
                [(end[0] * k + start[0] * (1 - k), end[1] * k + start[1] * (1 - k)), q],
                (87, 77, 39, 255),
                3,
            )
            branches.append((q, phi, r))
    for (x, y), phi, r in branches:
        N = rng.randint(12, 19) if dense else rng.randint(5, 9)
        for i in range(N):
            t = (i + 0.5) / N
            a = phi + (1 if i % 2 else -1) * rng.uniform(0.35, 1.76) + rng.gauss(0, 0.32)
            l = int((0.047 if dense else 0.113) * rng.uniform(0.71, 1.32) * size)
            w = int(l * rng.uniform(0.26, 0.59))
            p = rng.choice(samples).resize((w, l), Image.Resampling.BILINEAR)
            p = p.rotate(-90 - math.degrees(a), expand=True, resample=Image.Resampling.BILINEAR)
            light = rng.uniform(0.67, 1.48) * (0.72 + 0.28 * t)
            c = np.asarray(p) * np.array([0.92 * light, 1.15 * light, 0.79 * light, 1.0])
            p = Image.fromarray(np.clip(c, 0, 255).astype("uint8"))
            u = int(x + math.cos(a) * l * 0.29 - math.cos(phi) * t * size * r - p.width // 2)
            v = int(y + math.sin(a) * l * 0.29 - math.sin(phi) * t * size * r - p.height // 2)
            surface.alpha_composite(p, (u, v))
    return surface


def feather(size):
    # A pinned rachis, with alternating curved, drooping leaflets.
    image = np.zeros((size, size, 4), dtype=np.uint8)

    def draw(line, c, w):
        cv2.polylines(
            image,
            [np.asarray(line, np.int32)],
            False,
            tuple(int(k) for k in c) + (255,),
            w,
            cv2.LINE_AA,
        )

    def chord(t):
        return (size * (0.5 + 0.017 * math.sin(5 * t)), size * (1 - 0.864 * t))

    for sign in (-1, 1):
        for i in range(91):
            t = 0.05 + (i + 0.5 * rng.random()) * 0.943 / 91
            x, y = chord(t)
            blade = (
                math.sin(math.pi * (0.08 + t * 0.92)) ** 0.52
                * (1 - 0.49 * t)
                * rng.uniform(0.77, 1.05)
            )
            length = blade * size * 0.565
            dx = sign * length
            dy = -length * rng.uniform(0.24, 0.57) - size * 0.129 * t * t
            bend = length * rng.uniform(0.06, 0.18)
            thickness = size * rng.uniform(0.006, 0.013) * (1 - t * 0.43)
            colour = np.array([99, 136, 48]) * rng.uniform(0.54, 1.42)
            verts = []
            for k in range(11):
                s = k * 0.1
                verts.append(
                    (x + dx * (s + 0.044 * math.sin(math.pi * s)), y + dy * s + bend * s * s)
                )
            for j in range(10):
                w = max(1, round(thickness * (1 - (j / 10) ** 3)))
                draw(verts[j : j + 2], colour * (0.69 + 0.043 * j), w)
                draw(
                    [(p[0], p[1] - 0.27 * w) for p in verts[j : j + 2]],
                    colour * (1.01 + 0.031 * j),
                    max(1, w // 4),
                )
    for i in range(200):
        draw(
            [chord(i / 200), chord((i + 1) / 200)],
            [112, 133, 66],
            round(size * 0.014 * (1 - i * 0.0046)),
        )
    return Image.fromarray(image)


texture(spray(1600, True), "bough", 768)
texture(spray(1200, False), "leaf", 512)
texture(feather(2048), "palm", 1024)
