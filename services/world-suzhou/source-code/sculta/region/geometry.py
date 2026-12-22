"""Clip to the union before creating the shared ground and sky layers.

The six level-6 boundaries meet along shared edges. Keep Taihu's islands and
lakes with holes. Any filler is tagged separately from mapped building stock.
"""

from collections import Counter
from dataclasses import dataclass
import json
import math
import sqlite3

import numpy as np
import shapely as geo
from shapely.geometry import Polygon

from extract import DISTRICTS


@dataclass
class Feature:
    kind: int
    value: int
    label: str
    geom: object


def parts(g):
    if g.is_empty:
        return
    if g.geom_type in ("Polygon", "LineString"):
        yield g
    elif hasattr(g, "geoms"):
        for item in g.geoms:
            yield from parts(item)


def layers(db, layer, territory):
    records = db.execute(
        "SELECT id,kind,a,b,name,geom FROM features WHERE layer=? ORDER BY id", (layer,)
    ).fetchall()
    geometries = geo.from_wkb([row[-1] for row in records])
    keep = geo.intersects(territory, geometries)
    mask = ~geo.covers(territory, geometries) & keep
    # Only clip features that cross the exterior boundary. In particular,
    # retain road centrelines and building shapes spanning two districts.
    geometries[mask] = geo.intersection(geometries[mask], territory)
    for i in np.flatnonzero(keep):
        for piece in parts(geometries[i]):
            yield (*records[i][:-1], piece)


def boundaries(db):
    rows = {
        abs(i): (label, geo.from_wkb(data))
        for i, label, data in db.execute(
            "SELECT id, name, geom FROM features WHERE layer='district'"
        )
    }
    result = []
    for code, relation in DISTRICTS.items():
        name, g = rows[relation]
        assert g.is_valid and len(g.geoms) == 1 and not g.geoms[0].interiors
        result.append((code, relation, name, g.geoms[0]))
    return result


def structure(kind, g, levels, height, ident, old):
    if kind in ("industrial", "manufacture", "warehouse", "hangar", "factory"):
        style = 33
    elif kind in ("commercial", "office", "hotel", "retail", "shopping_mall", "mall"):
        style = 32
    elif kind in ("school", "university", "hospital", "civic", "public", "train_station"):
        style = 35
    elif old or kind in ("pagoda", "temple", "shrine", "historical", "historic"):
        style = 30
    elif g.area < 300 or kind in ("terrace", "hut", "detached", "house", "garage", "shed"):
        style = 34
    else:
        style = 31
    # Half-metre units. Height tag wins, followed by levels then an estimate.
    if not 1 <= height <= 500:
        if 0 < levels < 150:
            height = levels * (3.2 if style in (30, 31, 34) else 3.85)
        else:
            n = (int(ident) * 2654435761 & 0xFFFF) / 65536
            height = (
                6 + 3 * (n > 0.68),
                12 + round(n * 7) * 3,
                14 + n * 34,
                8 + n * 8,
                4 + n * 5,
                10 + n * 10,
            )[style - 30]
            if g.area < 70:
                height = min(6, height)
    return style, round(height * 2)


def street(kind, bridge, value, name):
    if kind in (
        "construction",
        "proposed",
        "raceway",
        "abandoned",
        "elevator",
        "platform",
        "motorway_junction",
        "rest_area",
        "services",
        "razed",
    ):
        return None
    cls = 20
    if kind in ("trunk", "motorway"):
        cls = 25
    elif kind in ("primary", "secondary"):
        cls = 24
    elif kind in ("tertiary", "trunk_link", "motorway_link"):
        cls = 23
    elif kind in (
        "pedestrian",
        "residential",
        "unclassified",
        "road",
        "living_street",
    ) or kind.endswith("_link"):
        cls = 22
    elif kind in ("service", "track", "cycleway"):
        cls = 21
    if not 1 <= value <= 40:
        value = (2.8, 4.5, 6.8, 10.0, 12.5, 13)[cls - 20]
    if name == "宝带桥":
        value = 4.1
    return cls + 64 * int(bridge), round(value * 10)


def collect(work, prepared):
    db = sqlite3.connect(work / "region.sqlite")
    districts = boundaries(db)
    coverage = [g for _, _, _, g in districts]
    area = geo.union_all(coverage)
    assert isinstance(area, Polygon) and not area.interiors
    assert abs(sum(g.area for g in coverage) - area.area) < 0.01
    geo.prepare(area)
    features = []
    for i, (_, _, name, g) in enumerate(districts):
        features.append(Feature(10 + i, 0, name, g))

    def add(k, value, name, g, tolerance):
        if k < 16 or 30 <= k < 64:
            if not isinstance(g, Polygon) or g.area < (8 if k >= 30 else 25):
                return
        elif g.geom_type != "LineString" or g.length < 0.5:
            return
        s = g.simplify(tolerance)
        features.append(Feature(k, value, name, s))

    for _, _, _, _, name, g in layers(db, "water", area):
        add(1, 0, name, g, 0.8)
    for _, cat, _, _, name, g in layers(db, "green", area):
        k = (
            3
            if cat in ("forest", "wood", "scrub", "nature_reserve")
            else (
                4
                if cat in ("orchard", "farmland", "plant_nursery")
                else 9
                if cat in ("meadow", "grass", "grassland", "pitch")
                else 2
            )
        )
        add(k, 0, name if g.area > 5000 else "", g, 1.0)
    for _, cat, _, _, name, g in layers(db, "urban", area):
        k = (
            5
            if cat == "residential"
            else 7
            if cat in ("industrial", "railway")
            else (6 if cat in ("retail", "commercial") else 8)
        )
        add(k, int(cat == "railway"), name if g.area > 10000 and k == 8 else "", g, 0.85)
    for _, cat, _, width, name, g in layers(db, "streams", area):
        k = {"river": 16, "canal": 17, "stream": 18, "ditch": 19}[cat]
        if not 0.8 < width <= 150:
            width = (13, 7.5, 4.2, 2)[k - 16]
        add(k, round(width * 10), name, g, 0.7)
    for _, cat, bridge, width, name, g in layers(db, "roads", area):
        road = street(cat, bridge, width, name)
        if road is not None:
            add(*road, name, g, 0.42)
    for _, _, bridge, _, name, g in layers(db, "rail", area):
        add(26 + int(bridge) * 64, 32, name, g, 0.6)
    # Sculta reads the audited Astra positions and builds closed metric solids.
    # Use the geometry recovered from the GLB roof triangles in the client.
    model = json.loads(prepared.read_bytes())
    assert model["city"] == "suzhou" and model["sculta"]["count"] == len(model["records"])
    assert model["sculta"]["holes"] == sum(len(record[-1]) - 1 for record in model["records"])
    assert len(model["records"]) == model["meshes"] + model["reserved"]
    for style, height, name, rings in model["records"]:
        g = Polygon(rings[0], rings[1:])
        assert g.is_valid and 30 <= style <= 35 and 0 < height <= 1000
        features.append(Feature(style, height, name if height > 150 else "", g))
    print("Clipped", len(features), Counter(f.kind for f in features), flush=True)
    return districts, features


def infill(features):
    """Lay out estimated blocks only where an urban landuse polygon exists.

    Use the parcel bearing. Reject overlaps in geometry space, including
    measured footprints, previous estates, stream banks and rights of way.
    Small row houses, factory sheds, civic buildings and housing slabs use
    separate lot sizes. Return centre, orientation and dimensions.
    """
    index = geo.STRtree([f.geom for f in features])
    parcels = [f for f in features if 5 <= f.kind <= 8 and not f.value and f.geom.area > 550]
    parcels.sort(key=lambda f: f.geom.area)
    historic = [
        (x, z, r)
        for x, z, r in [
            (-1250, 620, 2380),
            (-11480, 6810, 720),
            (8680, 16980, 1150),
            (-12400, 44130, 700),
            (21760, 5580, 900),
            (20030, 30600, 980),
            (-3200, -690, 1000),
            (-18650, 15400, 1400),
        ]
    ]
    placed = []
    prior = {}
    for parcel in parcels:
        pg = parcel.geom
        x, z = pg.centroid.coords[0]
        old = any((cx - x) ** 2 + (cz - z) ** 2 < r * r for cx, cz, r in historic)
        bearing = list(pg.minimum_rotated_rectangle.exterior.coords)
        a, b = bearing[:2]
        rad = math.atan2(b[1] - a[1], b[0] - a[0])
        rad = (rad + math.pi / 4) % (math.pi / 2) - math.pi / 4
        angle = round(rad / math.pi * 256) % 256
        s, c = math.sin(angle * math.pi / 256), math.cos(angle * math.pi / 256)
        corners = [(u - x, v - z) for u, v in bearing]
        half_w = max(abs(c * u + s * v) for u, v in corners)
        half_d = max(abs(c * v - s * u) for u, v in corners)
        rng = np.random.default_rng((round(x) * 91 + round(z)) & 0xFFFFFFFF)
        rural = z > 24500 or x < -23000 or z < -16000
        style = (
            (30 if old else 34 if rural else 31)
            if parcel.kind == 5
            else {6: 32, 7: 33, 8: 35}[parcel.kind]
        )
        if style == 32 and old:
            style = 30
        w, d, u, v = (
            (17, 9, 23, 16),
            (34, 14, 54, 44),
            (31, 25, 49, 52),
            (69, 32, 84, 48),
            (23, 12, 36, 26),
            (42, 16, 62, 42),
        )[style - 30]
        h = (6, 3 * int(rng.choice([6, 8, 11, 14, 18, 23])), int(rng.integers(13, 46)), 9, 7, 15)[
            style - 30
        ]
        if pg.area < u * v * 1.5:
            w, d = int(w * 0.67), int(d * 0.70)
        nx, nz = max(1, int(2 * half_w / u)), max(1, int(2 * half_d / v))
        if nx * nz > 20000:
            continue
        uu, vv = np.meshgrid(
            np.arange(nx) * u - (nx - 1) * u / 2, np.arange(nz) * v - (nz - 1) * v / 2
        )
        uu, vv = uu.flatten(), vv.flatten()
        px = (x + c * uu - s * vv).round()
        pz = (z + s * uu + c * vv).round()
        widths = (rng.uniform(0.76, 1.04, len(uu)) * w).round()
        depths = (rng.uniform(0.8, 1.08, len(uu)) * d).round()
        dx = (widths[:, None] / 2 + 1.7) * [-1, 1, 1, -1]
        dz = (depths[:, None] / 2 + 1.7) * [-1, -1, 1, 1]
        footprints = geo.polygons(
            np.stack([px[:, None] + c * dx - s * dz, pz[:, None] + s * dx + c * dz], axis=-1)
        )
        ids = np.flatnonzero(geo.contains(pg, footprints))
        if not ids.size:
            continue
        nearby = index.query(pg, predicate="intersects")
        obstacles = []
        for i in nearby:
            f = features[i]
            if f.kind in (5, 6, 7, 8) and id(f) in prior:
                obstacles.append(f.geom)
            elif f.kind < 5 or f.kind == 9 or 30 <= f.kind < 64:
                obstacles.append(f.geom)
            elif 16 <= f.kind < 30 or f.kind >= 64:
                obstacles.append(f.geom.buffer(f.value / 20 + 1.75, quad_segs=2))
        if obstacles:
            blocked, _ = geo.STRtree(obstacles).query(footprints[ids], predicate="intersects")
            ids = np.delete(ids, np.unique(blocked))
        if not ids.size:
            continue
        prior[id(parcel)] = True
        for i in ids:
            height = h if i % 5 else round(h * 1.22)
            placed.append(
                (int(px[i]), int(pz[i]), angle, int(widths[i]), int(depths[i]), height, style)
            )
    print("Estimated", len(placed), Counter(r[-1] for r in placed), flush=True)
    return placed
