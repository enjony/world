"""Extract only the neighbourhood geometry. See not-code/sepang.md for inputs.

Source stays in metric east/north. The road fit is for this campus chart
only. Never treat game-space metres or a volume height as ground truth.
"""
import gzip
import hashlib
import json
import math
from pathlib import Path
import sys
import numpy as np
from PIL import Image
import shapely as shp
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import linemerge, polygonize, unary_union
from scipy.ndimage import gaussian_filter, map_coordinates
from layout import DATA, landmarks, metric, plans

root = Path(sys.argv[1])
source = json.loads((root/'osm.json').read_text())
elements = source['elements']
ways = {e['id']: e for e in elements if e['type']=='way'}
nodes = {e['id']: e for e in elements if e['type']=='node'}
relations = {e['id']: e for e in elements if e['type']=='relation'}
game = json.loads((root/'game.json').read_text())
def xyz(p):
    return p['x'],p['z']


def xy(p):
    return metric((p['lon'],p['lat']))


def geom(e):
    return [xy(q) for q in e.get('geometry',[]) if q]


def poly(i):
    return Polygon(geom(ways[i])).buffer(0)


def line(i):
    return LineString(geom(ways[i]))


def merge(ids):
    return linemerge([line(i) for i in ids]) if len(ids)>1 else line(ids[0])


def write(name, data, pretty=False):
    dest = DATA/name
    with dest.with_suffix('.tmp').open('w') as f:
        json.dump(data, f, ensure_ascii=False, allow_nan=False,
                  indent=2 if pretty else None, separators=None if pretty else (',',':'))
        f.write('\n')
    dest.with_suffix('.tmp').replace(dest)


def outline(g):
    return [[round(x,2),round(y,2)] for x,y in list(g.coords)]


def rings(g):
    return [outline(q)[:-1] for q in [g.exterior,*g.interiors]]


def parts(g, kind):
    if g.geom_type==kind:
        if not g.is_empty:
            yield g
    elif hasattr(g,'geoms'):
        for part in g.geoms:
            yield from parts(part,kind)


def lonlat(i):
    e=ways[i]
    assert e["geometry"][0]==e["geometry"][-1]
    tags=e["tags"]
    info={"way":i,"lonlat":[[q["lon"],q["lat"]] for q in e["geometry"][:-1]]}
    if 'building:levels' in tags:
        info['levels']=int(tags['building:levels'])
    return info


timestamp=source['osm3s']['timestamp_osm_base']
credit={'credit':'© OpenStreetMap contributors · ODbL 1.0',
        'source':'https://www.openstreetmap.org/copyright','timestamp':timestamp}
write("sites.json", {**credit, 'buildings':[
    dict(id=k,**lonlat(v[0]),parts=[lonlat(i) for i in (1443393651,1443393652)] if k=='core' else [])
    for k,v in landmarks.items()]},True)

# First check the scale and handedness independently of the road network.
campus_names={e['tags']['name'].replace('Canteen ',''): i for i,e in ways.items()
              if 'building' in e.get('tags',{}) and e['tags'].get('name')}
def geo(name):
    return complex(*poly(campus_names[name]).centroid.coords[0])


def studio(name):
    return complex(*xyz(game["controls"][name])).conjugate()


fit='A1 A2 A3 A4 A5 LY1 LY3 LY6 LY9 D1 D3 D5'.split()
q,t=np.linalg.lstsq([[geo(n),1] for n in fit],[studio(n) for n in fit],rcond=None)[0]
independent=abs(geo('D6')-geo('LY2'))
length=abs(studio('D6')-studio('LY2'))
assert abs(length/independent/abs(q)-1)<.03
roundabouts=[544542223,544542209,544542211,544542228]
centers=[poly(i).centroid.coords[0] for i in [*roundabouts,roundabouts[0]]]
lanes=[
    ([544542222,1474086478,1474086480],[544542224,1474086481,1474086479]),
    ([544542210,1180134081,1180134069,1180134079,1180134078],[544542212,1180134074,1180134077]),
    ([544590720],[544590721]),
    ([544542225],[544542226,544542227])
]
outer={i for pair in lanes for lane in pair for i in lane} | set(roundabouts)
anchors=[]
roads=[]
def sample(curve,k):
    return np.array(curve.interpolate(k,normalized=True).coords[0])


for side,(a,b) in enumerate(lanes):
    def towards(l):
        start=Point(centers[side])
        return shp.reverse(l) if start.distance(Point(l.coords[-1]))<120 else l
    m,n=towards(merge(a)),towards(merge(b))
    avg=[(sample(m,k)+sample(n,k))*.5 for k in np.linspace(0,1,41)]
    median=LineString([centers[side],*avg,centers[side+1]])
    roads.extend(median.coords)
    rendered=LineString([xyz(p) for p in game['ring'][side]])
    anchors.extend((sample(median,k),sample(rendered,k)) for k in np.linspace(0,1,29))
A=np.array([[*a,1] for a,b in anchors])
B=np.array([b for a,b in anchors])
tr=np.linalg.lstsq(A,B,rcond=None)[0]
error=np.linalg.norm(A@tr-B,axis=1)
assert np.max(error)<4.3 and np.linalg.det(tr[:2])<0
scale=math.sqrt(-np.linalg.det(tr[:2]))


def chart(pt):
    return np.array([*pt,1])@tr


def en(pt):
    return (np.array(pt)-tr[2])@np.linalg.inv(tr[:2])


campus=Polygon(roads).buffer(0)
extent=Polygon([en(v) for v in [(-1500,-1500),(1310,-1500),(1310,1280),(-1500,1280)]])
# A small guard beyond the connected playable square leaves scenery at the horizon.
clip=extent.intersection(box(-1740,-1610,1520,1480)).difference(campus.buffer(12))
diagnostics=dict(scale=scale,similarity=[q.real,q.imag,t.real,t.imag],anchors=len(anchors),
                 median=float(np.median(error)),worst=float(np.max(error)),
                 controlNames=fit,independentPair=['D6','LY2'],distance=independent,
                 projected=independent*abs(q),observed=length)
print('Control',diagnostics)
write('control.json',dict(**diagnostics,chart=tr.tolist(),boundary=rings(campus)[0],
         roads=lanes,junctions=roundabouts,feeders=[[xyz(x) for x in r] for r in game['feeders']]),True)

# Parcel and transport geometry. Split features at the playable margin and
# remove the campus roads already modelled by the university survey.
def relation(i):
    segments=[LineString(geom(m)) for m in relations[i]['members'] if m.get('role')=='outer']
    return list(polygonize(unary_union(segments)))[0]


def zone(t):
    a,l,n,k=(t.get(x) for x in ['amenity','landuse','natural','leisure'])
    if a=='parking' or l=='parking':return 'parking'
    if a=='school':return 'school'
    if n=='water' or k=='swimming_pool':return 'water'
    if l in ('grass','meadow','recreation_ground') or n=='grassland':return 'lawn'
    if k in ('garden','park','playground','fitness_station'):return 'park'
    if k=='pitch':return 'pitch'
    if l in ('orchard','forest') or n in ('scrub','heath','wood'):return 'forest'
    if l in ('construction','brownfield'):return 'earth'
    if l in ('commercial','retail','industrial'):return 'paving'
    if l=='residential':return 'housing'


def road_type(t):
    r=t.get('highway')
    if t.get('railway')=='rail':return 'rail'
    if t.get('natural')=='tree_row':return 'trees'
    if t.get('waterway') and not t.get('tunnel'):return 'drain'
    if r in ('construction','proposed','bus_stop',None):return None
    if r in ('footway','steps','path','cycleway'):return 'path'
    if r=='track':return 'track'
    if r in ('trunk','motorway'):return 'highway'
    if r in ('secondary','tertiary','primary'):return 'avenue'
    if r=='service':return 'lane' if 'service' not in t else 'access'
    if r.endswith('_link'):return 'ramp'
    return 'street'


sites=plans()
heroes={s['way']:s['id'] for s in sites}
highparts=(1443393651,1443393652)
areas=[]
lines=[]
building=[]
solid=[]
closed=[]
def area(id,g,key):
    for pg in parts(g.intersection(clip),'Polygon'):
        if pg.area<18:continue
        areas.append([id,key,rings(pg.simplify(.24))])


area(-17637729,relation(17637729),'school')
for i,e in ways.items():
    t=e.get("tags",{})
    if len(geom(e))<2:continue
    g=line(i)
    kind=road_type(t)
    if kind and kind not in ('drain','trees','track','path'):
        closed.append(g)
    if not g.intersects(clip):
        continue
    if kind and i not in outer:
        for l in parts(g.intersection(clip),'LineString'):
            if l.length<1:continue
            lines.append([i,kind,1 if t.get('bridge')=='yes' else -1 if t.get('tunnel') else 0,
                          outline(l.simplify(.13))])
    if not g.is_ring or len(g.coords)<4:continue
    pg=poly(i)
    if pg.is_empty:continue
    if not t.get('building'):
        tag=zone(t)
        if tag:area(i,pg,tag)
        continue
    # 165373129 is the station porch modelled with its parent. 662280551
    # is a smaller closed outline entirely under the roof of 662280552.
    if i in highparts or i in (165373129,662280551) or not clip.contains(pg.centroid):continue
    if pg.area<8 or pg.geom_type!='Polygon':continue
    b=t['building']
    typ={'house':'home','semidetached_house':'home','terrace':'terrace',
         'apartments':'flats','commercial':'shop','retail':'shop',
         'industrial':'shed','warehouse':'shed','hangar':'shed','parking':'parking',
         'mosque':'hall','school':'school','roof':'roof'}.get(b,'block')
    if t.get('amenity')=='parking':typ='parking'
    if i in (793403987,793403989):typ='tower'
    if i==793403921:typ='shop'
    if i==793403936:typ='court'
    if i==544590742:typ='block'
    if i==886413865:typ='diner'
    if i in (793414310,793414311):typ='pavilion'
    defaults={'home':6.4,'terrace':6.6,'flats':15.5,'shop':9.1,'shed':9.4,
              'parking':14,'hall':10.7,'school':10,'tower':69.2,'court':75,
              'roof':3.8,'pavilion':7.4,'diner':6.1,'block':6.4 if pg.area>260 else 3.7}
    levels=t.get('building:levels','')
    h=3.13*int(levels)+.42 if levels.isdigit() else defaults[typ]
    if i in heroes:
        typ=heroes[i]
        h=landmarks[typ][4]
    solid.append(pg)
    building.append([i,typ,round(h,2),rings(pg)])

assert len(set(heroes)-{r[0] for r in building})==0
assert set(highparts).isdisjoint(r[0] for r in building)
write("streets.json",dict(**credit,areas=areas,lines=lines,buildings=building))
print('OSM',len(building),'buildings',len(lines),'ways',len(areas),'parcels')

# The second source has its own licence. Keep features separate, prefer
# manually traced OSM footprints, and reject intersecting roads or water.
blocked=[LineString(ps).buffer(2.55 if kind!='rail' else 1.55)
               for _,kind,layer,ps in lines if layer==0 and kind not in ('trees','path','drain')]
blocked.extend(Polygon(pg[0],pg[1:]) for _,k,pg in areas if k in ('water','pitch'))
known=shp.STRtree(blocked)
osm_tree=shp.STRtree(solid)
accepted=[]
supplement=[]
with gzip.open(root/'ms.gz') as stream:
    for raw in stream:
        if (b'101.6' not in raw and b'101.7' not in raw) or b'2.8' not in raw:
            continue
        shape=json.loads(raw)['geometry']
        if shape['type']!='Polygon':continue
        px,py=shape['coordinates'][0][0]
        if not 101.68<px<101.725 or not 2.811<py<2.855:continue
        pg=Polygon([metric(ll) for ll in shape['coordinates'][0]]).buffer(0)
        if pg.geom_type!='Polygon' or pg.area<31 or not clip.contains(pg):continue
        if len(osm_tree.query(pg.buffer(.52), predicate='intersects')):continue
        # Aerial footprints include roof displacement. Trim small edge
        # incursions into carriageways; reject large splits and ambiguous lots.
        raw_area=pg.area
        for j in known.query(pg.buffer(.05),predicate='intersects'):
            pg=pg.difference(blocked[j])
        for older in accepted:
            if pg.intersects(older):
                pg=pg.difference(older.buffer(.08))
        pg=max(parts(pg,'Polygon'),key=lambda x:x.area,default=Polygon())
        if pg.area < max(raw_area*.61,31):continue
        pg=pg.simplify(.028)
        # Source heights are absent here. Classify only the building's form.
        x,y=pg.centroid.coords[0]
        if pg.area>5200:continue
        # An older roof at Warisan Puteri sits under the new podium visible
        # in the IOI site photographs. Keep one building at that location.
        if hashlib.sha256(raw).hexdigest().startswith('2822fbc8f3cee23b'):continue
        if -1550<x<-956 and y>645:role,h='shed',8.9
        elif pg.area>=465:role,h='terrace',6.8
        elif pg.area>80:role,h='home',5.9
        else:role,h='block',3.7
        accepted.append(pg)
        supplement.append([hashlib.sha256(raw).hexdigest()[:16],role,h,rings(pg)])
write("footprints.json",dict(credit="Microsoft Global ML Building Footprints",
    license="CDLA-Permissive-2.0",quadkey="132232022",url=(root/'ms.url').read_text().strip(),
    archiveSHA256=hashlib.file_digest((root/"ms.gz").open('rb'),"sha256").hexdigest(),
    buildings=supplement))
print('ML',len(supplement),'non-overlapping buildings')

# Distinguish closed street faces from entire developments. In the west the
# unbuilt plots and in the east the railway enclosure are deliberately kept.
faces=list(polygonize(unary_union(closed)))
def face(x,y):
    return next(g for g in faces if g.contains(Point(x,y)))


blocks=[
    ('N','The Olive',(-156,505),poly(793403985),'w793403985'),
    ('N','Jasper Square',(-264,715),poly(793403935),'w793403935'),
    ('NE','Monet Lily',(363,506),poly(793403914),'w793403914'),
    ('NE','Monet Springtime',(734,575),poly(1445379093),'w1445379093'),
    ('E','Persiaran Sunsuria',(745,8),face(725,0).intersection(box(555,-301,948,292)),
     'w544542210 / w544590740'),
    ('E','ERL Depot',(1000,-12),poly(544590740),'w544590740'),
    ('SE','Celebration Centre',(690,-524),face(698,-546),'w793414312'),
    ('SE','Salak Tinggi',(1130,-821),poly(1032914099).union(poly(165373122)).union(
        poly(793414309)),'w1032914099 / w165373122 / w793414309'),
    ('S','Kota Warisan',(38,-550),face(38,-550),'w662311708 / w662311709'),
    ('S','Persiaran Warisan',(78,-788),face(78,-788),'w662287958 / w662287950'),
    ('SW','Concord College',(-334,-409),relation(17637729),'r17637729'),
    ('SW','KIPMall',(-857,-1094),face(-857,-1094),'w661617399'),
    ('W','Jalan Sunsuria',(-760,126),face(-760,126).difference(poly(1185477942).buffer(1)),'w654396608 / w1185477948'),
    ('W','Warisan west',(-1325,95),face(-1325,95).intersection(box(-1520,-425,-950,460)),
     'west of trunk road'),
    ('NW','Tangerine Suites',(-826,435),poly(1185477942),'w1185477942'),
    ('NW','Cipta Selatan',(-1225,850),poly(793414313),'w793414313'),
]
origin=poly(544590735).centroid
sheets=[]
for idx,(heading,label,spot,plot,source_id) in enumerate(blocks):
    angle=math.degrees(math.atan2(spot[0]-origin.x,spot[1]-origin.y))%360
    distance=origin.distance(Point(spot))
    assert int((angle+22.5)/45)%8==idx//2, (heading,label,angle)
    assert idx%2==0 or distance>sheets[-1]['distance']
    assert plot.covers(Point(spot)), label
    plots=[p for p in parts(plot.intersection(clip),'Polygon') if p.area>40]
    coverage=sum(q.area for q in plots)/plot.area
    assert coverage>.95,(label,coverage)
    sheets.append(dict(direction=heading,depth=1+idx%2,area=label,at=spot,reference=source_id,
        azimuth=round(angle,1),distance=round(distance),sqM=round(plot.area),
        polygons=[rings(q.simplify(.5)) for q in plots]))
    print(label,round(angle,1),round(distance),round(coverage,3))
write('blocks.json',dict(**credit,origin=list(origin.coords[0]),blocks=sheets))

# Nine public Terrarium tiles. Heights describe regional relief predating
# construction; retain the source elevations, then grade the game separately.
images=[tuple(map(int,k.stem[3:].split('-'))) for k in root.glob('dem*.png')]
lo=np.min(images,axis=0)
hi=np.max(images,axis=0)
tiles=np.full(((hi[1]-lo[1]+1)*256,(hi[0]-lo[0]+1)*256),np.nan)
for i,j in images:
    a,b=(np.array((i,j))-lo)*256
    src=np.array(Image.open(root/f'dem{i}-{j}.png').convert('RGB'),float)
    tiles[b:b+256,a:a+256]=src.dot([256,1,1/256])-32768
assert np.all(np.isfinite(tiles))
smoothed=gaussian_filter(tiles,9)
def height(e,n):
    x,y=101.7029+e/111184.4,2.8329+n/110577.0
    u=((x+180)/360*16384-lo[0])*256-.5
    v=((1-math.asinh(math.tan(math.radians(y)))/math.pi)*8192-lo[1])*256-.5
    return round(float(map_coordinates(smoothed,[[v],[u]],order=1,mode='nearest')[0]),1)


write('terrain.json',dict(source="AWS Terrain Tiles, Mapzen, SRTM, GMTED2010",zoom=14,
    lower=-1500,interval=60,values=[[height(*en((x,z))) for x in range(-1500,1501,60)]
                                     for z in range(-1500,1501,60)]))
