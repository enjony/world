"""Build the source survey read by Vite. See not-code/region.md for format and provenance.

python3.13 -B source-code/sculta/region/pack.py WORK_DIR --prepared SCULTA_DIR/city.json
"""

from collections import defaultdict
import json
import math
from pathlib import Path
from struct import pack
import argparse

import numpy as np
import shapely as geo
from shapely.geometry import LineString, Polygon, Point

from geometry import collect, Feature, infill, parts
from relief import Relief

SIZE = 2048
SCALE = 4  # quarter metres


def unsigned(out, n):
    while n >= 128:
        out.append(128 | (int(n) & 127))
        n >>= 7
    out.append(int(n))


def delta(out, value):
    unsigned(out, value * 2 if value >= 0 else -value * 2 - 1)


def line(out, coords, origin, coarse, closed, fine=False):
    scale = 1 / 4 if coarse else 1000 if fine else SCALE
    pts = []
    for x, z in coords:
        q = round(x * scale), round(z * scale)
        if not pts or pts[-1] != q:
            pts.append(q)
    if closed and len(pts) and pts[0] == pts[-1]:
        pts.pop()
    if len(pts) < (3 if closed else 2):
        return False
    unsigned(out, len(pts))
    u, v = round(origin[0] * scale), round(origin[1] * scale)
    for x, z in pts:
        delta(out, x - u)
        delta(out, z - v)
        u, v = x, z
    return True


def fine_resolution(polygon):
    """Preserve small courtyard rings and gaps narrowed by quantisation."""

    def snapped(ring):
        return [(round(u * SCALE), round(v * SCALE)) for u, v in ring.coords]

    return not Polygon(snapped(polygon.exterior), [snapped(h) for h in polygon.interiors]).is_valid


def encode(features, lots=(), heights=None, origin=(0, 0), coarse=False):
    records = bytearray()
    labels = {}
    count = 0
    for f, g in features:
        line_kind = 16 <= f.kind < 30 or f.kind >= 64
        if not isinstance(g, LineString if line_kind else Polygon):
            continue
        buf = bytearray()
        # 0x80 is the local millimetre flag on polygons. The survey stays
        # in quarter metres everywhere this preserves the original topology.
        fine = 30 <= f.kind < 64 and fine_resolution(g)
        if line_kind:
            if f.kind >= 64:
                # Distance along the unsplit span preserves grade at tile seams.
                unsigned(buf, round(f.geom.project(Point(g.coords[0])) * 4))
                unsigned(buf, round(f.geom.length * 4))
            if not line(buf, g.coords, origin, coarse, False):
                continue
        else:
            holes = bytearray()
            n = sum(line(holes, hole.coords, origin, coarse, True, fine) for hole in g.interiors)
            if 30 <= f.kind < 64:
                assert n == len(g.interiors)
            unsigned(buf, n)
            if not line(buf, g.exterior.coords, origin, coarse, True, fine):
                continue
            buf.extend(holes)
        records.append(f.kind | (128 if fine else 0))
        unsigned(records, f.value)
        unsigned(records, labels.setdefault(f.label, len(labels) + 1) if f.label else 0)
        records.extend(buf)
        count += 1
    data = bytearray(b"SZ\x01")
    data.append(2 if coarse else 1 if heights is not None else 0)
    if heights is not None:
        for row in heights:
            prev = 0
            for sample in row:
                delta(data, int(sample) - prev)
                prev = int(sample)
    unsigned(data, len(labels))
    for label in labels:
        raw = label.encode()
        unsigned(data, len(raw))
        data.extend(raw)
    unsigned(data, count)
    data.extend(records)
    unsigned(data, len(lots))
    for x, z, bearing, width, depth, height, kind in lots:
        data.extend(
            pack("<HHBBBBB", x - origin[0], z - origin[1], bearing, width, depth, height, kind)
        )
    return data


def overview(features):
    """Separate uncluttered print scale, no need to load individual building cells."""
    borders = geo.coverage_simplify([f.geom for f in features[:6]], tolerance=32)
    assert geo.coverage_is_valid(borders)
    records = [(features[i], g) for i, g in enumerate(borders)]
    # Merge road segments across junctions of degree two, keeping the primary network.
    routes = defaultdict(list)
    for f in features[6:]:
        k, g = f.kind % 64, f.geom
        if 24 <= k <= 26 or k == 16:
            routes[k].append(g)
        elif k == 1 and g.area > 14000 or k in (2, 3, 4, 5, 6, 7, 8) and g.area > 56000:
            poly = Polygon(g.exterior, [r for r in g.interiors if Polygon(r).area > 10000])
            if poly.is_valid:
                records.append(
                    (Feature(k, 0, f.label if g.area > 3e6 else "", g), poly.simplify(19))
                )
    for key, lines in sorted(routes.items()):
        combined = geo.line_merge(geo.multilinestrings(lines))
        for g in parts(combined):
            if g.length >= 35:
                records.append((Feature(key, 0, "", g), g.simplify(18)))
    return encode(records, coarse=True)


def key(x, z):
    return (math.floor((z + 1024) / SIZE) + 16) * 64 + math.floor((x + 1024) / SIZE) + 36


def morton(slot):
    # Nearby cells share a chunk through the build adapter.
    x, z = slot % 64, slot // 64
    return sum((((x >> i) & 1) + 2 * ((z >> i) & 1)) << (2 * i) for i in range(6))


def tiles(features, extra, hills, dest):
    index = geo.STRtree([f.geom for f in features])
    lots = defaultdict(list)
    for e in extra:
        lots[key(*e[:2])].append(e)
    sizes = []
    records = []
    for ix in range(-34, 14):
        for iz in range(-13, 31):
            x, z = ix * SIZE - 1024, iz * SIZE - 1024
            slot = key(x, z)
            box = geo.box(x, z, x + SIZE, z + SIZE)
            ids = index.query(box, predicate="intersects")
            if not any(i < 6 for i in ids):
                continue
            records.append((slot, x, z, box, sorted(ids)))
    for slot, x, z, box, ids in sorted(records, key=lambda r: morton(r[0])):
        geo.prepare(box)
        cell = []
        for i in ids:
            f = features[i]
            if 30 <= f.kind < 64:
                if key(*f.geom.centroid.coords[0]) == slot:
                    cell.append((f, f.geom))
            elif box.covers(f.geom):
                cell.append((f, f.geom))
            else:
                for g in parts(f.geom.intersection(box)):
                    cell.append((f, g))
        raw = encode(cell, lots[slot], hills.grid(x, z), (x, z))
        sizes.append(len(raw))
        dest.write(pack("<HI", slot, len(raw)))
        dest.write(raw)
    print(
        "Cells",
        len(sizes),
        "bytes",
        sum(sizes),
        "max",
        max(sizes),
        "percentiles",
        np.percentile(sizes, [50, 75, 90, 99]),
        flush=True,
    )
    assert set(lots) <= {r[0] for r in records}


def report(districts, features, extra):
    buildings = geo.centroid([f.geom for f in features if 30 <= f.kind < 64])
    lots = geo.points([(e[0], e[1]) for e in extra])
    roads = np.array([f.geom for f in features if 20 <= f.kind % 64 <= 25])
    water = np.array([f.geom for f in features if f.kind == 1])
    data = []
    for ident, osm, name, g in districts:
        geo.prepare(g)
        segments = roads[geo.intersects(g, roads)]
        ponds = water[geo.intersects(g, water)]
        data.append(
            dict(
                id=ident,
                relation=osm,
                name=name,
                areaKm2=round(g.area / 1e6, 3),
                roadsKm=round(sum(geo.length(geo.intersection(segments, g))) / 1000, 2),
                mapped=int(geo.contains(g, buildings).sum()),
                estimated=int(geo.contains(g, lots).sum()),
                waterKm2=round(geo.union_all(geo.intersection(ponds, g)).area / 1e6, 2),
            )
        )
    return data


def main(work, prepared, dest):
    dest.mkdir(exist_ok=True)
    districts, features = collect(work, prepared)
    atlas = overview(features)
    (dest / "overview.suz").write_bytes(atlas)
    print("Overview", len(atlas), flush=True)
    extra = infill(features)
    data = report(districts, features, extra)
    print(json.dumps(data, ensure_ascii=False, indent=2), flush=True)
    (dest / "coverage.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    with (dest / "blocks.suz").open("wb") as out:
        tiles(features, extra, Relief(work / "hgt"), out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    parser.add_argument("--prepared", type=Path, required=True)
    parser.add_argument("--dest", type=Path, default=Path("data/survey/region"))
    options = parser.parse_args()
    main(options.work, options.prepared, options.dest)
