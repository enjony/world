"""Sample the regional skyline. This grid never sets campus travel heights.

Usage: python source-code/sculta/relief.py <directory containing the two HGT files>
"""

import argparse
import gzip
import hashlib
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

# Mapzen Terrain Tiles, Skadi. SRTM/GMTED2010 courtesy of USGS, ETOPO1 NOAA.
FILES = {
    "N24E117.hgt.gz": "bc0dbe4058e485036db20879019d5e5dc1705d234dc88168858e0800345a3ae3",
    "N24E118.hgt.gz": "da8b9d3715046b5158a47075a7212cce45c4b7c788262d78a535519d8b522daa",
}
ROOT = Path(__file__).resolve().parents[2]


def read(file, checksum):
    data = file.read_bytes()
    if hashlib.sha256(data).hexdigest() != checksum:
        raise ValueError(f"Changed elevation file {file}")
    return np.frombuffer(gzip.decompress(data), dtype=">i2").reshape((3601, 3601))


def region(directory):
    a, b = [read(directory / file, checksum) for file, checksum in FILES.items()]
    # HGT tiles share their last post. Keep only the crop near the game.
    sample = np.hstack((a[2040:2480, -97:-1], b[2040:2480, :390])).astype(np.float32)
    if np.min(sample) < -1000:
        raise ValueError("Regional elevation contains voids")
    # Approximate fit to the mountain saddle and coastal plain. The illustrated
    # library axis runs east-west. This is not a surveyed geographic transform.
    x, z = np.meshgrid(np.arange(-125, 126) * 48, np.arange(-125, 126) * 48)
    lat = 24.370 + x / 110757
    lon = 118.043 + z / 101473
    r = (25 - lat) * 3600 - 2040
    c = (lon - 118) * 3600 + 96
    if r.min() < 0 or c.min() < 0 or r.max() > sample.shape[0] - 1 or c.max() > sample.shape[1] - 1:
        raise ValueError("Outside HGT crop")
    h = map_coordinates(gaussian_filter(sample, 0.68), [r, c], order=1)
    # Keep the coastal transition and lowlands in metre steps. Use three
    # metres per code above 64 m. Code zero is regional water.
    codes = np.where(h <= 0.5, 0, np.where(h > 64, 64 + (h - 64) / 3, h))
    if codes.max() > 255:
        raise ValueError("Elevation cannot be represented in one byte")
    return np.rint(codes).astype(np.uint8)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("cache", type=Path)
    grid = region(args.parse_args().cache)
    path = ROOT / "source-code/frontend-web-ux/src/assets/relief.bin"
    grid.tofile(path)
    print(path.name, grid.shape, grid.nbytes, hashlib.sha256(grid).hexdigest())
