"""Extract the Orange Isle landing from the same ODbL Hunan PBF as extract.py.

Run from services/world-changsha with Python 3.13, osmium 4.4 and Shapely 2.2.
The source provides footprints, tagged heights and route centre lines.
Selected trail widths are reconstruction choices in metres.
"""
import hashlib
import json
from pathlib import Path
import sys

import osmium
from shapely.geometry import Polygon, LineString, box

source = Path(sys.argv[1])
with source.open("rb") as raw:
    if hashlib.file_digest(raw, "sha256").hexdigest() != "8c46c91cbe574df34de7be9ba40a56a13b72ccf45e4e6671fed1a46e88fd33fa":
        raise ValueError("Review the park controls before changing the Hunan snapshot")

target = Path("data/survey")
river = json.loads((target / "river.json").read_text())
lon, lat = river["origin"]
east, north = river["factors"]
land = Polygon(river["island"])
window = land.buffer(-4.7).intersection(box(-800, -1085, -505, -680))
buildings = [1025997508, 1025997507, 1025997509, 926321423, 1545897826,
             1025997510, 1025997512, 1025997513, 1025997514]
gazebos = [1563618236, 1561858770, 1561858771]
areas = {"pond": 447781378, "gate": 1380355934, "wood": 1565284028,
         "gallery": 1561858769, "pier": 1563618237}
widths = {
    184970413: 5.7, 1353592594: 5.7, 184970425: 2.6, 1353595021: 2.4,
    184970428: 5.8, 1304683695: 4.8, 1304683696: 4.8, 1561858772: 4.1,
    1561858773: 3.6, 184970415: 4, 1030393225: 5.2, 1540088986: 5.2,
    1561858765: 2.6, 1561858768: 2.6, 1561858763: 2.4, 1561858766: 2.4,
}
ids = set(buildings + gazebos + list(areas.values()) + list(widths))
ways = {}
processor = osmium.FileProcessor(str(source)).with_locations()
for way in processor.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.IdFilter(list(ids))):
    coords = [[round((n.lon - lon) * east, 1), round((lat - n.lat) * north, 1)]
              for n in way.nodes]
    ways[way.id] = (coords, dict(way.tags))
assert set(ways) == ids


def ring(key):
    points = ways[key][0]
    assert points[0] == points[-1] and land.contains(Polygon(points))
    return points[:-1]


paths = []
for key, width in widths.items():
    clipped = LineString(ways[key][0]).intersection(window)
    lines = clipped.geoms if clipped.geom_type == "MultiLineString" else [clipped]
    for line in lines:
        if line.length > 1:
            paths.append([key, width, [[round(x, 2), round(z, 2)] for x, z in line.coords]])

park = {
    "buildings": [[key, float(ways[key][1].get("height", 0)), ring(key)] for key in buildings],
    "gazebos": [[key, ring(key)] for key in gazebos],
    "paths": paths,
    "ids": areas,
    **{name: ring(key) for name, key in areas.items()},
}
(target / "park.json").write_text(json.dumps(park, separators=(",", ":")) + "\n")
print(len(ids), "surveyed ways,", len(paths), "paths")
