"""Prepare a workstation-only cache of Suzhou geometry from the pinned Geofabrik file.

Usage from the service root: python3.13 source-code/sculta/region/extract.py JIANGSU.osm.pbf WORK_DIR
"""

import hashlib
from pathlib import Path
import sqlite3
import sys

import osmium
import shapely
from shapely.affinity import affine_transform

SOURCE = "56e4b61ba46e1facd3f54b58143607c86df6cd3a4dcfbd1fb0c8e477532dede1"
DISTRICTS = dict(
    gusu=4591876, park=7363894, xiangcheng=4591881, huqiu=7598901, wuzhong=4591880, wujiang=4591879
)
# Match the local metric frame of survey.py. X east, Z south.
EAST, NORTH = 95188.885386, 110874.894070
PROJECTION = [EAST, 0, 0, -NORTH, -120.63 * EAST, 31.315 * NORTH]


def metres(g):
    return affine_transform(g, PROJECTION)


def number(value, fallback=0):
    try:
        return float(value.split(";")[0].strip(" m米"))
    except (ValueError, AttributeError):
        return fallback


def category(obj):
    t = obj.tags
    if obj.is_way():
        if t.get("tunnel", "no") != "no" or t.get("area") == "yes":
            return
        if "highway" in t:
            return "roads", t["highway"], int(t.get("bridge", "no") != "no"), number(t.get("width"))
        if t.get("railway") in ("rail", "light_rail", "tram", "monorail"):
            return "rail", t["railway"], int(t.get("bridge", "no") != "no"), 0
        if t.get("waterway") in ("river", "canal", "stream", "ditch"):
            return "streams", t["waterway"], 0, number(t.get("width"))
        return
    if not obj.is_area():
        return
    if not obj.from_way() and obj.orig_id() in DISTRICTS.values():
        return "district", t["name"], 0, 0
    if t.get("location") == "underground" or number(t.get("layer")) < 0:
        return
    if "building" in t and t["building"] not in ("no", "roof", "construction", "ruins"):
        return "buildings", t["building"], number(t.get("building:levels")), number(t.get("height"))
    if (
        t.get("natural") == "water"
        or t.get("waterway") == "riverbank"
        or t.get("landuse") in ("reservoir", "basin")
    ):
        return "water", t.get("water", ""), 0, 0
    if t.get("leisure") in ("park", "garden", "nature_reserve", "golf_course", "pitch"):
        return "green", t["leisure"], 0, 0
    if t.get("natural") in ("wood", "scrub", "grassland", "wetland"):
        return "green", t["natural"], 0, 0
    if t.get("landuse") in ("grass", "forest", "orchard", "meadow", "farmland", "plant_nursery"):
        return "green", t["landuse"], 0, 0
    if t.get("landuse") in ("residential", "industrial", "commercial", "retail", "railway"):
        return "urban", t["landuse"], 0, 0
    if t.get("amenity") in ("university", "school", "college", "hospital"):
        return "urban", t["amenity"], 0, 0


def rows(source):
    wkb = osmium.geom.WKBFactory()
    keys = (
        "admin_level",
        "highway",
        "building",
        "leisure",
        "waterway",
        "railway",
        "natural",
        "landuse",
        "amenity",
    )
    bounds = shapely.box(-68100, -26550, 25900, 61650)
    shapely.prepare(bounds)
    objects = (
        osmium.FileProcessor(source)
        .with_locations()
        .with_areas()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.AREA))
        .with_filter(osmium.filter.KeyFilter(*keys))
    )
    for obj in objects:
        parts = category(obj)
        if not parts:
            continue
        area = obj.is_area()
        if area:
            ring = next(iter(obj.outer_rings()), None)
            if ring is None or not len(ring):
                continue
            start = ring[0].location
        else:
            if len(obj.nodes) < 2:
                continue
            start = obj.nodes[0].location
        if (
            start.valid()
            and not (119.80 < start.lon < 121.05 and 30.65 < start.lat < 31.65)
            and (not area or obj.from_way())
            and parts[0] not in ("water", "streams")
        ):
            continue
        try:
            raw = wkb.create_multipolygon(obj) if area else wkb.create_linestring(obj)
        except (RuntimeError, osmium.InvalidLocationError):
            continue
        shape = metres(shapely.from_wkb(raw))
        if not bounds.intersects(shape):
            continue
        if area and not shape.is_valid:
            shape = shape.buffer(0)
        if shape.is_empty:
            continue
        ident = (1 if obj.from_way() else -1) * obj.orig_id() if area else obj.id
        yield parts[0], ident, *parts[1:], obj.tags.get("name", ""), shape.wkb


def extract(source, cache):
    with source.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != SOURCE:
            raise ValueError("Review a new Jiangsu extract before changing source or controls")
    with sqlite3.connect(cache) as db:
        db.execute("drop table if exists features")
        db.execute(
            "create table features(layer text,id integer,kind text,a real,b real,name text,geom blob)"
        )
        db.executemany("insert into features values(?,?,?,?,?,?,?)", rows(source))
        db.execute("create index layers on features(layer)")
        for row in db.execute(
            "select layer, count(*), sum(length(geom)) from features group by layer"
        ):
            print(*row)
        assert db.execute("select count(*) from features where layer='district'").fetchone()[0] == 6


if __name__ == "__main__":
    extract(Path(sys.argv[1]), Path(sys.argv[2]) / "region.sqlite")
