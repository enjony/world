"""Compare the 398 official max-zoom samples to independent WebGL captures.

The acceptance gate is evaluated on unmodified RGB, including background.
Luma SSIM, edge alignment and building colour diagnostics are reported
separately. No image registration, masks or smoothing in the gate.
"""

import argparse
import json
import math
from pathlib import Path
import cv2
import numpy as np
from reference import GRID, TILES, address, collect
from geometry_scores import Buildings
from grid_report import write_review

cv2.setNumThreads(1)
edge = GRID["tileSize"]


def ssim(a, b):
    a = a.astype(np.float32)
    b = b.astype(np.float32)

    def mean(x):
        return cv2.GaussianBlur(x, (11, 11), 1.5)[5:-5, 5:-5]

    x = mean(a)
    y = mean(b)
    vx, vy = mean(a * a) - x * x, mean(b * b) - y * y
    cov = mean(a * b) - x * y
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    return float(
        np.mean(((2 * x * y + c1) * (2 * cov + c2)) / ((x * x + y * y + c1) * (vx + vy + c2)))
    )


def edges(a, b):
    # Structural outlines. Count both missing edges and invented ones.
    def detect(x):
        return cv2.Canny(cv2.GaussianBlur(x, (5, 5), 1.05), 64, 136, L2gradient=True)

    e, f = detect(a), detect(b)
    if not e.any() and not f.any():
        return None
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))

    def hit(x, y):
        return np.sum((x > 0) & (cv2.dilate(y, kernel) > 0)) / max(1, np.count_nonzero(x))

    precision, recall = hit(f, e), hit(e, f)
    return float(2 * precision * recall / max(precision + recall, 1e-10))


def compare(ref, render):
    if ref.shape != render.shape or ref.shape != (edge, edge, 3):
        raise ValueError("Missing or mis-sized render")
    a, b = [cv2.cvtColor(c, cv2.COLOR_BGR2GRAY) for c in (ref, render)]
    delta = np.abs(ref.astype(np.int16) - render)
    # Signed subtraction is important even for visually dark reference tiles.
    score = 1 - float(delta.mean()) / 255
    return dict(score=score, lumaSSIM=ssim(a, b), edgeF1=edges(a, b))


def read(file, shape):
    a = cv2.imread(str(file), cv2.IMREAD_UNCHANGED)
    if a is None or a.shape[:2] != shape or a.dtype != np.uint8:
        raise ValueError("Invalid input " + str(file))
    if a.ndim == 3 and a.shape[2] == 4:
        if not np.all(a[..., 3] == 255):
            raise ValueError("Unexpected transparency " + str(file))
        a = a[:, :, :3]
    if a.ndim != 3 or a.shape[2] != 3:
        raise ValueError("Unexpected channels " + str(file))
    return a


def audit(cache, out, threshold, wing_threshold=None):
    if not math.isfinite(threshold) or not 0 <= threshold <= 1:
        raise ValueError("Threshold must be a fraction in [0,1]")
    if wing_threshold is not None and not 0 <= wing_threshold <= 1:
        raise ValueError("Wing threshold must be a fraction in [0,1]")
    if len(TILES) != 398 or len(set(TILES)) != len(TILES):
        raise ValueError("Check the pinned sample set before scoring")
    hashes = collect(cache, 19)
    report = json.loads((out / "capture.json").read_text())
    if (
        report["size"] != edge
        or report["zoom"] != 19
        or report["scale"] != 1
        or report["time"] != 0
        or report["dusk"] != 0
    ):
        raise ValueError("Unexpected level")
    metrics = Buildings(report["wings"])
    rows = []
    found = set()
    targets = set(TILES)
    preview = np.full((28 * edge, 33 * edge, 3), (219, 229, 234), np.uint8)
    delta = np.zeros_like(preview)
    for batch in report["batches"]:
        w, h = batch["columns"], batch["rows"]
        left, top = batch["x"], batch["y"]
        if batch["file"] != f"{left}-{top}.png" or batch["triangles"] < 1000:
            raise ValueError("Wrong frame name or missing scene")
        img = read(out / "frames" / batch["file"], (h * edge, w * edge))
        ownership = read(out / "owners" / batch["file"], (h * edge, w * edge))
        if batch["frame"] != {"u": edge * (left + w / 2), "v": edge * (top + h / 2), "scale": 1}:
            raise ValueError("Shifted camera")
        for u in range(w):
            for v in range(h):
                x, y = left + u, top + v
                if (x, y) not in targets:
                    continue
                if (x, y) in found:
                    raise ValueError("Repeated frame region")
                found.add((x, y))
                tile = img[v * edge : (v + 1) * edge, u * edge : (u + 1) * edge]
                i, j = address(x, y)
                name = f"{i}-{j}.png"
                if name not in hashes:
                    raise ValueError("No reference")
                ref = read(cache / "19" / name, (edge, edge))
                row = dict(column=x, row=y, tile=name, **compare(ref, tile))
                ids = ownership[v * edge : (v + 1) * edge, u * edge : (u + 1) * edge]
                details = metrics.observe(name, ids, ref, tile)
                if details:
                    row.update(details)
                rows.append(row)
                box = np.s_[y * edge : (y + 1) * edge, x * edge : (x + 1) * edge]
                preview[box] = tile
                delta[box] = cv2.absdiff(ref, tile)
    if found != targets:
        raise ValueError(f"Missing {targets - found}")
    rows.sort(key=lambda a: (a["score"], a["row"], a["column"]))
    passed = sum(r["score"] >= threshold for r in rows)
    summary = dict(
        gridVersion=GRID["gridVersion"],
        metric=GRID["metric"],
        threshold=threshold,
        passed=passed,
        cells=len(rows),
        minimum=rows[0]["score"],
    )
    for name in ("score", "lumaSSIM", "edgeF1"):
        a = [r[name] for r in rows if r[name] is not None]
        summary[name] = (
            dict(count=len(a), mean=float(np.mean(a)), median=float(np.median(a))) if a else None
        )
    summary["geometry"], wings = metrics.summary(
        threshold if wing_threshold is None else wing_threshold
    )
    (out / "scores.json").write_text(
        json.dumps(dict(summary=summary, cells=rows, wings=wings), indent=2, ensure_ascii=False)
        + "\n"
    )
    print(json.dumps(summary, indent=2))
    for r in rows[:12]:
        print(
            f"({r['column']:2d}, {r['row']:2d}) {100 * r['score']:.3f}%  SSIM {r['lumaSSIM']:.3f}"
        )
    cv2.imwrite(str(out / "render.png"), preview, [cv2.IMWRITE_PNG_COMPRESSION, 2])
    cv2.imwrite(str(out / "error.png"), delta, [cv2.IMWRITE_PNG_COMPRESSION, 2])
    worst = []
    for r in rows[:24]:
        x, y = r["column"], r["row"]
        box = np.s_[y * edge : (y + 1) * edge, x * edge : (x + 1) * edge]
        ref = read(cache / "19" / r["tile"], (edge, edge))
        pair = np.hstack((ref, preview[box]))
        pair = cv2.copyMakeBorder(pair, 22, 0, 0, 0, cv2.BORDER_CONSTANT, value=(46, 46, 46))
        cv2.putText(
            pair,
            f"({x},{y})  {100 * r['score']:.2f}%   official / rendered",
            (10, 16),
            0,
            0.48,
            (240, 240, 240),
            1,
            cv2.LINE_AA,
        )
        worst.append(pair)
    cv2.imwrite(
        str(out / "review.jpg"),
        np.vstack([np.hstack(worst[i : i + 3]) for i in range(0, 24, 3)]),
        [cv2.IMWRITE_JPEG_QUALITY, 95],
    )
    write_review(cache, out, report, summary, rows, wings)
    return passed == len(rows) and (
        wing_threshold is None or summary["geometry"]["byWing"]["passed"] == len(wings)
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("cache", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--threshold", type=float, default=GRID["threshold"])
    cli.add_argument(
        "--wing-threshold",
        type=float,
        help="Optionally require every visible wing to pass this separate threshold",
    )
    args = cli.parse_args()
    raise SystemExit(
        0 if audit(args.cache, args.output, args.threshold, args.wing_threshold) else 1
    )
