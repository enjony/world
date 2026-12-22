"""Read only verified lower-zoom survey tiles for modelling."""

from pathlib import Path
import json
from hashlib import sha256
import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
assets = root / "source-code/frontend-web-ux/src/assets"


def read_survey(cache):
    images = cache / "18"
    atlas = np.full((4096, 5120, 3), [219, 229, 234], np.uint8)
    inventory = json.loads((root / "data/survey/z18-sha256.json").read_text())
    for name, expected in inventory.items():
        x, y = map(int, name[:-4].split("-"))
        x = (x - 217318) * 256
        y = (y - 125624) * 256
        if sha256((images / name).read_bytes()).hexdigest() != expected:
            raise ValueError("Survey cache mismatch: " + name)
        atlas[y : y + 256, x : x + 256] = cv2.imread(str(images / name))
    return atlas
