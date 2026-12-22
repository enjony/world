"""Regenerate the walk textures from attributed Poly Haven inputs.

Use --fetch only when filling a new local cache. All conversions are offline.
The output can be a separate directory for a byte-for-byte rebuild check.
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from urllib.request import urlopen

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DAY = "kloofendal_48d_partly_cloudy_puresky"
SURFACES = {
    "granite_tile_03": ("granite", 1.34, 88),
    "concrete_pavement": ("paving", 1.2, 91),
    "roof_tiles": ("tiles", 1.1, 89),
    "asphalt_04": ("tar", 1.46, 82),
    "japanese_camphor_bark": ("bark", 1.1, 83),
}


def inputs(cache, fetch):
    catalog = json.loads((ROOT / "data/survey/materials.json").read_text())
    cache.mkdir(parents=True, exist_ok=True)
    for item in catalog:
        for src in item["files"]:
            file = cache / src["file"]
            if file.exists():
                data = file.read_bytes()
            elif fetch:
                with urlopen(src["url"], timeout=120) as response:
                    data = response.read()
            else:
                raise FileNotFoundError(
                    f"Missing {file}. Use --fetch to download the pinned inputs."
                )
            if sha256(data).hexdigest() != src["sha256"]:
                raise ValueError(f"Changed input {file.name}. Review the source before rebuilding.")
            if not file.exists():
                file.write_bytes(data)


def surface_maps(cache, out):
    def pixels(name):
        with Image.open(cache / f"{name}-Diffuse-1k.jpg") as src:
            return np.array(src.convert("RGB"), dtype=np.float32)

    for name, (label, gain, quality) in SURFACES.items():
        colour = pixels(name)
        y = colour[..., 0] * 0.22 + colour[..., 1] * 0.68 + colour[..., 2] * 0.1
        high = y - cv2.GaussianBlur(y, (0, 0), 2)
        grey = 128 + (y - y.mean()) * gain + 0.5 * high
        image = Image.fromarray(np.clip(grey, 0, 255).astype(np.uint8))
        image.save(out / f"{label}.webp", quality=quality, method=6)
    grass = pixels("leafy_grass")
    grass = grass / grass.mean(axis=(0, 1)) * np.array([112, 137, 64])
    Image.fromarray(np.clip(grass, 0, 255).astype(np.uint8)).save(
        out / "meadow.webp", quality=87, method=6
    )


def sky(
    cache, out, name, label, source_rows, median_rows, exposure, saturation, quality, size=None
):
    # Crop the panorama above the horizon. All terrain in view belongs to
    # the reconstructed campus and its regional elevation model.
    hdr = cv2.imread(str(cache / name), cv2.IMREAD_UNCHANGED)[:source_rows, :, ::-1]
    radiance = hdr * exposure / np.median(hdr[:median_rows, :, 1])
    if label == "evening":
        radiance *= np.array([1.28, 0.94, 1.12])
    mapped = radiance * (2.51 * radiance + 0.03) / (radiance * (2.43 * radiance + 0.59) + 0.14)
    grey = mapped.mean(axis=2, keepdims=True)
    rgb = np.clip(grey + (mapped - grey) * saturation, 0, 1) ** 0.45455
    image = Image.fromarray((rgb * 255).astype(np.uint8))
    if size:
        image = image.resize(size, Image.Resampling.LANCZOS)
    image.save(out / f"{label}.webp", quality=quality, method=6)


def build(cache, out):
    out.mkdir(parents=True, exist_ok=True)
    surface_maps(cache, out)
    sky(cache, out, DAY + "-hdri-2k.hdr", "heavens", 540, 460, 0.37, 1.19, 91)
    sky(cache, out, DAY + "-hdri-8k.hdr", "heavens-hd", 2160, 1840, 0.392, 1.126, 90, (6144, 1620))
    sky(
        cache,
        out,
        "grasslands_sunset-hdri-4k.hdr",
        "evening",
        int(0.448 * 2048),
        int(0.39 * 2048),
        0.175,
        1.23,
        90,
        (3072, 688),
    )
    subprocess.run([sys.executable, Path(__file__).with_name("botany.py"), cache, out], check=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("cache", type=Path)
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--fetch", action="store_true")
    args = cli.parse_args()
    inputs(args.cache, args.fetch)
    build(args.cache, args.out)
    print("Rebuilt 12 WebP textures in", args.out)
