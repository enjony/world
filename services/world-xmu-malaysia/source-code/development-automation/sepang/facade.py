"""Window, signage and service details shared by the ten Blender sites.

The local frontage points toward -Y. Door and shop units are assembled from
returns, sill, head, glazing and hardware, with no continuous wall in the opening.
"""
import math
from functools import lru_cache
import bpy
from mathutils import Vector

PI=math.pi
MUTE=("glass","shade","high","store","glass","store","glass","reflection")


@lru_cache(maxsize=160)
def glyphs(body):
    curve=bpy.data.curves.new('Lettering',type='FONT')
    curve.body=body
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.resolution_u=3
    curve.extrude=.011
    curve.space_character=1.04
    ob=bpy.data.objects.new('Lettering',curve)
    bpy.context.scene.collection.objects.link(ob)
    ob.update_tag()
    graph=bpy.context.evaluated_depsgraph_get()
    source=ob.evaluated_get(graph)
    mesh=source.to_mesh()
    mesh.calc_loop_triangles()
    pts=[tuple(v.co) for v in mesh.vertices]
    faces=[tuple(f.vertices) for f in mesh.loop_triangles if f.area>1e-6]
    source.to_mesh_clear()
    bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.curves.remove(curve)
    us,vs,_=zip(*pts)
    return pts,faces,(min(us)+max(us))/2,(min(vs)+max(vs))/2,max(us)-min(us),max(vs)-min(vs)


def letters(m,x,y,z,text,w,h,ink="text"):
    pts,faces,cx,cy,dx,dy=glyphs(text)
    scale=min(w/dx,h/dy)
    with m.layer("50 · Lettering"):
        m.mesh([(x+scale*(i-cx),y-.013-1.4*k,z+scale*(j-cy)) for i,j,k in pts],faces,ink)


def sign(m,x,y,z,w,h,label,finish="frame",ink="text",lip=True):
    # y is the outer face of the painted backboard.
    with m.layer("41 · Shop bands"):
        m.box(x,y+.093,z,w,.186,h,finish)
        if lip:
            m.box(x,y-.004,z+h/2,w+.044,.132,.057,"metal")
            m.box(x,y-.012,z-h/2,w+.023,.105,.034,"trim")
    if label:
        letters(m,x,y,z,label,w*.84,h*.54,ink)


def curtain(m,x,y,base,w,h,count=4,tone="glass",rail="frame",cross=True,seed=0):
    # Clear bays and a real mullion separating the glass lites.
    pitch=w/count
    edge=.072 if pitch<1.5 else .087
    with m.layer("21 · Glass"):
        for i in range(count):
            color=tone or MUTE[(seed+7*i)%len(MUTE)]
            m.box(x-w*.5+pitch*(i+.5),y+.074,base+h*.5,pitch-edge+.011,.067,h-.067,color)
    with m.layer("31 · Frames"):
        for j in range(count+1):
            m.box(x-w*.5+j*pitch,y+.015,base+h*.5,edge,.143,h,rail)
        for k in ([.022,.783,h-.023] if cross and h>1.2 else [.024,h-.024]):
            m.box(x,y+.003,base+k,w+.035,.134,.076,rail)


def doors(m,x,y,base,w,h,seed=0):
    leaf=min(1.07,w*.265)
    for a in (-1,1):
        span=w*.5-leaf
        curtain(m,x+a*(w*.25+leaf*.5),y,base,span,h,max(1,round(span/1.38)),
                ("store","shade","glass")[(seed+1)%3],"trim",False,seed)
        # The enamel band and a thin cover over the sill.
        m.box(x+a*(w*.25+leaf*.5),y-.022,base+.86,span,.068,.122,"frost")
        m.box(x+a*leaf*.5,y+.187,base+1.18,leaf-.06,.082,2.31,"shade")
        for offset in (.041,leaf-.023):
            m.box(x+a*offset,y+.125,base+1.18,.061,.11,2.36,"silver")
        with m.layer("44 · Door hardware"):
            q=x+a*.136
            m.bar((q,y-.06,base+.76),(q,y-.06,base+1.44),.036,"steel",sides=8)
            for z in (.79,1.41):
                m.box(q,y+.033,base+z,.041,.207,.04,"silver")
            m.box(x+a*leaf*.5,y+.114,base+.12,leaf-.024,.089,.158,"slate")
            m.box(x+a*(leaf-.02),y+.071,base+1.2,.11,.36,2.42,"trim")
    m.box(x,y+.111,base+2.38,2*leaf,.24,.115,"trim")
    m.box(x,y+.065,base+.034,2*leaf,.45,.064,"concrete")
    if h>2.46:
        curtain(m,x,y,base+2.42,2*leaf,h-2.42,2,"high","trim",False)


def ledge(m,x,y,z,w,d,finish="concrete"):
    m.box(x,y-d/2+.14,z,w,d+.28,.155,finish)
    m.box(x,y-d+.02,z-.04,w+.04,.097,.215,"metal")


def louvers(m,x,y,z,w,h,key="silver",rows=6):
    m.box(x,y+.048,z,w,.17,h,"void")
    with m.layer("42 · Louvres"):
        for i in range(rows):
            m.box(x,y-.069,z+((i+.5)/rows-.5)*h,w+.021,.161,h*.51/rows,key)


def rooftop(m,x,y,z,width,depth=2.18,h=1.24):
    with m.layer("32 · Plant"):
        m.box(x,y,z+.156,width+.36,depth+.33,.32,"stone")
        m.box(x,y,z+.32+h/2,width,depth,h,"silver")
        m.box(x,y,z+.36+h,width+.04,depth+.04,.11,"plaster")
        for i in range(max(1,round(width/2))):
            nx=x-width*.5+width*(i+.5)/max(1,round(width/2))
            r=min(width/2,depth)*.54
            m.bar((nx,y,z+h+.394),(nx,y,z+h+.513),r,"trim",sides=12)
            m.bar((nx,y,z+h+.502),(nx,y,z+h+.54),r*.46,"metal",sides=8)
        m.box(x,y-depth*.5-.022,z+.32+h/2,width*.87,.063,h*.56,"slate")


def parapet(m,poly,z,h=.77,w=.235,finish="plaster"):
    with m.layer("12 · Copings"):
        for (x,y),(a,b) in zip(poly,poly[1:]+poly[:1]):
            length=math.hypot(x-a,y-b)
            angle=math.atan2(b-y,a-x)
            m.box((x+a)/2,(y+b)/2,z+h/2-.018,length+.035,w,h+.036,finish,angle)
            m.box((x+a)/2,(y+b)/2,z+h+.048,length+.08,w+.079,.106,"steel",angle)


def edges(poly):
    # Hosts run left-to-right in their own frontage basis. No internal walls.
    if sum(x*b-y*a for (x,y),(a,b) in zip(poly,poly[1:]+poly[:1]))<0:
        poly=poly[::-1]
    for i,((x,y),(a,b)) in enumerate(zip(poly,poly[1:]+poly[:1])):
        yield i,(x+a)/2,(y+b)/2,math.hypot(a-x,b-y),math.atan2(b-y,a-x)


def planter(m,x,y,z,width,key="ivory"):
    with m.layer("45 · Planters"):
        m.box(x,y,z+.264,width,.696,.52,key)
        m.box(x,y,z+.528,width+.044,.74,.1,"stone")
        m.box(x,y,z+.578,width-.11,.62,.056,"umber")
        for j in range(max(2,round(width/.45))):
            cx=x-width/2+.21+j*(width-.42)/max(1,round(width/.45)-1)
            for k in range(5):
                q=2.4*k+j*1.64
                u,v=.19*math.cos(q),.19*math.sin(q)
                m.bar((cx,y,z+.53),(cx+u,y+v,z+.81+.11*math.sin(q)),.126,
                      ("leaf","lime","pine")[k%3],.058)


def portico(m,x,y,z,w,d,steel="trim"):
    with m.layer("24 · Canopies"):
        m.box(x,y-d/2,z,w,d,.118,"high")
        for a in (-1,1):
            m.box(x,y-d/2+a*(d/2-.053),z-.017,w+.205,.18,.229,steel)
        n=max(2,round(w/1.52))
        for i in range(n+1):
            sx=x+w*(i/n-.5)
            m.box(sx,y-d*.5,z-.137,.14,d+.124,.193,steel)
            if i%2==0:
                m.bar((sx,y-.01,z+1.23),(sx,y-d+.15,z),.047,"steel")
        for j in range(max(1,round(w/4))):
            sx=x+w*((j+.5)/max(1,round(w/4))-.5)
            m.box(sx,y-.42,z-.17,1.16,.206,.102,"light")
