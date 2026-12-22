"""Produce Suzhou ENU geometry for KyrieAI-Lab/city-sandbox-astra, in metres.

The regional extract retains the original OSM IDs. The city name is explicit
to prevent accidental use with another project's origin or height estimates.
"""

import argparse
from collections import Counter
from functools import lru_cache
import json
from math import floor, hypot
from pathlib import Path
import sqlite3

from pyproj import Geod
import shapely as geo
from shapely.affinity import scale
from shapely.geometry import mapping, Polygon

from extract import EAST, NORTH, SOURCE
from geometry import boundaries, layers, structure
from relief import Relief


def write_fc(path, features):
    with path.open("x") as f:
        json.dump(
            dict(type="FeatureCollection", features=features),
            f,
            ensure_ascii=False,
            separators=(",", ":"),
        )


def feature(ident, g, **properties):
    # Round to a centimetre in the projected frame, before triangulation.
    planar = scale(g, xfact=1, yfact=-1, origin=(0, 0))
    return dict(type="Feature", id=ident, geometry=mapping(planar), properties=properties)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("workspace", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--city", choices=["suzhou"], required=True)
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(args.workspace / "region.sqlite")
    zones = boundaries(db)
    city = geo.union_all([g for *_, g in zones])
    geo.prepare(city)
    relief = Relief(args.workspace / "hgt")

    @lru_cache(maxsize=32)
    def cell(i, j):
        return relief.grid(i * 2048 - 1024, j * 2048 - 1024)

    def ground(x, z):
        i, j = floor((x + 1024) / 2048), floor((z + 1024) / 2048)
        values = cell(i, j)
        if values is None:
            return 0
        u, v = (x + 1024 - i * 2048) / 64, (z + 1024 - j * 2048) / 64
        a, b = int(u), int(v)
        s, t = u - a, v - b
        if s + t <= 1:
            h = values[b, a] * (1 - s - t) + values[b, a + 1] * s + values[b + 1, a] * t
        else:
            h = (
                values[b + 1, a + 1] * (s + t - 1)
                + values[b, a + 1] * (1 - t)
                + values[b + 1, a] * (1 - s)
            )
        return round(float(h) * 0.25, 3)

    def ll(x, z):
        return 120.63 + x / EAST, 31.315 - z / NORTH

    geod = Geod(ellps="WGS84")

    def separation(a, b):
        azi, _, s = geod.inv(*ll(*a), *ll(*b))
        planar = hypot(a[0] - b[0], a[1] - b[1])
        return dict(
            geodesic_m=round(s, 3),
            projected_m=round(planar, 3),
            azimuth_deg=round(azi, 4),
            delta_m=round(planar - s, 3),
        )

    controls = {}
    for ident in (206076447, 477238586, 476958172, 460257370, 51228197, 1354966294):
        g = geo.from_wkb(db.execute("SELECT geom FROM features WHERE id=?", (ident,)).fetchone()[0])
        x, z = (
            next(iter(g.geoms)).exterior.coords[0] if g.geom_type == "MultiPolygon" else g.coords[0]
        )
        controls[ident] = dict(lon_lat=ll(x, z), xz=(x, z), from_origin=separation((0, 0), (x, z)))
    pair = separation(controls[476958172]["xz"], controls[460257370]["xz"])
    assert abs(pair["delta_m"]) < pair["geodesic_m"] * 0.004
    print("North station to Baodai Bridge", pair, flush=True)
    features, review = [], []
    counts = Counter()
    parts = Counter()
    seen = set()
    replacements = []
    for ident, kind, levels, height, name, g in layers(db, "buildings", city):
        if not isinstance(g, Polygon) or g.area < 8:
            continue
        x, z = g.centroid.coords[0]
        old = (-2750 < x < 570 and -1620 < z < 2940) or g.area < 300 and x < -7000
        style, h = structure(kind, g, levels, height, ident, old)
        src = (
            "osm_height"
            if 1 <= height <= 500
            else "osm_levels"
            if 0 < levels < 150
            else "typology_estimate"
        )
        g = geo.set_precision(g.simplify(0.26), 0.01)
        if not isinstance(g, Polygon) or not g.is_valid:
            raise ValueError(f"Non-simple footprint {ident}")
        key = geo.normalize(g).wkb
        if key in seen:
            replacements.append(ident)
            continue
        seen.add(key)
        sid = ("w" if ident >= 0 else "r") + str(abs(ident))
        parts[sid] += 1
        props = dict(
            name=name,
            building=kind,
            osm_id=sid,
            ground_m=ground(x, z),
            ground_source="skadi_corrected_64m" if ground(x, z) else "game_lowland_zero",
            height=h / 2,
            height_source=src,
            source_height_m=height,
            style=style,
            longitude_latitude=ll(x, z),
        )
        if levels > 0:
            props["building:levels"] = levels
        counts[src] += 1
        features.append(feature(sid + "-" + str(parts[sid]), g, **props))
    for layer in ("water", "green", "urban"):
        for ident, kind, _, _, name, g in layers(db, layer, city):
            if layer == "urban" and kind != "railway":
                continue
            if layer == "green" and kind not in ("park", "garden", "nature_reserve"):
                continue
            if not isinstance(g, Polygon) or g.area < 100:
                continue
            review.append(feature(f"{ident}-{len(review)}", g, name=name or kind or layer))
    write_fc(args.out / "blocks.geojson", features)
    write_fc(args.out / "zones.geojson", review)
    meta = dict(
        city=args.city,
        city_zh="苏州",
        districts=[d[2] for d in zones],
        sha256=SOURCE,
        controls=controls,
        independent_pair_476958172_460257370=pair,
        heights=counts,
        coincident_footprints_removed=replacements,
    )
    (args.out / "geography.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2))
    print(len(features), counts, "zones", len(review), "coincident", len(replacements))


if __name__ == "__main__":
    main()
