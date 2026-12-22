"""Rebuild the ODbL survey from Geofabrik's 2026-12-21 Hunan extract.
Run from the service root with the PBF path. Normal builds use the checked-in survey.
"""
import hashlib
import json
from math import cos, pi, radians, sin, sqrt
from pathlib import Path
import sys

import osmium
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient

source = Path(sys.argv[1])
with source.open("rb") as raw:
    if hashlib.file_digest(raw, "sha256").hexdigest() != "8c46c91cbe574df34de7be9ba40a56a13b72ccf45e4e6671fed1a46e88fd33fa":
        raise ValueError("Check extract version and control points before changing the input")
target = Path("data/survey")
lon, lat = 112.9630603, 28.1884571
phi = radians(lat)
w = sqrt(1 - 0.00669437999014 * sin(phi)**2)
east = pi/180 * 6378137 * cos(phi)/w
north = pi/180 * 6378137 * (1 - 0.00669437999014)/w**3


def point(node):
    return (round((node.lon-lon)*east, 1), round((lat-node.lat)*north, 1))


names = {
    1225449902: 'shore', 173270489: 'island', 1225449907: 'west',
    52072501: 'southLanes', 52072535: 'northLanes',
    1524178560: 'eastRamp', 184970421: 'islandRamp',
    86424475: 'avenue', 445814171: 'taiping', 544924642: 'pozi',
    389383126: 'jiefang', 1189425709: 'xihu', 52072494: 'wuyi',
    1304229071: 'pavilion', 1554824408: 'southGallery', 1554824410: 'northGallery',
    1554824409: 'square', 1554824414: 'round', 1554824412: 'northSteps',
    1554824413: 'southSteps', 1382705166: 'gate',
}
lines, blocks, streets, western = {}, [], [], []
# Avoid turning the site, porches, open gate, stairs and pavilions into sealed buildings.
reserved = set(names) | {1554824411, 1554824416, 1571789146}
uses = {'residential', 'apartments', 'commercial', 'retail', 'yes', 'office',
        'hotel', 'school', 'hospital', 'university', 'dormitory', 'house'}
roads = {'primary': 9, 'secondary': 7, 'tertiary': 6, 'residential': 4.5,
         'pedestrian': 4, 'unclassified': 4, 'living_street': 3.5}
seen = set()


class Survey(osmium.SimpleHandler):
    def way(self, way):
        if len(way.nodes) < 2 or not way.nodes[0].location.valid():
            return
        key = way.id
        if key in names:
            lines[names[key]] = [point(n) for n in way.nodes]
        x, z = point(way.nodes[0])
        # A second, coarser strip across the river continues the bridge view.
        if -1970 < x < -1060 and -1960 < z < 276 and 'building' in way.tags and way.is_closed():
            poly = Polygon([point(n) for n in way.nodes])
            if not poly.is_valid or poly.area < 145:
                return
            footprint = orient(poly.simplify(.9), sign=1)
            levels = way.tags.get('building:levels','').split('-')[0]
            if way.tags.get('height'):
                h, method = float(way.tags['height'].rstrip(' m')), 'tag'
            elif levels.isdigit():
                h, method = int(levels)*3.25, 'levels'
            else:
                floors = 4 + key%5 if poly.area > 360 else 2 + key%3
                # Two square parcels carry the background kit's towers.
                floors = {1558235183: 18, 1558235184: 23}.get(key, floors)
                h, method = floors*3.25, 'type'
            western.append([key,h,method,[c for pt in list(footprint.exterior.coords)[:-1] for c in pt]])
            return
        if not (-60 < x < 1400 and -1600 < z < 455) or key in reserved:
            return
        t = way.tags
        if t.get("highway") in roads and not any(t.get(k) for k in ("area","bridge","tunnel")):
            ls = LineString([point(n) for n in way.nodes]).simplify(0.7)
            if ls.length > 10:
                streets.append([key, roads[t['highway']], list(ls.coords)])
        if not way.is_closed() or t.get("building") not in uses or t.get("amenity") == "shelter":
            return
        poly = Polygon([point(n) for n in way.nodes])
        if not poly.is_valid or poly.area < 14:
            return
        poly = orient(poly.simplify(0.48, preserve_topology=True), sign=1)
        signature = poly.normalize().wkb
        if signature in seen:
            return
        seen.add(signature)
        h = t.get("height")
        levels = t.get("building:levels")
        # Heights from tags are relative to grade. Do not add a podium height.
        if h:
            height, method = float(h.rstrip(' m')), "tag"
        elif levels:
            height, method = round(float(levels)*3.25, 2), "levels"
        else:
            floors = (2 + key%2 if poly.area < 210 else 3 + key%3 if poly.area < 600
                      else 5 + key%4 if poly.area < 1600 else 6 + key%6)
            if -1160 < z < -760 and 252 < x < 380:
                floors = 2 + key%2
            height, method = round(floors*3.25, 2), "type"
        blocks.append([key,height,method,[coord for p in list(poly.exterior.coords)[:-1] for coord in p]])


Survey().apply_file(str(source), locations=True)
assert set(lines) == set(names.values())
survey = dict(origin=[lon,lat], factors=[east,north], ids={v:k for k,v in names.items()}, **lines)
for name, rows in [('buildings',blocks),('streets',streets)]:
    with (target/(name+'.ndjson')).open('w') as out:
        for row in sorted(rows):
            out.write(json.dumps(row,separators=(',',':'))+'\n')
(target/'river.json').write_text(json.dumps(survey, separators=(',',':'))+'\n')
print(len(lines), 'controls', len(blocks), 'buildings', len(streets), 'streets')
(target/'west.json').write_text(json.dumps(sorted(western),separators=(',',':'))+'\n')
print(len(western), 'west bank buildings')
(target/'peaks.json').write_text(json.dumps([row for row in sorted(blocks) if row[1] > 140],separators=(',',':'))+'\n')
