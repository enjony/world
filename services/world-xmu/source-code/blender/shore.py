"""Editable ground, coastal viaducts, paths and banks. Local metres, ENU."""
import json, math, os, subprocess
import numpy as np
from pathlib import Path
from functools import lru_cache

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from relief_solid import ground_tracks

ROOT=Path(__file__).resolve().parents[2]
OSM=json.loads((ROOT/'data/osm/siming.json').read_bytes())
# The visual shoreline, stone cap, shallows and the game share the corrected inlet.
# Preserve the source survey and match both ends despite simplification differences.
from watersports import FRAME
inlet = dict(OSM["water"])[152570681]
bank = FRAME["eastBank"]
first, last = inlet.index(bank[0]), inlet.index(bank[-1])
assert first < last
inlet[first:last + 1] = bank
STAGE=ROOT/'artifacts/rebuild'
# Include every building in the extract, but clip roads continuing to other districts.
W,E,S,N=-2300,1780,-930,1750
UP=Vector((0,0,1))

@lru_cache(None)
def finish(name, rgb, rough=.78):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.diffuse_color=(*rgb,1)
    bsdf=mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value=mat.diffuse_color
    bsdf.inputs['Roughness'].default_value=rough
    return mat

class Batch:
    def __init__(self):
        self.v=[];self.f=[]
    def face(self,pts):
        n=len(self.v)
        self.v.extend(pts)
        self.f.append(tuple(range(n,len(self.v))))
    def sheet(self,contour,height,base=None):
        points=[Vector((x,y,height)) for x,y in contour]
        n=len(points)
        offset=len(self.v)
        self.v.extend(points)
        if base is not None:self.v.extend((x,y,base)for x,y in contour)
        for tri in tessellate_polygon([points]):
            a,b,c=[points[i]for i in tri]
            if (b-a).cross(c-a).z<0:tri=tri[::-1]
            self.f.append([offset+i for i in tri])
            if base is not None:self.f.append([offset+n+i for i in reversed(tri)])
        if base is not None:
            ccw=sum(u.x*v.y-u.y*v.x for u,v in zip(points,points[1:]+points[:1]))>0
            for j in range(n):
                a,b=offset+j,offset+(j+1)%n
                if not ccw:a,b=b,a
                self.f.append([a,a+n,b+n,b])
    def strip(self, pts, size, z=0,offset=0,depth=0):
        # Bisect every corner once. Sharing the sections avoids cracks on bends.
        path=[]
        for p in pts:
            if not path or (p-path[-1]).xy.length>.0001:path.append(p)
        if len(path)<2:return
        normals=[]
        for a,b in zip(path,path[1:]):
            normals.append(UP.cross(b-a).normalized())
        start=len(self.v)
        for j,p in enumerate(path):
            a=normals[max(0,j-1)]
            b=normals[min(j,len(normals)-1)]
            direction=(a+b).normalized()
            if direction.length<.001:direction=b
            direction/=max(.62,direction.dot(b))
            center=p+direction*offset+UP*z
            l,r=center+direction*(size/2),center-direction*(size/2)
            i=len(self.v)
            self.v.extend([l,r])
            if depth:self.v.extend([r-UP*depth,l-UP*depth])
            if j==0:continue
            count=4 if depth else 2
            for k in range(4 if depth else 1):
                u,v=i+k,i+(k+1)%count
                self.f.append((u-count,v-count,v,u))
        if depth:
            self.f.extend([(start+3,start+2,start+1,start),(i,i+1,i+2,i+3)])
    def pier(self,c):
        i=len(self.v)
        for h,r in [(-2.3,.94),(.25,.91),(5.2,.86),(6.55,2.52),(6.73,2.52)]:
            for j in range(12):
                a=math.tau*j/12
                self.v.append((c.x+r*math.cos(a),c.y+r*math.sin(a),h))
        for k in range(4):
            for j in range(12):
                u,v=i+k*12+j,i+k*12+(j+1)%12
                self.f.append((u,v,v+12,u+12))
        self.f.extend([tuple(range(i+11,i-1,-1)),tuple(range(i+48,i+60))])
    def emit(self,folder,name,color,rough=.78):
        if not self.f:return
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.materials.append(finish(name,color,rough))
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        folder.objects.link(obj)
        obj.color=(*color,1)
        return obj


def tide(folder, shore):
    """A vertex painted sea shelf. Signed distances stay fixed in site coordinates."""
    x,y=np.meshgrid(np.linspace(W,E,341),np.linspace(S,N,225))

    distance=np.full_like(x,600)
    for (a,b),(c,d) in zip(shore,shore[1:]):
        # Restrict the distance evaluation to each segment's nearshore box.
        lo=np.searchsorted(x[0], min(a,c)-420)
        hi=np.searchsorted(x[0], max(a,c)+420)
        bottom=np.searchsorted(y[:,0],min(b,d)-420)
        top=np.searchsorted(y[:,0],max(b,d)+420)
        patch=np.s_[bottom:top,lo:hi]
        u,v=x[patch]-a,y[patch]-b
        dx,dy=c-a,d-b
        t=np.clip((u*dx+v*dy)/max(.01,dx*dx+dy*dy),0,1)
        distance[patch]=np.minimum(distance[patch],np.hypot(u-t*dx,v-t*dy))
    shallow=np.exp(-distance/77)
    waves=(np.sin(.046*x+.153*y)+np.sin(.09*x-.231*y)+np.sin(.034*x+.221*y))*.024
    high=np.stack([x,y,-1.51+waves],axis=2).reshape(-1,3)
    ids=np.arange(x.size).reshape(x.shape)
    quads=np.stack((ids[:-1,:-1],ids[:-1,1:],ids[1:,1:],ids[1:,:-1]),axis=2)
    batch=Batch()
    batch.v=high.tolist()
    batch.f=quads.reshape(-1,4).tolist()
    obj=batch.emit(folder,'厦门湾 · 潮色',(.038,.276,.346),.37)
    color=np.ones((x.size,4),dtype=np.float32)
    color[:,:3]=((np.array([.033,.207,.298])+shallow.reshape(-1,1)*[.151,.286,.154])*
                  (1+waves.reshape(-1,1)+.03*np.sin(.03*x+.015*y).reshape(-1,1)))
    attr=obj.data.color_attributes.new(name='海色',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',color.ravel())
    graph=obj.data.materials[0].node_tree
    rgb=graph.nodes.new('ShaderNodeVertexColor')
    rgb.layer_name=attr.name
    graph.links.new(rgb.outputs['Color'],graph.nodes['Principled BSDF'].inputs['Base Color'])
    obj['source']='Illustrative colour and small surface waves, no measured depths'


def junctions(folder, rows, data, seams):
    north=lambda ring:[(x,-z) for x,z in ring]
    raw=dict(rows=rows,seams=seams,land=north(OSM['land'][:-2]),sand=[north(s) for s in OSM['sand']],
             buildings=[north(s) for i,h,s in OSM['buildings'] if data['datum'][str(i)]<.05
                        and i not in (1362798450,560033609)],water=[north(s) for i,s in OSM['water']])
    python=os.environ.get('XMU_PYTHON',str(ROOT/'.agents/.venv/bin/python'))
    result=json.loads(subprocess.check_output([python,str(Path(__file__).with_name('paving.py'))],
                        input=json.dumps(raw).encode()))
    elevations=dict(road=(.12,'路口 · 沥青路面',(.194,.208,.207)),
                    walk=(.076,'路口 · 步行道',(.655,.566,.425)),
                    curb=(.188,'路口 · 花岗岩收边',(.50,.493,.44)),
                    wet=(-.085,'白城 · 湿沙',(.58,.452,.256)),
                    foam=(-1.407,'白城 · 潮线',(.51,.734,.68)),
                    apron=(-.081,'楼间铺地 · 散水',(.525,.506,.415)))
    for key,(height,label,tint) in elevations.items():
        points,faces=result[key]
        batch=Batch()
        batch.v=[(x,y,height) for x,y in points]
        batch.f=faces
        obj=batch.emit(folder,label,tint)
        obj['source']='Estimated edge widths, local ENU m'
    return len(rows)

def reservoir_finish(obj, ring):
    """Pack a static, georeferenced shallow-water tint. Keep the lake plane level."""
    edge = np.asarray([(x, -z) for x,z in ring], dtype=np.float32)
    low, high = edge.min(axis=0)-1, edge.max(axis=0)+1
    size = 768
    u, v = np.meshgrid(*[np.linspace(a, b, size, dtype=np.float32) for a,b in zip(low,high)])
    distance = np.full_like(u, 18)
    for (x,y),(a,b) in zip(edge, np.roll(edge, -1, axis=0)):
        dx, dy = a-x, b-y
        if dx*dx+dy*dy < 1e-6:
            continue
        # Evaluate only the strip influenced by this section of the bank.
        start = np.maximum(0, np.floor((np.minimum((x,y),(a,b))-18-low)/(high-low)*size)).astype(int)
        end = np.ceil((np.maximum((x,y),(a,b))+18-low)/(high-low)*size).astype(int)
        band = np.s_[start[1]:end[1], start[0]:end[0]]
        px, py = u[band]-x, v[band]-y
        t = np.clip((px*dx+py*dy)/(dx*dx+dy*dy),0,1)
        distance[band] = np.minimum(distance[band], np.hypot(px-t*dx,py-t*dy))
    shallow = np.exp(-distance/5)
    ripple = (np.sin(v*6.7+u*.98+np.sin(u*1.6)) + np.sin(v*4.1-u*1.7+np.cos(v*1.9)))*.015
    ripple += np.sin(u*.36+v*.16)*.009
    pixels = np.stack([.18+.21*shallow+ripple, .48+.12*shallow+ripple,
                       .46+.025*shallow+ripple, np.ones_like(u)],axis=2)
    image=bpy.data.images.new('思源谷 · 岸水渐变',size,size,alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    mesh=obj.data
    uv=mesh.uv_layers.new(name='Lake ENU')
    for loop in mesh.loops:
        uv.data[loop.index].uv=(np.asarray(mesh.vertices[loop.vertex_index].co[:2])-low)/(high-low)
    graph=mesh.materials[0].node_tree
    node=graph.nodes.new('ShaderNodeTexImage')
    node.image=image
    graph.links.new(node.outputs['Color'],graph.nodes['Principled BSDF'].inputs['Base Color'])
    obj['water_tint']='Illustrative shoreline distance and surface ripples, not bathymetry'

def coast(folder):
    rim=[(W,S),(E,S),(E,N),(W,N)]
    plinth=Batch();plinth.sheet(rim,-7,-31)
    plinth.emit(folder,'基座 · 深青石',(.037,.08,.086))
    edge=Batch();edge.sheet(rim,-5,-7)
    edge.emit(folder,'基座 · 黄铜压边',(.57,.37,.15),.35)
    sea=Batch();sea.sheet(rim,-1.62,-5)
    sea.emit(folder,'厦门湾',(.057,.31,.376),.32)
    shore=[(x,-z)for x,z in OSM['land'][:-2] if x<E and -z>S]
    tide(folder,shore)
    ground=Batch()
    ground.sheet([(W,shore[0][1]),*shore,(E,shore[-1][1]),(E,N),(W,N)],-.25,-3)
    ground.emit(folder,'思明及海韵 · 地坪',(.35,.48,.275))
    beach=Batch()
    for poly in OSM['sand']:beach.sheet([(x,-z)for x,z in poly],-.11,-1.65)
    beach.emit(folder,'白城 · 潮间沙岸',(.79,.636,.386))
    rings=json.loads((STAGE/'astra/insets.json').read_bytes())
    banks,shoreline=Batch(),Batch()
    for key,ring in OSM['water']:
        lake=Batch()
        z=41.055 if key==152570681 else -.015
        parts=rings.get(str(key),{})
        for piece in parts.get('triangles',[ring]):
            lake.sheet([(x,-y)for x,y in piece],z)
        obj=lake.emit(folder,'水域 · '+str(key),(.061,.328,.32),.24)
        obj['osm_id']=str(key)
        if key==152570681:
            reservoir_finish(obj,ring)
        for bank in [ring,*parts.get('holes',[])]:
            line=[Vector((x,-y,z)) for x,y in bank+[bank[0]]]
            banks.strip(line,1.18,.165,depth=.68)
            shoreline.strip(line,1.76,.02)
    banks.emit(folder,'岸线 · 石砌压顶',(.60,.53,.377))
    shoreline.emit(folder,'岸线 · 浅水',(.139,.437,.391),.32)

def streets(folder,data):
    rows=[r for r in OSM['roads'] if OSM['tags'][str(r[0])].get('tunnel','no')=='no']
    tracks=ground_tracks(data)
    assert len(tracks)==len(rows)+1
    ids=[i for i,*_ in rows]+[152575078]
    elevated={i for i,_,bridge,_ in rows if bridge}
    # Match scenery.ts at Baicheng. The unadjusted north carriageway intersects
    # the gate. Taper the 12 m offset back to the surveyed road near the tunnel.
    # Keep the resampled sections for baicheng.build's footbridge clearance test.
    adjusted={}
    for (width,line),key in zip(tracks,ids):
        if key not in (152446094,152446096):continue
        for point in line:
            x=point[0]
            point[1]-=12*max(0,min(1,(x+350)/38,(-248-x)/24))
        adjusted[key]=[(x,-y) for x,y,_ in line]
    data['roads']=[[key,w,h,adjusted.get(key,path)] for key,w,h,path in rows]
    road,walk,curb,paint,deck,rail,piers= [Batch() for _ in range(7)]
    # Include estimated Haiyun routes without promoting them to OSM ways.
    plan=json.loads((STAGE/'plan.json').read_bytes())
    extra=plan['context']['tracks'][-8:]
    drawn=[];count=0;level=[];seams=[]
    for (w,line),key in zip(tracks+extra,ids+[None]*len(extra)):
        if key==308027982:continue # dedicated Baicheng arch and cable assembly
        if key in [1329802045,1329802046]:w=8
        bridge=key in elevated
        path=[Vector(v) for v in line if W+6<v[0]<E-6 and S+6<v[1]<N-6]
        if len(path)<2:continue
        if key:drawn.append(key)
        if key==155228882:
            # A steep shortcut touches the same OSM vertex as the tunnel axis.
            # Split it at the two shoulders so no diagonal slab crosses the arch.
            walk.strip(path[:3],w,-.042,depth=.55)
            path=path[4:]
        if key in (151338238,127162237):
            # The architectural kit includes the final 9 m of pavement, road
            # markings and speed bumps. Meet the pavement below their surfaces.
            path[-1].z=.024
            path[-2].z=.029
        stripe_path=path
        if key in (166300027,127162244):
            # Haibin and Dongqu join the flat coastal road, then climb inland.
            # Union the level approach with the junction to avoid coplanar faces.
            end=next((i for i,p in enumerate(path) if abs(p.z-.12)>=.0001),len(path))-1
            if 0<end<len(path)-1:
                level.append([w,[list(p.xy) for p in path[:end+1]]])
                seams.append([*path[end].xy,w])
                path=path[end:]
        flat=not bridge and all(abs(p.z-.12)<.0001 for p in path)
        if flat:level.append([w,[list(p.xy) for p in path]])
        if bridge:
            if key in (152446094,152446096):
                # These two bridge segments join the omitted Baicheng trunk
                # tunnel. Close the exposed box girders at the model boundary.
                end=0 if key==152446094 else -1
                p=path[end]; inward=(path[1 if end==0 else -2]-p).normalized()
                start=p-inward*2.4
                for side in (-1,1):
                    deck.strip([start,p],.88,1.68,side*(w/2-.44),10.1)
                deck.strip([start,p],w-1.74,-.88,depth=8.5)
            deck.strip(path,w,.0,depth=.9)
            road.strip(path,w-.35,.024)
            for side in [-1,1]:
                rail.strip(path,.21,.84,side*(w/2-.12),.85)
                paint.strip(path,.12,.045,side*(w/2-.57))
            gap=9
            for a,b in zip(path,path[1:]):
                gap-=(b-a).length
                if gap>0:continue
                gap+=33
                if -265<b.x<-249 and 167<-b.y<187:continue
                piers.pier(b);count+=1
        elif not flat:
            shift=-.042 if w<5 else (-.02 if w<9 else 0)
            (walk if w<5 else road).strip(path,w,shift,depth=.55)
            if w>=5 and key not in (151338238,127162237):
                for side in [-1,1]:
                    curb.strip(path,.25,shift+.085,side*(w/2-.12),.17)
        if bridge or w>=8:
            for j,(a,b) in enumerate(zip(stripe_path,stripe_path[1:])):
                if j%2==0:paint.strip([a,a.lerp(b,.77)],.128,.048)
    # Estimated links from the South Gate forecourt to Daxue Road and the
    # campus footpath, and from the apartment passage to the rear side road.
    # Match gatePaving() in scenery.ts. Keep these separate from the OSM ways.
    gates={g['id']:g for g in plan['gates']}
    links=[
        ('south',15.6,[(0,15.3),(0,28.5)]),
        ('south',4.2,[(0,-6.9),(0,-11.5),(8.5,-11.5)]),
        ('apartments',4.6,[(0,-14),(0,-20.5),(-14,-20.5)]),
    ]
    for key,width,path in links:
        g=gates[key]
        c,s=math.cos(g['yaw']),math.sin(g['yaw'])
        level.append([width,[[g['x']+u*c+v*s,-g['z']+u*s-v*c] for u,v in path]])
    merged=junctions(folder,level,data,seams)
    road.emit(folder,'道路 · 车道',(.20,.215,.212))
    walk.emit(folder,'步行道 · 细砂岩',(.69,.605,.47))
    curb.emit(folder,'路缘 · 花岗岩',(.512,.503,.44))
    paint.emit(folder,'道路 · 标线',(.89,.824,.636))
    deck.emit(folder,'演武及沿海高架 · 箱梁',(.42,.451,.422))
    rail.emit(folder,'沿海高架 · 外侧护栏',(.745,.757,.687))
    piers.emit(folder,'沿海高架 · 支座',(.447,.473,.454))
    return dict(ways=drawn,mergedAtGrade=merged,piers=count,estimated_paths=len(extra)+len(links),carriageway_width_overrides_m={'1329802045':8,'1329802046':8},deck_level_m=7.6)
