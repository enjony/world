"""Offline paired reference QA. Python 3 with Pillow, numpy, scikit-image."""

import csv
import hashlib
import json
import statistics
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from skimage.metrics import structural_similarity

from photo_inventory import verify_inventory

root = Path(__file__).resolve().parent
catalog = json.loads((root / "sources.json").read_text())
registry = json.loads(
    (
        root.parent / "source-code/frontend-web-ux/src/pages/home/reference-views.json"
    ).read_text()
)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check(row, *, notes):
    real, game = root / row["file"], root / row["render"]
    assert digest(real) == row["sha256"]
    assert (
        real.stem == game.stem and real.parent.name == game.parent.name == row["scene"]
    )
    index = int(real.stem) - 1
    assert registry[row["scene"]][index] == row["camera"]
    with Image.open(real) as ref, Image.open(game) as screen:
        a = ImageOps.exif_transpose(ref).convert("RGB")
        b = screen.convert("RGB")
        assert abs((a.width / a.height) / (b.width / b.height) - 1) < 0.005, row["key"]
        scale = min(1, 512 / max(a.size))
        size = tuple(round(x * scale) for x in a.size)
        a, b = (np.asarray(im.resize(size, Image.Resampling.LANCZOS)) for im in (a, b))
        value = structural_similarity(a, b, channel_axis=-1, data_range=255)
    # An explicit human-readable visual finding is required. A numerical
    # correlation is never converted into a percentage of visual realism.
    review = notes[row["key"]]
    game_hash = digest(game)
    assert review["shot"] == game_hash, "Screenshot changed, re-inspect " + row["key"]
    return {
        **row,
        "ssim": round(float(value), 5),
        "target": "99%" if row["scene"] in ("鲁迅广场", "陈嘉庚铜像") else "90%",
        "renderSha256": game_hash,
        "result": review["result"],
        "note": review["note"],
    }


def write_reports(notes, destination):
    if not __debug__:
        raise RuntimeError("Run without -O to keep the integrity checks enabled")
    counts = Counter(r["scene"] for r in catalog)
    assert min(counts.values()) >= 3 and len(counts) == len(registry)
    verify_inventory(root, catalog)
    with ThreadPoolExecutor(max_workers=6) as ex:
        report = list(ex.map(partial(check, notes=notes), catalog))
    assert len({r["renderSha256"] for r in report}) == len(report)
    with open(destination / "review.csv", "w", encoding="utf-8-sig") as fp:
        keys = [
            "key",
            "scene",
            "file",
            "render",
            "ssim",
            "target",
            "result",
            "note",
            "renderSha256",
        ]
        w = csv.DictWriter(fp, fieldnames=keys, extrasaction="ignore")
        w.writeheader()
        w.writerows(report)
    (destination / "reviews.js").write_text(
        "window.reviews = "
        + json.dumps(report, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )
    values = [r["ssim"] for r in report]
    print(
        "scenes",
        len(counts),
        "shots",
        len(values),
        "per scene",
        min(counts.values()),
        max(counts.values()),
    )
    print(
        "SSIM range",
        min(values),
        max(values),
        "median",
        statistics.median(values),
        "mean",
        statistics.mean(values),
    )
    print("visual verdicts", dict(Counter(r["result"] for r in report)))


if __name__ == "__main__":
    write_reports(json.loads((root / "visual-review.json").read_text()), root)
