"""Extract reproducible local controls from the 2026-12-21 Jiangsu extract.
From service root, Python 3.13, osmium 4.4 and Shapely 2.2. No Python at runtime.
"""
import hashlib
import json
from math import atan2, cos, hypot, pi, radians, sin, sqrt
from pathlib import Path
import sys

import osmium
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

source = Path(sys.argv[1])
with source.open("rb") as raw:
    if hashlib.file_digest(raw, "sha256").hexdigest() != "56e4b61ba46e1facd3f54b58143607c86df6cd3a4dcfbd1fb0c8e477532dede1":
        raise ValueError("Review new Jiangsu extract and controls before changing inputs")
out = Path("data/survey")
lon, lat = 120.6300, 31.3150
phi = radians(lat)
w = sqrt(1 - 0.00669437999014 * sin(phi)**2)
east = pi/180 * 6378137 * cos(phi)/w
north = pi/180 * 6378137 * (1 - 0.00669437999014)/w**3


def project(n):
    return round((n.lon-lon)*east, 1), round((lat-n.lat)*north, 1)


ways, relations = {}, {}


class Survey(osmium.SimpleHandler):
    def way(self, way):
        if len(way.nodes) < 2 or not way.nodes[0].location.valid():
            return
        x, z = project(way.nodes[0])
        if -1450 < x < 400 and -1510 < z < 550:
            ways[way.id] = dict(way.tags), [project(n) for n in way.nodes]

    def relation(self, rel):
        if rel.id in (7399707, 7399712):
            relations[rel.id] = [(m.ref, m.role) for m in rel.members]


Survey().apply_file(str(source), locations=True)


def points(key):
    return ways[key][1]


def ring(p):
    return [[round(x, 2), round(z, 2)] for x,z in list(p.coords)[:-1]]


def lot(key, pg):
    q = list(pg.minimum_rotated_rectangle.exterior.coords)
    sides = [(hypot(v[0]-u[0],v[1]-u[1]), atan2(v[1]-u[1],v[0]-u[0]))
             for u,v in zip(q,q[1:3])]
    width,angle = max(sides)
    depth = min(sides)[0]
    center = pg.minimum_rotated_rectangle.centroid
    return [key, round(center.x,2), round(center.y,2), round(width,2),
            round(depth,2), round(angle % pi,5)]


def store(name, data):
    (out/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')


# Cross sections are measured independently of the pedestrian centreline.
routes = {k:p for k,(t,p) in ways.items() if t.get('name')=='平江路' and 'highway' in t}
spine = LineString(sorted(set(pt for route in routes.values() for pt in route), key=lambda p:p[1]))
river = Polygon(points(525823910))
profile = []
for z in sorted(set(range(-1150,371,12)) | {-1150,-488,-344,-322,-240,-206,-160,-84,-67,-50,10,61,80,124,231,323,370}):
    cross = LineString([(-350,z),(110,z)])
    left,_,right,_ = river.intersection(cross).bounds
    road = cross.intersection(spine).centroid.x
    # Leave 2.1 m clearance between bank and walking centre even at digitisation kinks.
    profile.append([z,round(left,2),round(min(right,road-2.1),2),round(road,2)])
controls = [1267920593,838900337,838938432,798639454,801547014,838940841,485084818,
            485084751,485084803,206076447,468359738,542534202]
store('canal',dict(origin=[lon,lat],axes=[east,north],river=525823910,road=sorted(routes),
    profile=profile, dongbei=points(447683182), controls={k:points(k) for k in controls}))
# Include the interior islands. Hole orientation is canonicalised at triangulation.
ponds = [Polygon(points(k)) for k in [508112956,508113046,508113053,508113069,508112937,1498440537]]
for members in relations.values():
    hull, = [points(k) for k,r in members if r=='outer']
    ponds.append(Polygon(hull,[points(k) for k,r in members if r=='inner']))
lake = unary_union(ponds).simplify(.36, preserve_topology=True)
assert lake.is_valid and len(relations)==2
pondShapes = [[ring(p.exterior),*[ring(hole) for hole in p.interiors]] for p in lake.geoms]
park = Polygon(points(468359738))
paths, halls, lots = [], [], []
for key,(t,p) in sorted(ways.items()):
    x,z = p[0]
    if (-672<x<-318 and -1350<z<-1135 and t.get('highway') in ('footway','path','steps')
            and t.get('area')!='yes'):
        line = LineString(p).simplify(.38)
        paths.append([key,int(t.get('bridge')=='yes'),list(line.coords)])
    if p[0]!=p[-1] or len(p)<4 or not t.get('building') or t.get('building')=='roof':
        continue
    pg = Polygon(p)
    if not pg.is_valid or pg.area<3:
        continue
    if park.contains(pg.centroid) and t.get('name'):
        halls.append([t['name'],*lot(key,pg)])
    elif -285<x<205 and -710<z<400 and pg.area>27 and spine.distance(pg)>23 and spine.distance(pg)<102:
        if pg.area/pg.minimum_rotated_rectangle.area>.68 and not pg.intersects(river):
            lots.append(lot(key,pg))
store('garden',dict(relations=relations,ponds=pondShapes,paths=paths,halls=halls,
                    outline=ring(park.simplify(.45).exterior)))
store('roofs',lots)
print(len(profile),'cross sections',round(spine.length,2),'m',len(lots),'nearby roofs',
      len(halls),'garden structures',len(paths),'paths',len(lake.geoms),'ponds')

# Suzhou Museum, Dongbei Street. The site polygon is already in canal.json.
# Separate 2D outlines from the more detailed roof planes so the atlas and
# main street never need to parse the annotated parts.
block = [(k, t, p[:-1]) for k, (t, p) in sorted(ways.items())
         if 1498433122 <= k <= 1498433406 and p[0] == p[-1]]
buildings = [[k, p] for k, t, p in block if 'building' in t and 'height' not in t]
store('museum', dict(buildings=buildings, court=points(1498440546)[:-1],
                     pool=ring(Polygon(points(1498440537)).simplify(.36).exterior)))
parts = [[k, p, float(t['height']), float(t.get('min_height',0)),
          float(t.get('roof:height',0)), t.get('roof:shape','flat'),
          float(t.get('roof:direction',0)), t.get('building:material',''),
          t.get('roof:material',''), t.get('building:colour',''),
          t.get('roof:colour','')] for k,t,p in block if 'height' in t]
store('museum-parts', parts)
print(len(buildings),'museum building outlines and',len(parts),'height-tagged parts')
