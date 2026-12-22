"""Recreate the independent official survey in a private, local cache."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import time
from urllib.request import urlopen
from PIL import Image

SURVEY = Path(__file__).resolve().parents[3] / "data" / "survey"
GRID = json.loads((SURVEY / "grid.json").read_text())
TILES = [(x, y) for y, a, b in GRID["rows"] for x in range(a, b + 1)]


def address(x, y, level=19):
    divisor = 2 ** (GRID["zoom"] - level)
    u, v = GRID["origin"]
    return (u + x) // divisor, (v + y) // divisor


def collect(cache, level):
    keys = sorted({address(x, y, level) for x, y in TILES})
    folder = cache / str(level)
    folder.mkdir(parents=True, exist_ok=True)
    manifest = SURVEY / f"z{level}-sha256.json"
    expected = json.loads(manifest.read_text())
    if not expected or set(expected) != {f"{x}-{y}.png" for x, y in keys}:
        raise ValueError("Missing or inconsistent pinned survey manifest")

    def read(key):
        x, y = key
        name = f"{x}-{y}.png"
        path = folder / name
        if path.exists():
            data = path.read_bytes()
        else:
            url = f"https://map.xmu.edu.cn/map?lyrs=last&x={x}&y={y}&z={level}"
            with urlopen(url, timeout=25) as stream:
                data = stream.read()
            time.sleep(0.22)
        im = Image.open(BytesIO(data))
        im.load()
        if im.format != "PNG" or im.size != (256, 256):
            raise ValueError(f"Invalid map tile {name}")
        digest = sha256(data).hexdigest()
        if expected.get(name) != digest:
            raise ValueError(f"Reference changed at {name}. Inspect before revising survey.")
        if not path.exists():
            path.write_bytes(data)
        return name, digest

    hashes = {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for name, checksum in pool.map(read, keys):
            hashes[name] = checksum
            if len(hashes) % 25 == 0:
                print(f"z{level} {len(hashes)}/{len(keys)}", flush=True)
    if hashes != expected:
        raise ValueError("Grid is inconsistent with the pinned survey")
    return hashes


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("cache", type=Path)
    cli.add_argument("--level", type=int, choices=[18, 19], default=19)
    args = cli.parse_args()
    data = collect(args.cache, args.level)
    dest = args.cache / f"z{args.level}-sha256.json"
    dest.write_text(json.dumps(data, indent=2) + "\n")
    print(f"{len(data)} valid tiles. Checksum inventory written to {dest}")
