"""Lu Xun in Xiamen. Rebuild with Blender 4.5 in background mode, --python luxun.py.
Construction coordinates (cm): image right, toward the viewer, up from the shoe course.
The pedestal centre is the world origin. The portrait faces -Y (+Z in glTF).
"""
from pathlib import Path
from math import sin,cos,tau,pi,copysign,exp,sqrt,atan2
import bpy,bmesh,random,json,struct,sys
import numpy as np
from mathutils import Vector
from mathutils.noise import noise

ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.world=bpy.data.worlds.new("Overcast sky")
scene.world.color=(.154,.185,.205)
scene.render.engine='CYCLES'
scene.cycles.samples=13
scene.cycles.use_denoising=True
items=bpy.data.collections.new("鲁迅广场 · 石刻")
scene.collection.children.link(items)
random.seed(1881)
# A tile of interlocking quartz, feldspar and dark mica grains. Embed both
# maps in the GLB so the browser gets the same scale of surface relief.
def grain():
    count=384
    random_gen=np.random.default_rng(1926)
    n=random_gen.standard_normal((count,count))
    def blur(t):
        return sum(np.roll(t,(a,b),axis=(0,1)) for a,b in ((0,1),(0,-1),(-1,0),(1,0),(0,0)))/5
    small=blur(n)
    medium=blur(blur(small))
    overall=medium
    for _ in range(13): overall=blur(overall)
    dark=(small+1.27*medium<-.998)
    v=.79+.072*n+.124*small+.124*medium+.20*overall-.205*dark
    rgba=np.ones((*n.shape,4),dtype=np.float32)
    def image(name,linear):
        im=bpy.data.images.new(name,width=count,height=count,alpha=False)
        if linear: im.colorspace_settings.name='Non-Color'
        im.pixels.foreach_set(rgba.ravel())
        im.pack()
        return im
    rgba[:,:,:3]=np.clip(v[:,:,None]+np.stack((overall*.048,overall*.019,-overall*.043),axis=2),.07,1)**(1/2.2)
    granite=image("花岗岩 · 晶粒",False)
    height=.46*small+.25*medium+.084*n-.18*dark
    slope=np.stack([np.roll(height,-1,axis=i)-np.roll(height,1,axis=i) for i in (1,0)],axis=-1)
    rgba[:,:,:2]=.5-.47*slope
    rgba[:,:,2]=1
    rgba[:,:,:3]-=.5
    rgba[:,:,:3]*=.5/np.linalg.norm(rgba[:,:,:3],axis=2,keepdims=True)
    rgba[:,:,:3]+=.5
    return granite,image("花岗岩 · 凿痕",True)
albedo,normal=grain()
mats={}
for name,rgb in [('granite',0xe6e1d7),('cut',0xb9b2a7),('deep',0x6b6155),('stone',0x998d81),
                 ('grey',0x9a9b9d),('slab',0xc1bdb5),('gold',0xe6b34f)]:
    m=bpy.data.materials.new(name)
    m.use_nodes=True; m.use_backface_culling=True
    sh=m.node_tree.nodes.get("Principled BSDF")
    m.diffuse_color=sh.inputs["Base Color"].default_value=tuple(((rgb>>k&255)/255)**2.2 for k in (16,8,0))+(1,)
    sh.inputs["Roughness"].default_value=.46 if name in ('gold','grey') else .84
    if name!='gold':
        nodes=m.node_tree.nodes
        link=m.node_tree.links.new
        for img in (albedo,normal):
            tex=nodes.new('ShaderNodeTexImage')
            tex.image=img
            if img==albedo:
                mul=nodes.new('ShaderNodeMixRGB')
                mul.blend_type='MULTIPLY'; mul.inputs[0].default_value=1
                mul.inputs[2].default_value=m.diffuse_color
                link(tex.outputs[0],mul.inputs[1]); link(mul.outputs[0],sh.inputs['Base Color'])
                tex.location=(-960,330); mul.location=(-660,330)
            else:
                node=nodes.new('ShaderNodeNormalMap')
                node.inputs['Strength'].default_value=.42 if name in ('grey','slab') else .76
                link(tex.outputs[0],node.inputs['Color']); link(node.outputs[0],sh.inputs['Normal'])
                tex.location=(-960,30); node.location=(-660,30)
    mats[name]=m

def pt(x,y,z): return Vector((.01*x,-.01*y,.90+.01*z))
def sp(x,k): return copysign(abs(x)**k,x)
def bell(x,s): return exp(-(x/s)**2)
def sat(u): return min(1,max(0,u))
def smooth(u):
    u=sat(u)
    return u*u*(3-2*u)
def cubic(a,b,c,d,t):
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
def interpolate(rows,n):
    for i in range(len(rows)-1):
        line=list(zip(rows[max(i-1,0)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)]))
        for j in range(n): yield [cubic(*v,j/n) for v in line]
    yield rows[-1]

def model(name,v,f,mat='granite',soft=True):
    me=bpy.data.meshes.new(name)
    me.from_pydata([pt(*p) for p in v],[],f)
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mats[mat])
    for face in me.polygons: face.use_smooth=soft and len(face.vertices)<=4
    me.update()
    uv=me.uv_layers.new(name='Stone')
    size=.49 if mat in ('stone','grey','slab') else .42
    for face in me.polygons:
        nx,ny,nz=[abs(x) for x in face.normal]
        for i in face.loop_indices:
            x,y,z=me.vertices[me.loops[i].vertex_index].co
            a,b=((x,y) if nz>max(nx,ny) else ((y,z) if nx>ny else (x,z)))
            uv.data[i].uv=(a/size,b/size)
    obj=bpy.data.objects.new(name,me)
    items.objects.link(obj)
    return obj
def loft(name,rings,mat='granite',soft=True):
    n=len(rings[0]); v=[p for rr in rings for p in rr]
    f=[(j+i,j+(i+1)%n,j+n+(i+1)%n,j+n+i) for j in range(0,len(v)-n,n) for i in range(n)]
    f.extend([list(range(n)),list(range(len(v)-n,len(v)))])
    return model(name,v,f,mat,soft)
def profile(name,rows,mat='granite',n=40,steps=3,k=1,shape=None):
    rings=[]
    for z,x,y,w,d in interpolate(rows,steps):
        rr=[]
        for j in range(n):
            a=tau*j/n
            u=x+w*sp(sin(a),k)
            v=y+d*sp(cos(a),k)
            rr.append(shape(u,v,z,a) if shape else (u,v,z))
        rings.append(rr)
    return loft(name,rings,mat)
def sweep(name,rows,mat='granite',steps=3,n=12,axis=(0,1,0),k=1,shape=None):
    rows=list(interpolate([(*p,p[-1]) if len(p)==4 else p for p in rows],steps))
    v=Vector(axis); rings=[]
    for j,row in enumerate(rows):
        p=Vector(row[:3])
        tangent=(Vector(rows[min(len(rows)-1,j+1)][:3])-Vector(rows[max(j-1,0)][:3])).normalized()
        u=tangent.cross(v).normalized(); v=u.cross(tangent).normalized()
        rr=[]
        for i in range(n):
            a=tau*i/n
            loc=p+v*(row[3]*sp(cos(a),k))+u*(row[4]*sp(sin(a),k))
            rr.append(shape(p,loc,j/(len(rows)-1),a) if shape else loc)
        rings.append(rr)
    return loft(name,rings,mat)
def oval(name,pos,r,mat='granite',n=16):
    return profile(name,[(pos[2]+r[2]*sin(a),*pos[:2],r[0]*cos(a),r[1]*cos(a)) for j in range(n//2+1) for a in [pi*(2*j/n-.5)*.997]],mat,n,1)

def slab(name,z,h,w,d,taper,material):
    rings=[]
    for dz,offset in ((0,.9),(.85,0),(h-1,taper),(h,taper+1)):
        x=w/2-offset
        y=d/2-offset
        rings.append([(i*x,j*y,z+dz) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    return loft(name,rings,material,False)

slab('须弥台 · 下层',-90,24,304,244,0,'slab')
slab('须弥台 · 上层',-66,22,306,246,0,'slab')
slab('斜收基座',-44,44,234,206,6,'grey')
# Split-face margins on the two sides of the dressed inscription panel.
for side in [-1,1]:
    v=[]; f=[]
    for j in range(25):
        z=-42+j*41/24
        for i in range(12):
            x=side*(94+i*(16-z*6/44)/11)
            y=97-z*6/44+random.uniform(.15,1.13)
            v.append((x,y,z))
            if i and j:
                a=len(v)-1
                quad=(a-13,a-12,a,a-1)
                f.append(quad if side==1 else tuple(reversed(quad)))
    obj=model('粗凿边石',v,f,'grey',False)
    if obj.data.polygons[len(f)//2].normal.y>0:
        obj.data.flip_normals()
for h in [-89,-65]:
    for i in range(-3,4):
        x=i*42+(12 if h==-65 else -6)
        sweep('砌缝',[(x,(123 if h==-65 else 122),z,.096) for z in (h,h+20)],'stone',1,5)


# The two inscription lines follow the indent and break in the frontal photograph.
# The optional argument after -- selects the brush font used for the inscription.
fontpath=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path('/System/Library/Fonts/Supplemental/Songti.ttc')
if fontpath.exists():
    font=bpy.data.fonts.load(str(fontpath))
    for inscription,z,height,width,indent in [
          ('鲁  迅',-7.7,6.55,21,0),
          ('1881—1936',-15.1,2.74,21,0),
          ('原名周樟寿，又名周树人，浙江绍兴人。曾任厦门大学国文系',-24.2,4.8,157,5.6),
          ('教授和国学研究院研究教授。中国现代文学家、思想家和革命家。',-33.35,4.8,168,0)]:
        face=bpy.data.curves.new('铭文','FONT')
        face.body=inscription; face.font=font
        face.align_x='CENTER'; face.align_y='CENTER'
        face.resolution_u=2
        face.fill_mode='FRONT'
        label=bpy.data.objects.new(inscription,face)
        items.objects.link(label)
        label.location=pt(indent,97-z*6/44+.173,z)
        label.rotation_euler.x=pi*.5-atan2(6,44)
        label.data.materials.append(mats['gold'])
        label.select_set(True)
        bpy.context.view_layer.objects.active=label
        bpy.ops.object.convert(target='MESH')
        vertices=label.data.vertices
        for axis,size in [(0,width),(1,height)]:
            lo=min(v.co[axis] for v in vertices)
            hi=max(v.co[axis] for v in vertices)
            for v in vertices: v.co[axis]=(v.co[axis]-(hi+lo)*.5)*.01*size/(hi-lo)
        label.select_set(False)
    bpy.data.fonts.remove(font)
    for c in list(bpy.data.curves):
        if not c.users: bpy.data.curves.remove(c)


# The ledge is higher underneath the right elbow and flares behind the robe.
def crag(x,y,z,a):
    n=noise(Vector((x*.104,y*.103,z*.098)))
    f=noise(Vector((x*.024,y*.021,z*.017)))
    offset=5.1*n+6*f+1.9*sin(a*11+.024*z)+1.6*sin(21*a+.042*z)
    weather=1.8*sin(a*17-.011*z+1.76*noise(Vector((x*.015,y*.015,z*.018))))
    # The support tucks behind the lower robe, with a continuous shadow reveal.
    face=y+(offset+weather)*cos(a)
    face-=23*smooth((face+7)/21)*smooth((x+93)/23)*(1-smooth((z-154)/52))
    return x+(offset+weather)*sin(a),face,max(0,z+3*n)
for order,course in enumerate([
 [(0,-22,-28,87,62),(9,-20,-26,85,62),(36,-21,-26,78,56),(58,-21,-25,76,55),
  (60,-21,-25,73,54)],
 [(59,-21,-25,73,54),(61,-21,-25,75,55),(68,-21,-25,72,53),(90,-20,-25,73,54),
  (138,-19,-25,72,54),(164,-19,-24,71,54),(178,-19,-24,71,54),(180,-19,-24,69,52)],
 [(179,-19,-24,69,52),(181,-19,-24,71,55),(190,-23,-22,66,53),(203,-29,-17,57,49),
  (216,-40,-10,41,41),(225,-47,0,25,28),(229,-48,0,5,4)]]):
    profile('倚石 · '+str(order+1),course,'stone',78,5,.75,crag)
for s in (-1,1):
    x=-50 if s<0 else 73
    y=36 if s<0 else 25
    profile('布鞋',[(0,x,y,16,33),(2,x,y,16,33),(4,x,y,15,32),
      (8,x+1,y-3,13,29),(11,x+2,y-14,11,21)],n=28,k=.76)

def cloth(x,y,z,a):
    t=sat(z/183)
    g=1-smooth((z-173)/103)
    r=g*(4.36*sin(7*a+.4*t)+3.35*cos(4*a+1.6*t)+1.75*sin(14*a-.67*t)+2.12*sin(10*a+.87*t))
    r+=g*(3.75*cos(5*a-.65*t)+1.2*sin(19*a+1.3*t))
    r*=.67+.19*abs(sin(a))
    r+=.61*sin(16*a+.025*z)*bell(z-250,42)
    r+=1.47*sin(26*a-.053*z)*bell(z-287,16)*smooth(abs(sin(a))-.15)
    r+=.79*sin(a*14+z*.046)*bell(z-268,26)
    r-=.72*bell(z-181,.49)
    return x+r*sin(a),y+r*cos(a),max(0,z+(1.47+2*sin(a*5))*bell(z-5,6)*smooth(z/3))
profile('长衫',[(0,10,4,82,60),(2,10,4,82,60),(6,10,4,82,61),(9,10,4,80,59),
 (22,11,4,76,55),(53,12,2,70,49),(98,13,1,64,43),(142,14,1,58,39),
 (173,14,1,54,36),(179.5,14,1,53,36),(181,14,1,53,36),(182.5,14,1,53,36),(186,14,1,53,36),(199,14,1,52,36),(233,13,1,48,36),
 (257,13,0,45,34),(278,14,0,48,32),(288,14,0,44,28),(295,14,0,34,23),
 (299,14,0,18,19),(301,14,0,12,15)],n=108,steps=5,k=.88,shape=cloth)
profile('颈项',[(291,14,1,14,15),(303,14,1,13,15),(315,14,2,13,15),
 (326,14,3,15,15)],n=32)
profile('立领',[(295,14,0,16,18),(297,14,0,17,19),(305,14,0,16,18),
 (307,14,0,15,17),(307,14,0,13,15)],n=70,k=.93,
 shape=lambda x,y,z,a:(x,y-4.8*bell(a if a<pi else tau-a,.14),z-8.4*bell(a if a<pi else tau-a,.165)))

sweep('立领 · 盘扣',[(11,22.05,295.86,.68),(13,22.47,295.97,.98),(16,22.25,295.74,.68)],
  'cut',4)
def sleeve(center,p,t,a):
    # Fan creases at a bent elbow, long ridges along the forearm and a turned cuff.
    d=p-center
    r=1.14*sin(5*a+2*t)+.52*sin(10*a-4*t)
    for ridge,amplitude in ((.179,1.46),(.306,1.93),(.449,2.42),(.555,1.27)):
        q=t-ridge+.12*sin(a-.22)+.012*sin(a*3+t*8)
        r+=amplitude*(bell(q,.022)-.81*bell(q+.027,.018))*(.34+.66*smooth(d.y/14))
    r+=2.1*sin(4*a+.65)*bell(t-.78,.18)
    r-=1.22*bell(t-.96,.016)
    p=p+d.normalized()*r
    # A broad chisel plane cuts across each uneven elbow, sharpening toward
    # the diagonal lower ridge. Creases end at the upper arm, not at the chest.
    x,y,z=p
    fold=z-211-(.453*x if center.x>0 else -.385*x)
    strength=smooth((y-18)/21)*smooth((t-.31)/.15)*(1-smooth((t-.91)/.12))
    edge=3.46*bell(fold-9.4,3.8)-2.76*bell(fold-3.55,4.32)
    edge+=1.15*bell(fold+5,2.7)-1.14*bell(fold+10,2.9)
    if center.x>0:
        edge+=1.63*bell(z-210-.92*x,3.65)-1.36*bell(z-214-.92*x,2.7)
    return x,y+strength*edge,z
sweep('右袖', [(-19,0,285,9,9),(-27,1,277,18,15),(-37,4,263,21,18),(-46,9,249,22,22),
 (-51,18,236,23,23),(-49,30,229,23,22),(-39,42,221,20,22),(-28,49,215,19,22),
 (-24,51,213,19,22),(-22,52,212,16.3,20)],steps=9,n=56,k=.573,shape=sleeve)
sweep('左袖',[(43,0,285,10,10),(52,0,278,18,16),(55,4,264,19,17),
 (54,11,248,20,18),(50,21,236,21,19),(43,32,227,21,19),(28,43,218,21.5,22),
 (12,51,211,20,25),(-2,56,205,20,25),(-5,57,204,20,24),(-6,57,203,18.5,23)],steps=9,n=56,k=.573,shape=sleeve)
oval('手掌',(-14,57,208),(16,11,17))
for i in range(4):
    x=-26+i*5
    z=211-3*i
    sweep('指节',[(x+4,62,z+8,2.3),(x,65.8,z+2,3.13),(x-1,66.5,z-1,3.08),(x-.85,66.5,z-2,2.93),(x-.79,66.5,z-3,3.01),(x,65.1,z-7,2.76),(x+2,62,z-10,1.49)])

# The cheek plane, compressed lips, alae and the glabella share the skull surface.
# Reuse its cross sections for lips and eyelids, down to the canthi at either end.
skull=[(309.8,6.2,9,11),(310.5,7.5,10,12.4),(312,8,11,14.6),
 (314,7.4,12.5,16.7),(316,6,13.71,18.2),(320,4.1,15.8,19.3),
 (323,3.3,17.1,19.7),(327,2.4,17.7,20.25),(331,2,18.4,20.4),
 (334,1.8,19.2,20.4),(337,1.6,19.3,20.3),(341,1.7,18.7,20),
 (344,1.8,18.6,20.2),(348,1.6,18.9,20.5),(352,1.3,19.1,20.4),
 (356,.3,19.1,20.2),(360,0,17.8,18.5),(364,0,13,13.4),(367,0,4,5)]
def section(z):
    i=next((i for i in range(len(skull)-1) if z<=skull[i+1][0]),len(skull)-2)
    t=sat((z-skull[i][0])/(skull[i+1][0]-skull[i][0]))
    co=zip(skull[max(0,i-1)],skull[i],skull[i+1],skull[min(len(skull)-1,i+2)])
    return [cubic(*v,t) for v in co][1:]
def relief(dx,z):
    u=abs(dx)
    def h(x,y,w,d): return bell(u-x,w)*bell(z-y,d)
    # Angular cheek and temple, with inset plane at each side of the lower jaw.
    r=1.68*h(11.24,335.8-.28*(u-11),5.4,3.62)-1.26*h(13.3,329.1,3.6,3.82)
    r+=.82*h(9.7,333,7.2,5.1)-.73*h(14.3,341,3.45,3.15)
    # Orbital rims, paired epicanthic folds and shallow creases beneath the eyes.
    r-=3.17*h(7.86,340.62,5.35,3.09)
    r+=2.94*h(7.7,345.7-.22*max(0,u-8),6.24,2.47)+1.13*h(0,345,3.24,2.57)
    r+=.65*h(7.75,337.55+.065*(u-7)**2,4.57,.72)
    r-=.49*h(7.93,336.75+.064*(u-7)**2,4.3,.41)
    r-=.29*h(1.23,347.72, .46,2.52)+.22*h(5.45,350.38+.09*u,5.1,.28)
    # High dorsal plane, projecting tip, columella, alar lobes, nostril recesses.
    r+=3.7*h(0,337.5,2.57,7.72)+1.18*h(0,338.12,1.35,5.2)
    r+=4.29*h(0,333.7,2.97,2.39)+1.72*h(.24,331.86,1.12,.97)
    r+=3.82*h(3.29,332.7,1.7,1.55)-1.58*h(2.12,331.72,.97,.65)
    r-=.63*h(4.9,332.26, .46,1.31)
    # The diagonal nasolabial furrow continues down toward the lip commissure.
    q=5.17+(332-z)*.706
    r-=.86*h(q,328, .64,5.4)
    r+=.65*h(q+1.4,328,1.11,5.25)
    r+=2.51*h(0,326.7,8.36,4.57)-.55*h(0,329.2,.68,1.86)
    l=323.93-.010*u*u+.13*bell(u-2.24,1.15)
    r+=1.08*h(2.43,l+.72,4.9,.7)+1.47*h(1.2,l-.85,5.31,.91)
    r-=.88*h(1.56,l,6.43,.32)+.87*h(8.37,322.78,1.04,1.71)
    r+=1.53*h(0,316.95,7.43,2.73)-.99*h(0,320.75,5.98,.78)
    return r
def skin(dx,z):
    y,w,d=section(z)
    f=max(0,1-(abs(dx)/w)**(2/.83))**.415
    return y+d*f+relief(dx,z)*smooth(3*f)
def facial(x,y,z,a):
    return x,y+relief(x-14,z)*smooth(3*max(0,cos(a))**.83),z
rows=[]
for j in range(167):
    z=309.8+j*(367-309.8)/166
    rows.append((z,14,*section(z)))
profile('鲁迅 · 面部',rows,n=184,steps=1,k=.83,shape=facial)

# Inset lenses framed by two variable-thickness carved lids.
for s in (-1,1):
    upper=[]; lower=[]; dark=[]; fold=[]; eye=[]
    for j in range(27):
        t=j/26
        a=sin(pi*t)
        dx=s*(2.95+t*9.62)
        z=340.42-.63*t+.14*s
        zu=z+1.23*a**.82
        zl=z-.79*a**.86
        y=skin(dx,z)+.14+1.46*a
        # The lens recedes outward. The edge of each lid overlaps its lip.
        eye.append((14+dx,y-.70,z+.2*a,.56+.36*a,.06+1.06*a**.83))
        upper.append((14+dx,max(y,skin(dx,zu))+.14,zu+.21,.13+.63*a,.1+.47*a))
        lower.append((14+dx,max(y-.16,skin(dx,zl)),zl-.2,.11+.56*a,.12+.39*a))
        dark.append((14+dx,y+.53,zu-.24,.08+.26*a,.082+.25*a))
        fold.append((14+dx,skin(dx,zu+1.1)+.02,zu+1.1,.04+.103*a))
    sweep('眼眶',eye,'cut',1,14)
    sweep('上眼睑',upper,'granite',1)
    sweep('下眼睑',lower,'granite',1)
    sweep('睑缘',dark,'deep',1,8)
    sweep('眼窝折线',fold,'cut',1,7)
    dx=s*7.44
    z=340.20+.14*s
    oval('瞳仁浅刻',(14+dx,skin(dx,z)+1.93,z+.12),(1.02,.51,.79),'deep',18)
    # Rough-hewn eyebrow with a tapered outside corner.
    brow=[]
    for j in range(23):
        t=j/22
        dx=s*(1.55+13.27*t)
        z=345.6+1.34*sin(t*pi)-1.61*t**3+.094*sin(j*4.71+s)
        brow.append((14+dx,skin(dx,z),z,.06+1.25*sin(pi*t)**.77,.12+1.03*sin(pi*t)**.81))
    sweep('眉弓',brow,'cut',1,10)
    sweep('鼻翼阴刻',[(14+s*u,skin(s*u,z)+.09,z,d,h)
      for u,z,d,h in [(1.25,331.51,.06,.08),(1.88,331.72,.41,.36),
        (2.57,331.79,.48,.42),(3.31,331.67,.37,.31),(3.97,331.42,.07,.03)]],'deep',3,12)
    # Ear concha and rolled rim. A second Y-shaped ridge meets the tragus.
    oval('耳垂',(14+s*18.97,1.66,333.38),(3.16,4.42,6.89),n=26)
    oval('耳甲腔',(14+s*20.02,4.52,333.76),(1.79,1.36,4.12),'cut',18)
    def auricle(name,points):
        sweep(name,[(14+s*x,y,z,r) for x,y,z,r in points],steps=4)
    auricle('耳轮',[(18,6,336,.51),(18.95,6.4,338.8,.93),(21.7,4.8,339.7,.96),
      (22.49,3.74,337.91,.84),(22.15,3.99,334.34,.93),(21.38,4.13,330.8,.89),
      (20.37,4.83,329.04,.86),(19.72,5.07,328,.4)])
    auricle('对耳轮',[(19.05,5.36,330,.32),(20.38,5.91,332,.61),(20.37,6,334.21,.68),
      (19.42,6.37,336.51,.48),(19.63,5.53,337.56,.19)])
    auricle('耳轮脚',[(20.36,5.93,334.22,.57),(21.39,5.27,335.64,.48),(21.48,4.93,337.1,.16)])
    auricle('耳屏',[(18.97,6.01,331,.46),(18.72,6.63,332.72,.88),(18.43,6.26,334,.28)])
# Flattened, bristled chevron with a small irregular fringe cut into its lower edge.
moustache=[]
for j in range(93):
    t=(j-46)/46
    dx=t*10.42
    u=abs(t)
    high=329.39-5.17*u**2+.156*sin(j)
    low=325.47-3.16*u*u+.19*sin(j*1.56)+.133*sin(j*4)
    mid=(high+low)/2
    rr=[]
    for i in range(16):
        a=tau*i/16
        z=mid+(high-low)/2*sp(sin(a),.74)
        y=skin(dx,z)+(.48+1.73*sp(cos(a),.76)+.10*cos(j*2.35+sin(a)*1.72))*(1-.69*u**4)
        rr.append((14+dx,y,z))
    moustache.append(rr)
loft('一字胡髭',moustache,'cut')
line=[]
for i in range(-25,26):
    dx=.338*i
    z=323.93-.010*dx**2+.13*bell(abs(dx)-2.24,1.15)
    line.append((14+dx,skin(dx,z)+.64,z,.52,.08+.127*(1-abs(i)/25)))
sweep('唇隙',line,'deep',1,8)

# Brushed-up crown. Chisel channels sweep from the temples into the short crop.
def hair(x,y,z,a):
    t=smooth((369.8-z)/13)
    b=a+.12*sin(a)+.13*t+.016*cos(z*1.4+a)
    f=(.41*sin(14*b)+.44*sin(31*b+z*.215)+.51*sin(b*9)+.42*sin(b*48-t*5)+.45*sin(t*13+a*19))
    f*=smooth((370-z)/5)
    h=1-cos(a)
    return (x+sin(a)*f,y+cos(a)*f,z-t*(h*17.15+1.85*sin(a)**2)+
       smooth((370-z)/3)*(.73*f+.47*sin(5*a)))
profile('短发 · 峥嵘',[(354,14,0,19.7,21.36),(355,14,0,20.94,22.55),(357,14,-.2,21.56,23.46),
 (360,14,-.47,21.72,23.17),(363,14,-.7,20.1,20.5),(366,14,-1,16.1,16.45),
 (368.1,14,-1,11.7,11.75),(369.6,14,-1,6.3,6.9),(370,14,-1,.8,.8)],'cut',136,4,.84,hair)

def aim(ob,target):
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,power,size,color):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.color=color; lamp.energy=power; lamp.shape='DISK'; lamp.size=size
    ob=bpy.data.objects.new(name,lamp);scene.collection.objects.link(ob)
    ob.location=pos; aim(ob,(0,0,2.5))
light('Sun',(3.85,-1.85,6.9),782,1.5,(1,.86,.71))
light('Fill',(-4,-4,4),178,4,(.74,.84,1))
light('Rim',(-1,2,5.8),475,2,(1,.94,.83))
cam=bpy.data.objects.new("全像",bpy.data.cameras.new('74 mm'))
scene.collection.objects.link(cam)
cam.location=(1.5,-11.73,2.34)
aim(cam,(0,0,2.235))
cam.data.lens=74
scene.camera=cam
scene.render.resolution_x=1134
scene.render.resolution_y=1440
scene.render.resolution_percentage=100
scene.render.filepath=str(ROOT/'models/luxun.png')
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
bpy.ops.object.select_all(action='DESELECT')
for o in items.objects: o.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/luxun.blend'),compress=True)

# Export from the in-memory copy, deliberately retaining the individual
# editable members, lettering and carving passes in the .blend on disk.
bpy.ops.object.select_all(action='DESELECT')
for name,mat in mats.items():
    batch=[o for o in items.objects if o.active_material==mat]
    if not batch: continue
    for o in batch: o.select_set(True)
    bpy.context.view_layer.objects.active=batch[0]
    if len(batch)>1: bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    batch[0].name='Luxun · '+name
    batch[0].select_set(False)
for o in items.objects: o.select_set(True)
asset=ROOT/'source-code/frontend-web-ux/public/assets/luxun.glb'
bpy.ops.export_scene.gltf(filepath=str(asset),use_selection=True,export_format='GLB',export_yup=True)
# The glTF exporter drops multiply factors on some shader-node paths.
# Store the albedo multiplier explicitly, keeping both image samplers shared.
raw=asset.read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:end])
for m in doc['materials']:
    m['pbrMetallicRoughness']['baseColorFactor']=list(mats[m['name']].diffuse_color)
header=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
out=struct.pack('<4sIII4s',b'glTF',2,20+len(header)+len(raw)-end,len(header),b'JSON')+header+raw[end:]
asset.write_bytes(out)
bpy.ops.render.render(write_still=True)
scene.render.filepath=str(ROOT/'models/luxun-detail.png')
cam.location=(.63,-3.11,2.78)
aim(cam,(.008,-.18,3.66))
cam.data.lens=49
scene.render.resolution_x=1260
scene.render.resolution_y=1330
bpy.ops.render.render(write_still=True)
