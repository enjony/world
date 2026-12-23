"""Compile local EN survey data to the existing campus chart.

The navigation register is small and required for deep links. Heavy geometry
lives in a separate, demand-loaded resource. All calculations are deterministic.
"""
import gzip
import json
import math
import numpy as np
from shapely import STRtree
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import nearest_points
from layout import DATA, SERVICE, plans, rotate

assets=SERVICE/'source-code/frontend-web-ux/src/assets'


def read(name):
    return json.loads((DATA/(name+'.json')).read_text())


def encode(value):
    return (json.dumps(value,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode()


control=read('control')
tr=np.array(control['chart'])
scale=control['scale']
streets=read('streets')
extra=read('interpretation')
landmarks={s['id']:s for s in plans()}
library=read('library')
venues=read("venues")
blocks=read("blocks")['blocks']


def chart(pt):
    a,b=pt
    return [round(float(a*v+b*w+c),2) for v,w,c in tr.T]


def local(code,xy):
    s=landmarks[code]
    a,b=rotate(*xy,s['angle'])
    return s['center'][0]+a,s['center'][1]+b


def street_faces(code):
    s=landmarks[code]
    p=s['poly']
    if code=='avenue':
        # The centre bay is open at ground level, except for the stairs.
        yield [(-s['width']/2,-12.9),(-8.4,-12.9),(-8.4,12.9),(-s['width']/2,12.9)]
        yield [(8.4,-12.9),(s['width']/2,-12.9),(s['width']/2,12.9),(8.4,12.9)]
        yield [(1.42,-7.43),(5.12,-7.43),(5.12,3.66),(1.42,3.66)]
    elif code=='erl':
        yield [p[i] for i in [13,3,4,5,6,7,8,9,10,11,12]]
        yield [(-56.89,-1.58),(-56.89,18.84),(3.82,16.14),(3.82,-4.72)]
        yield [(-6.22,-7),(0,-7),(0,-4),(-6.22,-4)]
        for x in (-8.25,-13.68):
            yield [(x-1.7,-13.64),(x+1.7,-13.64),(x+1.7,-12.88),(x-1.7,-12.88)]
    elif code in ('jasper','giverny','arena'):
        yield from (list(g.exterior.coords)[:-1] for g in [Polygon(p).buffer(-1.58,join_style=2)])
        if code=='giverny':
            for i in [1,5,11,15]:
                x=s['width']*((i+.5)/18-.5)
                y=-s['depth']/2-3.851
                yield [(x-1.2,y-.56),(x+1.2,y-.56),(x+1.2,y+.56),(x-1.2,y+.56)]
    else:
        yield p
        if code=='bell':
            yield [(-42.4,-7.85),(-7.64,-7.85),(-7.64,-5.87),(-42.4,-5.87)]
        if code=='tangerine':
            yield [(-24,-10.23),(-4,-10.23),(-4,-4.7),(-24,-4.7)]
        if code=='mall':
            yield [(-4,-103.841),(8.6,-103.841),(8.6,-93.02),(-4,-93.02)]


def line(r):
    return [round(a*10) for point in r for a in chart(point)]


def rings(rs):
    return [line(points) for points in rs]


buildings=streets['buildings']+read("footprints")['buildings']+extra['buildings']
areas=streets['areas']+extra['areas']
lots={i:Polygon(pts[0],pts[1:]) for i,k,h,pts in buildings}
water=[Polygon(pts[0],pts[1:]) for i,k,pts in areas if k=='water']
pavements=[LineString(pts) for i,k,layer,pts in streets['lines'] if k not in
           ('trees','drain','highway','rail','ramp') and not layer]
paths=STRtree(pavements)
obstacles=list(lots.values())+water
blocked=STRtree(obstacles)
positions=[]
directory=[]
signs=[]
hero=[]
for s in landmarks.values():
    code=s["id"]
    x,z=chart(s["center"])
    xx,xz=rotate(1,0,s["angle"])
    zx,zz=rotate(0,1,s["angle"])
    matrix=(np.array([[xx,xz],[zx,zz]])@tr[:2]).flatten().round(8).tolist()
    hero.append([code,x,z,*matrix,[line([local(code,q) for q in row]) for row in street_faces(code)]])


def stop(code,cn,en,kind,site,target,position,height,pitch,aliases=None):
    dest=np.array(position)
    center=np.array(target)
    ray=dest-center
    assert np.linalg.norm(ray)>1
    def free(xy):
        p=Point(xy)
        a,b=chart(xy)
        return (-1335<a<1175 and -1280<b<1060 and not len(
            blocked.query(p.buffer(1.818),predicate="intersects")) and
            all(p.distance(q)>3.1 for q in positions))
    # Try the photographic viewpoint, then the clear stretch of pavement
    # on the same side of the building. Reject sight lines through neighbours.
    for degree in (0,9,-9,17,-17,28,-28,47,-47,65,-65,85,-85,125,-125,180):
        for factor in (1,.82,.65,1.18,.46,1.41,.33,1.86,.25,2.61):
            v=np.array(rotate(*ray,math.radians(degree)))
            pos=center+factor*v
            if not free(pos):continue
            path=LineString([center,pos])
            if kind!="街区" and any(obstacles[j] is not lots.get(landmarks.get(site,{}).get("way")) and
                   not (not site and obstacles[j].buffer(.3).contains(Point(center))) and
                   path.intersection(obstacles[j]).length>1.78
                   for j in blocked.query(path,predicate='intersects')):continue
            break
        else: continue
        break
    else:
        raise ValueError((code,target,position))
    positions.append(Point(pos))
    at=chart(pos)
    to=chart(target)
    directory.append([code,cn,en,kind,site,*at,*to,round(height*scale,2),pitch,aliases or []])
    print(f'{code:<14} {at!s:<25} {to!s:<25} {math.dist(at,to):.2f}m {degree}°')


# Viewpoint, focus on the near wall, pitch. Keep specific anchors on the
# shopfronts instead of aiming through the east and west wings.
views={
    'avenue':('贝尔商业街',(-5,-42),(0,-14.88),.186),
    'bell':('贝尔公寓',(14,-51),(4,-17.96),.465),
    'olive':('橄榄公寓',(-23,-70),(0,-10.41),.391),
    'jasper':('贾斯珀广场',(-12,-39),(-5,-10.61),.169),
    'tangerine':('橘园公寓',(-44,-63),(-14,-10.41),.378),
    'giverny':('吉维尼步行街',(12,-43),(0,-10.09),.159),
    'mall':('KIP 购物中心',(15,-155),(10,-105.1),.142),
    'core':('CORE 商住楼',(3,-89),(9,-51),.357),
    'arena':('Arena 商街',(16,-53),(5,-12.3),.16),
    'erl':('沙叻丁宜站',(-38,-42),(-16,-7.59),.124)
}
for code,(label,eye,point,pitch) in views.items():
    s=landmarks[code]
    stop(code,label,s['name'],'建筑',code,local(code,point),local(code,eye),
         library[code]['height'],pitch,{'erl':['机场快线','地铁','高铁','KLIA Transit','车站'],
         'avenue':['Bell','贝尔大道','小吃街'],'mall':['商场','购物','KIP Mall']}.get(code))

for v in venues:
    host=v["site"]
    code=v["code"]
    aliases=[v['sign']]
    if code=="econsave":aliases.append("宜康省")
    if host in landmarks:
        x,y=v['xy']
        focus=local(host,(x,y))
        # Market signs are fixed on the front rail. The inset west
        # wing has a 12.7 m terrace between the wall and its sign.
        stand_off=15.5 if host=='mall' else 11.86
        eye=local(host,(x-.517,y-v['side']*stand_off))
        if code=="diy":
            # Mark the entrance under the edge of the canopy. The interior
            # unit is recessed and its door is not the street frontage.
            focus=local(host,(x,-97.94))
            eye=local(host,(x-7.7,-104.45))
        aliases.append(landmarks[host]['name'])
    else:
        point=Point(v["xy"])
        lot=next(i for i,p in lots.items() if p.contains(point))
        ring=list(lots[lot].exterior.coords)
        edges=[LineString([a,b]) for a,b in zip(ring,ring[1:]) if math.dist(a,b)>8.8]
        wall=min(edges,key=lambda l:l.distance(point))
        dist=min(wall.length-4.24,max(4.24,wall.project(point)))
        focus=np.array(wall.interpolate(dist).coords[0])
        dx,dy=np.diff(wall.coords,axis=0)[0]/wall.length
        normal=np.array([-dy,dx])
        if lots[lot].contains(Point(focus+normal)):
            normal=-normal
        eye=focus+normal*9.37
        signs.append([str(lot),code,v['sign'],v["finish"],*chart(focus),*chart(focus+normal)])
        host=''
    stop(code,v["name"],v["en"],v["kind"],host,focus,eye,4.31,.174,aliases)

compass={'N':'北','NE':'东北','E':'东','SE':'东南','S':'南','SW':'西南','W':'西','NW':'西北'}
block_names=['橄榄住宅区','广场商圈','莫奈花园','春庭住宅区','征阳大道','铁路车辆段',
             '庆典中心','车站广场','华丽山镇','华丽山大道','协和学院','购物中心街区',
             '征阳路绿地','华丽山西片区','橘园社区','南部产业园']
# Oblique views along the street, in the game chart. Keep each block's
# marker in its measured parcel. Visitors stand on the approach, including
# beside (never inside) the ERL depot and the mall's service frontage.
approaches={
    'e1':(426,-157,430,-71), 'e2':(737,-179,747,-122),
    'se2':(788,625,823,608), 's1':(-129,249,-86,252),
    's2':(-176,452,-162,498), 'sw1':(-329,105,-391,97),
    'sw2':(-979,596,-963,653), 'w1':(-711,-447,-598,-421),
    'w2':(-1177,-579,-1253,-582), 'nw1':(-831,-689,-798,-675)
}
for i,b in enumerate(blocks):
    area=Point(b["at"])
    closest=pavements[paths.nearest(area)]
    q=nearest_points(area,closest)[1]
    # Sidestep short radial vectors for points already on the path.
    if q.distance(area)<5:
        s=closest.project(q)
        q=closest.interpolate(s+18 if s<closest.length/2 else max(0,s-18))
    if q.distance(area)<3:q=Point(area.x+8,area.y+2)
    heading,idx=b['direction'],b['depth']
    label=compass[heading]+str(idx)+' · '+block_names[i]
    code=heading.lower()+str(idx)
    entry=q.coords[0]
    if code in approaches:
        x,z,u,v=approaches[code]
        entry=np.linalg.solve(tr[:2].T,np.array([x,z])-tr[2])
    stop(code,label,b['area'],'街区','',area.coords[0],entry,3,.044,
         [compass[heading]+'侧',heading+str(idx),'第'+str(idx)+'街区'])
    if code in approaches:
        x,z=directory[-1][5:7]
        directory[-1].append(round(math.atan2(x-u,z-v),5))

# Terrain tiles predate the streets. Blend them out under the existing
# survey and grade a flat apron around each measured site. Heights on a
# coarse 60 m lattice are decimetres relative to the campus, not AMSL.
dem=read('terrain')
heights=[]
for j,floor in enumerate(dem['values']):
    for i,h in enumerate(floor):
        x,z=i*60-1500,j*60-1500
        r=max(0,-x-610,x-490,-z-638,z-253)
        fade=min(1,r/330)
        level=max(0,h-19)*.411*fade*fade*(3-2*fade)
        for k,cx,cz,*_ in hero:
            if abs(cx-x)<(182 if k in ('avenue','mall','core') else 132) and abs(cz-z)<154:
                level=0
        heights.append(round(level*10))
(DATA/'grade.json').write_bytes(encode(heights))
(DATA/'directory.json').write_bytes(encode(directory))
roads=[[k,l,line(g)] for _,k,l,g in streets["lines"]]
region=dict(scale=scale,landmarks=hero,signs=signs,
            boundary=line(control["boundary"]),roads=roads,
            blocks={b['direction'].lower()+str(b['depth']):[rings(g) for g in b['polygons']]
                    for b in blocks},
            areas=[[k,rings(g)] for i,k,g in areas],
            buildings=[[str(i),k,round(h*scale,2),rings(g)] for i,k,h,g in buildings])
raw=encode(region)
compressed=gzip.compress(raw,compresslevel=9,mtime=0)
assert gzip.decompress(compressed)==raw
print(len(buildings),'buildings',len(roads),'roads',len(directory),'places',
      len(raw),'bytes',len(compressed),'compressed')
(assets/'sepang-region.bin').write_bytes(compressed)

# A reproducible planting and street lighting pass over the chart. Do not
# occlude a named entrance or lay a tree across a carriageway. Streets,
# buildings and parcels in the output above remain the original survey.
import random
from collections import defaultdict

rng=random.Random(377510)
def draw(g):
    return [chart(q) for q in g]


widths=dict(highway=9.4,avenue=7.8,street=6.6,ramp=5.8,lane=4.86,access=3.8,path=1.85,
            track=3.27,rail=3.21,drain=2.42)
curves=[(k,LineString(draw(pts))) for i,k,l,pts in streets["lines"] if k!="trees"]
parks=[Polygon(draw(pts[0]),[draw(p) for p in pts[1:]]).buffer(0) for i,k,pts in areas
       if k in ("park","forest","lawn")]
protected=[Polygon(draw(control["boundary"])).buffer(19.85)]
for v in directory:
    x,z=v[5:7]
    end=v[7:9] if len(v)==12 else (x-18*math.sin(v[-1]),z-18*math.cos(v[-1]))
    protected.append(LineString([(x,z),end]).buffer(6.8 if v[3]=="建筑" else 3.8))
# Preserve a second sightline to the high mall sign beside the entrance.
protected.append(LineString([next(r[5:7] for r in directory if r[0]=="mall"),
                             chart(local("mall",(39.,-118.02)))]).buffer(8.2))
protected.extend(Polygon(draw(g[0])).buffer(4.19 if k in landmarks else 2.06)
                 for _,k,h,g in buildings)
protected.extend(Polygon(draw(g[0])) for _,k,g in areas if k in ("water","parking","tennis","pitch","trackfield"))
protected.extend(g.buffer(widths[k]*.5+.82) for k,g in curves)
reserve=STRtree(protected)
grid=defaultdict(list)
stock=[]
def place(x,z,style,span):
    if x<-1460 or x>1290 or z<-1434 or z>1230:return
    if len(reserve.query(Point(x,z),predicate="intersects")):return
    a,b=math.floor(x/10),math.floor(z/10)
    for k in range(a-1,a+2):
        for l in range(b-1,b+2):
            if any((x-u)**2+(z-v)**2<(.462*(w+span))**2 for u,v,w in grid[k,l]):return
    grid[a,b].append((x,z,span))
    stock.extend([round(x*10),round(z*10),style,round(span*10)])


for kind,g in curves:
    if kind not in ('street','avenue','highway','lane','rail'):continue
    sides=[-1,1] if kind in ('street','avenue') else [1]
    for side in sides:
        for j,pos in enumerate(np.arange(5.1,g.length-3.8,13.61 if kind=="street" else 17.871)):
            x,z=g.interpolate(pos).coords[0]
            u,v=g.interpolate(pos+.376).coords[0]
            turn=math.atan2(v-z,u-x)
            lamp=(kind in ('avenue','street') and j%4==2)
            off=(widths[kind]*.5+(1.247 if lamp else 3.027 if kind=='street' else 2.474))*side
            style=2 if lamp else 1 if kind=="avenue" or j%7==4 else 0
            place(x-math.sin(turn)*off,z+math.cos(turn)*off,style,1.94 if lamp else rng.uniform(4.4,7.3))
for _,k,_,p in streets['lines']:
    if k!='trees':continue
    g=LineString(draw(p))
    for t in np.arange(1.,g.length,7.81):
        place(*g.interpolate(t).coords[0],0,rng.uniform(4.8,7.7))
for g in parks:
    l,t,r,b=g.bounds
    for j in range(round(g.area/113)):
        x,z=rng.uniform(l,r),rng.uniform(t,b)
        if g.contains(Point(x,z)):place(x,z,0,rng.uniform(5.1,9.3))
# Broken groves in open land between the surveyed street faces.
for _ in range(336):
    u,v=rng.uniform(-1430,1235),rng.uniform(-1400,1150)
    for j in range(rng.randint(4,14)):
        place(rng.gauss(u,13.2),rng.gauss(v,14.3),0,rng.uniform(5.6,10.13))
import struct
packed=gzip.compress(struct.pack(f'<{len(stock)}h',*stock),compresslevel=9,mtime=0)
(assets/'sepang-verges.bin').write_bytes(packed)
print('Planting and lights',len(stock)//4,len(packed))
