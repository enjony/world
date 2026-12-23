"""Xiang'an survey model. Run with Blender 4.5 in background."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
out = root / 'models'
# Coordinates on the 1:2 crop from pixel (1400,3060), angle counterclockwise.
sites = [
    ('学武楼',1134,151,-6,94,163,4),
    ('坤銮楼',1004,142,-5,99,158,4),
    ('文宣楼',695,197,21,91,137,4),
    ('主楼群5号楼',573,229,21,98,158,4),
    ('主校门·南广场',872,348,6,138,210,0),
    ('黄朝阳楼',354,305,8,195,77,5),
    ('周隆泉楼',1348,157,8,190,111,5),
    ('新工科大楼',(2858-1400)/2,(1006-3060)/2,0,130,78,6),
]
sites.append(("轴线参照 · 德旺图书馆与管委会",846,147,7,112,162,8))
scale = 600 / 686
palette = dict(stone='e7ddcc',trim='fff6e6',tile='bd4127',ridge='ef7447',
               glass='234657',brick='934b39',metal='50616a',water='358e90',
               turf='648944',pave='cbb8a4',dark='493733',gold='cea258')
scene = bpy.context.scene
bpy.context.preferences.filepaths.save_version = 0

def solid(part, color, points, faces):
    verts, polys = geometry.setdefault((part,color),([],[]))
    offset = len(verts)
    verts.extend(points)
    polys.extend(tuple(offset+i for i in f) for f in faces)

cube = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]

def box(part,c,x,y,z,w,d,h):
    solid(part,c,[(x+i*w/2,y+j*d/2,z+k*h) for k in (0,1)
                  for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],cube)

def prism(part,c,profile,y,d):
    n=len(profile)
    solid(part,c,[(x,t,z) for t in (y-d/2,y+d/2) for x,z in profile],
          [tuple(range(n)),tuple(reversed(range(n,2*n)))] +
          [(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)])

def roof(x,y,z,w,d):
    # Hipped tile roof with a second, shallower eave pitch.
    for level in range(2):
        a,b=w/2+1.25,d/2+1.25
        r=min(a,b)*.94
        rings=[]
        for t in (level*.22,.22 if level==0 else 1):
            rings.extend((x+i*(a-r*t),y+j*(b-r*t),z+r*(.28*t if t<=.22 else .48*t-.044))
                         for i,j in ((-1,-1),(1,-1),(1,1),(-1,1)))
        solid('坡屋面','tile',rings,cube)
    if detail:
        box('脊饰','ridge',x,y,z+r*.436-.1,2*(a-r)+.45,2*(b-r)+.38,.32)
        box('挑檐','trim',x,y,z-.32,w+2.52,d+2.52,.33)
        for s in (-1,1):
            for i in range(round(w/2)):
                box('檐托','stone',x-w/2+1+i*2,y+s*(d/2+.42),z-.77,.26,1,.48)

def wing(x,y,w,d,f,hip=True):
    h=f*4.2+.8
    box('主体','stone',x,y,0,w,d,h)
    if hip:
        roof(x,y,h,w,d)
    else:
        box('平屋面','trim',x,y,h,w+.8,d+.8,.55)
    if not detail:
        return
    box('勒脚','pave',x,y,0,w+.48,d+.48,.78)
    for k in range(f):
        z=.8+4.2*k
        box('层间线脚','trim',x,y,z,w+.48,d+.48,.24)
        for side in (-1,1):
            for swap,L,B in ((False,w,d),(True,d,w)):
                def panel(part,c,t,u,v,width,depth,height):
                    p=side*(B/2+u)
                    if swap:
                        box(part,c,x+p,y+t,v,depth,width,height)
                    else:
                        box(part,c,x+t,y+p,v,width,depth,height)
                n=max(2,round(L/4))
                for j in range(n):
                    t=L*((j+.5)/n-.5)
                    bw=L/n*.62
                    panel('窗套','trim',t,.08,z+.79,bw+.32,.22,2.84)
                    panel('玻璃','glass',t,.21,z+.96,bw,.08,2.48)
                    panel('窗棂','metal',t,.27,z+.96,.075,.08,2.48)
                    panel('窗棂','metal',t,.27,z+2.8,bw,.08,.08)
                    panel('窗台','stone',t,.25,z+.74,bw+.46,.48,.18)
                    if idx>=5 and j:
                        panel('遮阳竖肋','brick',t-L/n/2,.33,z,.36,.78,4.17)

def portal(y,f):
    h=f*4.2+.8
    box('门楼','trim',0,y-1,0,14,3,h)
    prism('山花','trim',[(-8,h-.1),(8,h-.1),(0,h+5)],y-1,4)
    if not detail:
        return
    prism('山花','pave',[(-6,h+.3),(6,h+.3),(0,h+4.1)],y-3.05,.2)
    for radius,c,depth in [(1.2,'trim',3.2),(.85,'glass',3.31)]:
        prism('圆窗',c,[(radius*math.cos(t*math.pi/16),h+1.8+radius*math.sin(t*math.pi/16))
                       for t in range(32)],y-depth,.14)
    for radius,c,depth in [(4,'pave',2.6),(3.42,'dark',2.77),(3.12,'glass',2.88)]:
        arc=[(radius*math.cos(t*math.pi/24),4.1+radius*math.sin(t*math.pi/24)) for t in range(25)]
        prism('拱券',c,[(-radius,.75),(radius,.75)]+arc,y-depth,.24)
    for i in range(-2,3):
        box('门框','gold',i*1.3,y-3.05,.78,.095,.16,3.55)
    box('门框','gold',0,y-3.05,4.3,6.22,.16,.13)
    box('门廊','glass',0,y-2.6,8.5,10,.3,h-9.5)
    for i in range(-3,4):
        box('壁柱','stone',i*1.8,y-2.95,8,.51,.8,h-8)
        box('柱头','trim',i*1.8,y-2.95,h-.86,.88,1,.64)
    for s in (-1,1):
        box('门墩','stone',s*5.5,y-2.86,0,2,1.1,8)
    for i in range(6):
        box('踏步','pave',0,y-4.8+i*.37,0,15-i*.33,.4,.14*(i+1))

def plaza():
    box('铺地','pave',0,0,-.3,116,183,.3)
    for s in (-1,1):
        for j in range(2):
            x=s*(39+14*j)
            h=12-2*j
            box('校门石柱','stone',x,-78,0,6,6,h)
            box('压顶','trim',x,-78,h,7.4,7.4,.84)
            if detail:
                box('石柱嵌板','brick',x,-81.1,1.1,3.5,.26,h-2)
                box('柱座','pave',x,-78,0,7,7,1)
                box('压顶','pave',x,-78,h-.8,6.8,6.8,.65)
        box('侧门','stone',s*46,-78,8,9,3,1.2)
        box('池岸','trim',s*39,4,0,19,68,.35)
        box('水面','water',s*39,4,.36,16,65,.04)
        if detail:
            for j in range(9):
                box('绿篱','turf',s*52,4+(j-4)*8,0,5,7.6,.82)
            for j in range(4):
                box('喷泉','trim',s*39,4+(j-1.5)*14,.4,1.5,1.5,.25)
    for j in range(4):
        box('升旗台','brick',0,-29,.18*j,20-j,7-.6*j,.18)
    box('旗杆','metal',0,-29,.72,.25,.25,26)
    box('草坪','turf',0,43,0,20,18,.18)
    if detail:
        for j in range(29):
            box('铺地分缝','stone',0,j*6-84,0,115,.13,.015)
        with bpy.data.libraries.load(str(root.parent/'world-xmu/models/chen-jiageng.blend')) as (src,dst):
            dst.collections=['群贤广场 · 陈嘉庚铜像']
        statue=bpy.data.objects.new('陈嘉庚雕像 · 思明代用',None)
        statue.instance_type='COLLECTION'
        statue.instance_collection=dst.collections[0]
        group.objects.link(statue)
        statue.parent=anchor
        statue.location=(0,43,.18)
    else:
        box('雕像占位','stone',0,43,0,2,2,6.5)

def build():
    if idx==4:
        plaza()
    elif idx<4:
        depth=17
        count=3 if idx in (0,2,3) else 2
        step=(D-depth)/count
        lines=[-D/2+depth/2+i*step for i in range(count+1)]
        for j,y in enumerate(lines):
            wing(0,y,W,depth,F+(j==1 and idx!=3))
        for j in range(count):
            gap=step-depth
            for s in (-1,1):
                wing(s*(W/2-8-(j%2)*4),(lines[j]+lines[j+1])/2,12,gap,F-1)
        portal(-D/2,F)
    elif idx==8:
        for y in (-D/2+12,0,D/2-12):
            wing(0,y,W*.62,24,8)
            for s in (-1,1):
                wing(s*W*.405,y,W*.19,24,4)
        if detail:
            box("中轴门厅","glass",0,-D/2-1,0,18,2,10)
            for x in range(-10,11,4):
                box("中轴石柱","trim",x,-D/2-2,0,.95,1.4,11)
            box("门廊","stone",0,-D/2-2,11,24,4,.8)
        for s in (-1,1):
            for j in (-1,1):
                wing(s*W*.28,j*(D/4-6),13,D/2-36,5)
    elif idx==5:
        for y in (-D/2+14,D/2-14):
            wing(0,y,W,28,F)
        for x in (-W/2+9,0,W/2-9):
            wing(x,0,18,D-56,F-1)
        portal(-D/2,F)
    elif idx==6:
        wing(0,-D/2+12,W,24,F)
        if detail:
            box("主入口","glass",0,-D/2-.8,0,14,1.6,8.8)
            box("雨棚","trim",0,-D/2-2,5,18,5,.55)
            for x in (-7,7):
                box("门柱","stone",x,-D/2-3,0,.8,.8,5)
        wing(-W*.27,D/2-12,W*.46,24,F)
        wing(W*.23,13,W*.54,22,F)
        for x in (-W/2+8,-W*.08,W/2-8):
            length=D-48 if x<0 else D/2-22
            wing(x,-D/2+24+length/2,16,length,F-1)
    else:
        wing(0,16,W,35,F,False)
        wing(0,-17,W-14,31,F)
        for s in (-1,1):
            wing(s*(W/2-6),-17,12,31,F+1,False)
        if detail:
            for i in range(6):
                box('设备间','metal',(i-2.5)*16,17,F*4.2+1.4,10,7,2.6)
            box('门厅','glass',0,-33,0,21,2,10)
            box('雨棚','trim',0,-36,6,24,8,.5)

def flush():
    for (part,c),(v,p) in geometry.items():
        mesh=bpy.data.meshes.new(part)
        mesh.from_pydata(v,[],p)
        mesh.update()
        assert not mesh.validate(),part
        obj=bpy.data.objects.new(part,mesh)
        group.objects.link(obj)
        obj.parent=anchor
        mesh.materials.append(materials[c if detail else 'trim'])

def camera(name,position,target,size):
    cam=bpy.data.cameras.new(name)
    cam.type='ORTHO'
    cam.ortho_scale=size
    cam.clip_end=5000
    obj=bpy.data.objects.new(name,cam)
    scene.collection.objects.link(obj)
    obj.location=position
    obj.rotation_euler=(Vector(target)-Vector(position)).to_track_quat('-Z','Y').to_euler()
    scene.camera=obj
    return obj

for detail in (False,True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.render.engine='BLENDER_WORKBENCH'
    scene.render.resolution_percentage=100
    scene.render.resolution_x=scene.render.resolution_y=900
    scene.view_settings.view_transform='Standard'
    scene.render.film_transparent=True
    scene.render.image_settings.color_mode="RGBA"
    shading=scene.display.shading
    shading.color_type='MATERIAL'
    shading.show_cavity=True
    shading.cavity_type='BOTH'
    shading.show_specular_highlight=False
    materials={}
    for key,value in palette.items():
        mat=bpy.data.materials.new(key)
        mat.diffuse_color=[(int(value[t:t+2],16)/255)**2.2 for t in (0,2,4)]+[1]
        materials[key]=mat
    groups=[]
    for idx,(name,u,v,angle,w,d,F) in enumerate(sites):
        group=bpy.data.collections.new(name)
        scene.collection.children.link(group)
        groups.append(group)
        anchor=bpy.data.objects.new(name,None)
        group.objects.link(anchor)
        anchor.location=((u-872)*scale,(348-v)*scale,0)
        anchor.rotation_euler.z=math.radians(angle)
        anchor['survey']='翔安 2024.09 规划图 · 高度推定'
        W,D=w*scale,d*scale
        geometry={}
        build()
        flush()
    camera('南广场上空',(73,-595,515),(-35,150,0),1190)
    scene.render.resolution_x=1600
    scene.render.resolution_y=880
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.clip_end=5000
                space.overlay.show_overlays=False
                space.shading.color_type='MATERIAL'
                space.region_3d.view_location=(0,150,0)
                space.region_3d.view_distance=720
                space.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
                space.region_3d.view_perspective='ORTHO'
    bpy.context.preferences.filepaths.save_version=0
    path=out/('xiang-an.blend' if detail else 'xiang-an-white.blend')
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(path))
    scene=bpy.context.scene
    assert len(scene.collection.children)==9
    print(path,len(scene.objects),sum(len(m.polygons) for m in bpy.data.meshes))
    if '--views' in sys.argv:
        scene.render.filepath=str(out/(path.stem+'.png'))
        bpy.ops.render.render(write_still=True)
        if not detail:
            continue
        camera("广场轴线",(39,-360,126),(-10,85,4),413)
        scene.render.filepath=str(out/"plaza.png")
        bpy.ops.render.render(write_still=True)
        camera("陈嘉庚铜像",(-1,27,5),(-4.5,42.8,3.3),14)
        scene.render.filepath=str(out/"statue.png")
        bpy.ops.render.render(write_still=True)
        scene.render.resolution_x=scene.render.resolution_y=900
        for i,(name,u,v,angle,w,d,f) in enumerate(sites[:8]):
            for g in scene.collection.children:
                g.hide_render=g.name!=name
            obj=bpy.data.objects[name]
            center=obj.location+Vector((0,0,12))
            for key,vec in [('front',(0,-500,0)),('right',(500,0,0)),('top',(0,0,500))]:
                offset=obj.rotation_euler.to_matrix()@Vector(vec)
                cam=camera(key,center+offset,center,max(w,d)*scale*1.14)
                if key=='top':
                    cam.rotation_euler=(0,0,math.radians(angle))
                scene.render.filepath=str(out/'views'/f'{i+1}-{key}.png')
                bpy.ops.render.render(write_still=True)
                bpy.data.objects.remove(cam,do_unlink=True)
