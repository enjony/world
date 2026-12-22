"""Measure cladding in the local coordinate system of Sculta components.

White, deep openings, bronze windows, tile and masonry swatches are defined
once for the campus. A label describes an area on a specific mesh, not a
position on the map. Unknown back faces keep their construction material.
The only source in this step is the pinned level 18 survey.
"""

from pathlib import Path
import json
import sys
from runs import encode
import numpy as np
import cv2
from scipy.spatial import cKDTree
from survey_cache import read_survey, assets


def classify(cache):
    atlas = read_survey(cache)
    # Separate adjacent masonry, window and trim before assigning a shared
    # finish. The downsampled illustration blends them at narrow openings.
    mean = cv2.GaussianBlur(atlas, (5, 5), 0.68)
    atlas = cv2.addWeighted(atlas, 1.47, mean, -0.47, 0)
    folder = cache / "part-survey"
    info = json.loads((folder / "panels.json").read_text())
    count, side = info["count"], info["side"]
    swatches = np.array([[c >> 16, c >> 8 & 255, c & 255] for c in info["swatches"][1:]])
    if len(swatches) >= 64 or side % 2 or count >= 1 << 24:
        raise ValueError("Unsupported survey format")
    samples = np.zeros(count, np.int32)
    sums = np.zeros((count, 3), np.float32)
    # Physical panels are often narrower than a single sample. Supersample
    # their visibility as well as the observed material. Use the same weight
    # for each view and map the ray back to its location at survey scale.
    for region in info["regions"]:
        for view, (dx, dy) in enumerate(info["offsets"]):
            col, row = map(int, region.split("-"))
            frame = cv2.imread(str(folder / f"{region}-{view}.png"), cv2.IMREAD_COLOR)
            if frame.shape != (side, side, 3):
                raise ValueError("Mismatched viewport")
            b, g, r = cv2.split(frame.astype(np.int32))
            address = r + (g << 8) + (b << 16)
            if address.max() >= count:
                raise ValueError("Invalid component, check smoothing and panel count")
            y, x = np.nonzero(address)
            idx = address[y, x]
            # Half-pixel alignment to the coarser measurement. Average the
            # observations for the same physical panel before classification.
            sx = (x.astype(np.float32) + col * side + dx) / 2 - 0.25
            sy = (y.astype(np.float32) + row * side + dy) / 2 - 0.25
            colors = np.empty((len(idx), 3), np.uint8)
            for start in range(0, len(idx), 16000):
                part = slice(start, start + 16000)
                colors[part] = cv2.remap(atlas, sx[part], sy[part], cv2.INTER_CUBIC).reshape(-1, 3)[
                    :, ::-1
                ]
            np.add.at(samples, idx, 1)
            np.add.at(sums, idx, colors)
    used = np.flatnonzero(samples)
    rgb = sums[used] / samples[used, None]
    labels = np.zeros(count, np.uint8)
    labels[used] = cKDTree(swatches).query(rgb)[1] + 1
    if len(used) < 100000:
        raise ValueError("Not enough surveyed components")
    print(len(used), "visible surface cells of", count, "panels")
    print(dict(zip(info["finishNames"], np.bincount(labels).tolist())))
    (assets / "finishes.bin").write_bytes(encode(labels, 6))


if __name__ == "__main__":
    classify(Path(sys.argv[1]))
