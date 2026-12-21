"""Publish the final regular grid and audit all input polylines against it."""

import base64
import csv
import json
import sys
import numpy as np
from fit import sample_path
from survey import SITES, DATA, X0, Z0, STEP, COLS, ROWS, ROADS, TAGS, TUNNEL, PONDS, HAIYUN, TRACK

OUTPUT = DATA / "terrain"


def height(y, x, z):
    u = (np.asarray(x) - X0) / STEP
    v = (np.asarray(z) - Z0) / STEP
    i, j = u.astype(int), v.astype(int)
    u -= i
    v -= j
    h = np.where(
        u + v <= 1,
        y[j, i] * (1 - u - v) + u * y[j, i + 1] + v * y[j + 1, i],
        y[j + 1, i + 1] * (u + v - 1) + y[j, i + 1] * (1 - v) + y[j + 1, i] * (1 - u),
    )
    opening = (((x >= -200) & (x <= -198.3999)) | ((x >= 805.3999) & (x <= 808))) & (
        np.abs(z + 116.9 + (x + 198.4) * 69.4 / 1003.8) < 4.1
    )
    return np.where(opening, TUNNEL, h)


def encode(terrain):
    # Mixed second differences leave long zero runs on planar lots.
    h = np.rint(terrain * 100).astype(np.int32)
    d = np.diff(np.diff(h, axis=1, prepend=0), axis=0, prepend=0).ravel()
    stream = bytearray()

    def varint(v):
        while v >= 128:
            stream.append(128 | (v & 127))
            v >>= 7
        stream.append(v)

    run = 0
    for val in d.tolist():
        if val == 0:
            run += 1
            continue
        if run:
            stream.append(0)
            varint(run - 1)
            run = 0
        varint((val << 1) ^ (val >> 31))
    if run:
        stream.append(0)
        varint(run - 1)
    return base64.b64encode(stream).decode("ascii")


def publish(y):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    assert y.shape == (ROWS + 1, COLS + 1) and np.isfinite(y).all()
    stairs = [i for i, w, b, p in ROADS if TAGS.get(str(i), {}).get("highway") == "steps"]
    config = dict(
        grid=dict(x=X0, z=Z0, step=STEP, cols=COLS, rows=ROWS),
        tunnel=TUNNEL,
        water=PONDS,
        stand=TRACK,
        steps=stairs,
        levels=HAIYUN,
    )
    (OUTPUT / "ground.json").write_text(json.dumps({**config, "cm": encode(y)}, indent=2) + "\n")
    # Bridge decks and tunnel bores have their own surface, independent of the ground.
    with (OUTPUT / "profiles.csv").open("w") as f:
        doc = csv.writer(f, lineterminator="\n")
        doc.writerow(
            (
                "part",
                "id",
                "name",
                "type",
                "width_m",
                "distance_m",
                "start_m",
                "finish_m",
                "min_m",
                "max_m",
                "rise_m",
                "fall_m",
                "max_grade_percent",
            )
        )
        for ix, (id, width, bridge, p) in enumerate(ROADS):
            x, z, s = sample_path(p, 0.5)
            tags = TAGS.get(str(id), {})
            kind = tags.get("highway", "local link")
            arr = height(y, x, z)
            if id == 151338217:
                arr[:] = TUNNEL
                kind = "tunnel"
            if id == 152575078:
                kind = "upper tunnel"
            if bridge:
                # Reference the separate deck design, not the bathymetry below.
                lookout = id in (488970153, 488970155, 1178645233)
                kind = "footbridge" if lookout or id in (308027982, 300926349) else "viaduct"
                if id == 308027982:
                    # Continuous stringer grade, excluding vertical riser faces.
                    bridge = SITES["baicheng"]
                    rise = np.asarray(bridge["fraction"])
                    s = np.linspace(0, bridge["length"], len(rise))
                    base = np.where(s < s[-1] / 2, arr[0], arr[-1]) + bridge["paving"]
                    arr = base + (bridge["crest"] - base) * rise
                else:
                    arr[:] = 11.2 if id == 300926349 else 3.8 if lookout else 14.2
            diff = np.diff(arr)
            max_grade = np.max(np.abs(diff) / np.maximum(1e-5, np.diff(s))) * 100
            stats = [
                s[-1],
                arr[0],
                arr[-1],
                arr.min(),
                arr.max(),
                np.maximum(diff, 0).sum(),
                -np.minimum(diff, 0).sum(),
                max_grade,
            ]
            doc.writerow(
                [ix, id, tags.get("name", ""), kind, width, *[round(float(v), 2) for v in stats]]
            )
    print("terrain", y.shape, "encoded size", (OUTPUT / "ground.json").stat().st_size)


if __name__ == "__main__":
    publish(np.load(sys.argv[1])["y"])
