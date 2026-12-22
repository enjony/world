"""Verify the ground plan against both the pinned OSM snapshot and the ENU export.

Usage: python3.13 gate_survey.py JIANGSU.osm.pbf blocks.geojson
The facade profile, roof section and shopfront recess are photo estimates.
Rerunning this check never replaces them or edits the source data.
"""

import hashlib
import json
from pathlib import Path
import sys

import osmium
import shapely
from shapely.affinity import rotate, translate
from shapely.geometry import Point, Polygon, box, shape

from extract import SOURCE, metres, number

SURVEY = Path(__file__).resolve().parents[3] / "data/survey/orient.json"
ORIGIN = 4258.5, -431.3
ANGLE = 1.378
PODIUMS = (933819304, 933819305)
PLAZAS = (539348184, 541284143)
GATE, MALL, ROOF = 933819302, 480395603, 540697972
BASES = (462717383, 462717386)
TOWERS = (462717384, 462717385, 462717389, 462717390, 462717391, 462717392, 462717393)
GALLERIES = (539348186, 539430121)
SHORE = (474338054, 474338055, 541639030)
VOLUMES = sorted([*BASES, *TOWERS, *GALLERIES, *SHORE, GATE, MALL])


def local(geometry):
    shifted = translate(geometry, -ORIGIN[0], -ORIGIN[1])
    return rotate(shifted, -ANGLE, origin=(0, 0), use_radians=True)


def outlines(source):
    with source.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != SOURCE:
            raise ValueError("Wrong map version. See not-code/region.md")
    ways = {*VOLUMES, *PLAZAS, *PODIUMS, ROOF}
    # OSM way W corresponds to osmium area 2*W. Relations use odd IDs.
    areas = (
        osmium.FileProcessor(source)
        .with_locations()
        .with_areas()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
        .with_filter(osmium.filter.IdFilter([2 * w for w in ways]))
    )
    factory = osmium.geom.WKBFactory()
    polygons, tags = {}, {}
    for area in areas:
        key = area.orig_id()
        geom = metres(shapely.from_wkb(factory.create_multipolygon(area)))
        if not geom.is_valid:
            geom = shapely.make_valid(geom)
        if geom.geom_type == "MultiPolygon":
            geom = max(geom.geoms, key=lambda g: g.area)
        assert area.from_way() and key in ways and key not in polygons
        polygons[key], tags[key] = local(geom), dict(area.tags)
    assert polygons.keys() == ways, ways - polygons.keys()
    return polygons, tags


def control_points(blocks):
    # Use the same centre-of-bounds convention as the packed building index.
    ids = {f"w{w}-1": w for w in VOLUMES}
    anchors = {}
    for part in json.loads(blocks.read_text())["features"]:
        key = ids.get(part["id"])
        if key is None:
            continue
        x0, y0, x1, y1 = shape(part["geometry"]).bounds
        centre = local(Point((x0 + x1) / 2, -(y0 + y1) / 2))
        anchors[key] = [round(centre.x, 1), round(centre.y, 1)]
    assert len(anchors) == len(ids)
    return anchors


def ring(polygon, tolerance, digits=1):
    outline = polygon.simplify(tolerance).exterior
    return [[round(u, digits), round(v, digits)] for u, v in list(outline.coords)[:-1]]


def from_map(source, blocks):
    polygons, tags = outlines(source)
    anchors = control_points(blocks)
    volumes = []
    for key in VOLUMES:
        v = dict(way=key, anchor=anchors[key])
        if key in (MALL, GATE):
            v["kind"] = "mall" if key == MALL else "gate"
        else:
            v["outline"] = ring(polygons[key], 0.38)
            if key in TOWERS:
                v.update(
                    kind="tower",
                    levels=int(number(tags[key]["building:levels"])),
                    height=number(tags[key]["height"]),
                )
            elif key in SHORE:
                v["kind"] = "shore"
            else:
                v["kind"] = "gallery" if key in GALLERIES else "base"
        volumes.append(v)

    def perimeter(key):
        # A centimetre intermediate matches the plan used for the guide.
        return ring(polygons[key], 0.5, 2)

    def shell(key):
        return [[round(u, 1), round(v, 1)] for u, v in perimeter(key)]

    # Retain the two long wings. The shaped central entry and its back wall
    # are estimated from built photos. Do not use them to validate the lot.
    mall = Polygon(perimeter(MALL))

    # The OSM polygon wraps all six storeys. In the central bay the west
    # shopfronts turn back around two rounded corners below the roof.
    def wing(sign):
        half = mall.intersection(box(-500, -120, -23, 240) if sign < 0 else box(23, -120, 500, 240))
        cut = Polygon(
            [
                (sign * u, v)
                for u, v in (
                    (21, 198),
                    (23, 198),
                    (23.9, 202.1),
                    (26.4, 205.5),
                    (29.9, 207.8),
                    (36, 210.8),
                    (36, 228),
                    (21, 228),
                )
            ]
        )
        return ring(half.difference(cut), 0.38)

    wings = [wing(-1), wing(1)]
    return dict(
        origin=list(ORIGIN),
        azimuth=ANGLE,
        volumes=volumes,
        podiums=[shell(k) for k in PODIUMS],
        roof=shell(ROOF),
        plaza=wings + [[[-23, 92.5], [23, 93.2], [23, 191.6], [-23, 191.6]]],
        forecourts=[dict(way=w, outline=ring(polygons[w], 0.4)) for w in PLAZAS],
    )


if __name__ == "__main__":
    reference = json.loads(SURVEY.read_text())
    checked = from_map(*map(Path, sys.argv[1:]))
    for field, reconstruction in checked.items():
        if reference[field] != reconstruction:
            raise ValueError(f"Check {field} in {SURVEY.name} against the map and ENU controls")
    print(f"Verified {len(VOLUMES)} controls, two podiums, mall wings, roof and two forecourts")
    print("Independent facade controls: opening and seam. See not-code/east.md")
