"""Read Mapzen Skadi one-arcsecond HGT cells (metres). Keep only broad upland relief."""

import gzip
import hashlib
from pathlib import Path

import numpy as np
from extract import EAST, NORTH

# https://s3.amazonaws.com/elevation-tiles-prod/skadi/N31/N31E120.hgt.gz etc.
CELLS = {
    "N31E120": "c845cf8900bfc54325020332f74237fee34a12d1a8e0b700788fb4cc31ddcf79",
    "N30E120": "039632d32f2365ca52edae7fac45381e087ce2cd5383a5f4dac8af189aca76d6",
    "N31E119": "8dc75765a0f227093a3ffe994642ea6cd37207fdff5fdb1cef33a155ec03cae3",
    "N30E119": "7b8ad54a693d1eb322dbe7cdb3e83bc008617376bd77bb2ec5880373f1ac3aaa",
}


class Relief:
    def __init__(self, path: Path):
        self.dem = np.zeros((7201, 7201), dtype=np.int16)
        for cell, digest in CELLS.items():
            raw = (path / f"{cell}.hgt.gz").read_bytes()
            if hashlib.sha256(raw).hexdigest() != digest:
                raise ValueError(f"Review elevation source {cell} before regenerating")
            x = (int(cell[4:]) - 119) * 3600
            z = (31 - int(cell[1:3])) * 3600
            self.dem[z : z + 3601, x : x + 3601] = np.frombuffer(
                gzip.decompress(raw), ">i2"
            ).reshape(3601, 3601)

    def grid(self, x, z, step=64, samples=33):
        """Cells share edge samples. Suppress high-rise artefacts on the eastern plain.

        The lowlands and detailed building forecourts share the game's zero datum.
        Smooth 5x5 across vegetation and isolated roof returns near mountain roads.
        """
        if x > -4096 or z > 39000 or z < -17500:
            return None
        xs = x + np.arange(samples) * step
        zs = z + np.arange(samples) * step
        i = ((1.63 + xs / EAST) * 3600).round().astype(int)
        j = ((0.685 + zs / NORTH) * 3600).round().astype(int)
        heights = np.zeros((samples, samples))
        for dx in range(-2, 3):
            for dz in range(-2, 3):
                heights += self.dem[(j + dz)[:, None], i + dx].clip(0, 380)
        h = heights / 25 - 15
        # Gradually blend the foothills into the plain. Retain the west shore,
        # island hills, Lion Mountain, Lingyan and the northern forest ridges.
        h *= np.clip((h - 4) / 17, 0, 1)
        h *= np.clip((-xs - 6700) / 1200, 0, 1)
        h *= np.clip((zs[:, None] + 15600) / 1100, 0, 1)
        h *= np.clip((36000 - zs[:, None]) / 1500, 0, 1)
        for cx, cz, radius in ((-8212, 2606, 182), (-11955, 6668, 180)):
            h *= np.clip((np.hypot(xs - cx, zs[:, None] - cz) - radius) / 160, 0, 1)
        return np.rint(h * 4).astype("<u2") if h.max() > 0.2 else None
