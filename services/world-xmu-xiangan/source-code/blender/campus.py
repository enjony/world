import bpy
import math
import random
from pathlib import Path

root = Path(__file__).resolve().parents[2] / "models"
root.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(32)
materials = {}
parts = {}
group = "Terrain"


def mesh(color, vertices, faces):
    key = (group, color)
    verts, polys = parts.setdefault(key, ([], []))
    start = len(verts)
    verts.extend(((x-500)/2, (800-y)/2, z/2) for x,y,z in vertices)
    polys.extend(tuple(i+start for i in face) for face in faces)


def box(x,y,w,d,h,color,z=0,angle=0,roof=False):
    c,s = math.cos(angle),math.sin(angle)
    def vertex(a,b,t):
        return x+a*c-b*s,y+a*s+b*c,z+t
    verts = [vertex(a,b,t) for t in (0,h) for a,b in
             [(-w/2,-d/2),(-w/2,d/2),(w/2,d/2),(w/2,-d/2)]]
    faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    if roof:
        verts.extend([vertex(-w*.32,0,h+10),vertex(w*.32,0,h+10)])
        faces[1:2] = [(4,5,8),(5,6,9,8),(6,7,9),(7,4,8,9)]
    mesh(color,verts,faces)


def line(points,width,color,z=.4):
    for (x,y),(a,b) in zip(points,points[1:]):
        box((x+a)/2,(y+b)/2,math.hypot(a-x,b-y)+2,width,.3,color,z,math.atan2(b-y,a-x))


def tree(x,y):
    h = random.uniform(12,25)
    box(x,y,2,2,h*.7,"73583e")
    r = h*.46
    verts = [(x+r*math.cos(i),y+r*math.sin(i),h*.65) for i in range(6)]
    verts += [(x,y,h*1.3),(x,y,h*.25)]
    mesh(random.choice(["407b63","679751","91b55b","347361"]),verts,
         [(i,(i+1)%6,7) for i in range(6)]+[((i+1)%6,i,6) for i in range(6)])


box(925,800,2270,1740,28,"8ca17c",-29)
box(925,800,2270,1740,1,"bfd593",-1)
group = "XA03 Lake"
shore = [(-190,414),(10,440),(110,494),(246,470),(400,510),(525,458),
         (587,605),(690,578),(736,519),(835,514),(918,393),(876,195),
         (725,-63),(1200,-63),(1070,130),(961,202),(1010,425),(984,572),
         (896,633),(900,684),(809,705),(695,678),(610,633),(518,708),
         (303,720),(90,761),(-190,803)]
mesh("51baba",[(x,y,.12) for x,y in shore],[tuple(reversed(range(len(shore))))])
line(shore,6,"fbebbf",.14)
group = "Roads"
for path in [[(-190,1130),(150,1050),(420,1090),(1020,1100)],
             [(-190,1300),(210,1350),(425,1340),(750,1210),(1100,1200)],
             [(-190,920),(138,800),(421,778),(1040,806)],
             [(425,1080),(450,800)],[(706,1090),(710,790)],[(932,1110),(955,800)],
             [(603,773),(600,500),(625,389),(625,-60)],
             [(-190,403),(625,403)],[(625,264),(780,197),(1200,197)],
             [(142,400),(142,220),(395,220),(395,400)]]:
    line(path,28,"eee5ce")
    line(path,20,"97a4a2",.8)
    line(path,1,"fff9db",1.15)
line([(401,1490),(360,1100)],194,"e9dabc")
line([(-200,1660),(400,1530),(1200,1420)],46,"839294")
line([(270,335),(270,475)],70,"fbf2df",1)
line([(625,409),(720,411),(790,455)],12,"f2e4c7")
# XA03 schematic parapets follow the existing 118-unit crossing.
group = "BridgeRail"
for x in (585,615):
    box(x,613,2,118,1.6,"d4c6aa")
    box(x,613,1.4,118,.5,"fff3db",3.4)
    for y in range(555,672,29):
        box(x,y,2,2,2.5,"fff3db",1.6)
        box(x,y,2.4,2.4,.5,"e2d2b5",4.1)
    for bay in range(4):
        for i in range(1,6):
            box(x,555+29*(bay+i/6),.7,.7,1.8,"fff3db",1.6)
group = "Roads"
for x in range(-165,585,24):
    if abs(x-270)>42:
        tree(x,380)
for x in range(25,1000,22):
    if all(abs(x-i)>30 for i in (450,605,710,952)):
        tree(x,821+max(0,150-x)*.25)
for y in range(1120,1450,25):
    for side in (-1,1):
        tree(360+(y-1100)*.105+side*104,y)
for i in range(510):
    x,y = random.uniform(-175,1180),random.uniform(-45,1480)
    if (y<175 and x<590) or (y<355 and (x<100 or 430<x<590)) or (1125<y<1260 and (x<223 or 515<x<680)) or (1370<y<1470 and (x<245 or x>530)):
        tree(x,y)


def hall(x,y,w,d,h):
    box(x,y,w+4,d+4,4,"d4c6aa")
    box(x,y,w,d,h,"faf1da",4)
    for level in range(10,h,12):
        box(x,y,w+1,d+1,5,"486578",level)
        box(x,y,w+3,d+3,1.4,"e2d2b5",level-2)
    for side in (-1,1):
        for i in range(0,w,10):
            box(x-w/2+i+4,y+side*d/2,2,3,h,"fff7e8",4)
        for i in range(0,d,10):
            box(x+side*w/2,y-d/2+i+4,3,2,h,"fff7e8",4)
    box(x,y,w+8,d+8,3,"bc5030",h+4,roof=True)
    box(x,y,w*.68,2,2,"e78649",h+16)


group = "XA01 South gate"
for x in (306,329,367,432,470,493):
    # Illustrative masonry courses within the original pier footprint at ground level.
    box(x,1420,8,12,3,"d4c6aa")
    box(x,1420,7.5,11.5,1,"fff7e8",3)
    box(x,1420,7,11,18,"efe1c2",4)
    box(x,1420,8,12,1,"d4c6aa",22)
    box(x,1420,9,13,2,"fff7e8",23)
    box(x,1420,11,15,1,"73583e",25)
box(400,1420,206,16,1,"73583e",26)
box(400,1420,210,20,1,"fff7e8",27)
box(400,1420,208,18,2,"ab482f",28,roof=True)
box(400,1420,136,1.6,1.2,"e78649",39.8)
group = "XA02 Library"
hall(331,940,172,52,87)
hall(330,857,184,50,55)
for x in (264,397):
    hall(x,895,30,43,48)
    hall(x,995,29,48,43)
hall(335,1044,182,43,43)
for name,x in [("Kunluan",600),("Xuewu",800),("Wenxuan",37)]:
    group = name
    for y in (857,945,1033):
        hall(x,y,142,42,52)
    for y in (901,989):
        for dx in (-59,59):
            hall(x+dx,y,24,43,40)
group = "XA04 Aerospace"
hall(270,270,188,35,44)
hall(270,327,186,32,44)
hall(270,298,37,33,64)
group = "Square"
box(802,454,74,48,9,"fff0db",0,roof=True)
group = "XA05 East roads"
for path in [
    [(1030,805),(1640,805)],[(1035,805),(1035,306),(1330,306)],
    [(1160,197),(1330,197)],[(1200,197),(1200,35)],
    [(1330,197),(1330,306),(1298,484),(1298,640),(1370,805),(1380,954),(1350,1090)],
    [(1298,484),(2000,484)],[(1640,484),(1640,1150)],
    [(1935,-55),(1910,1150)],[(2000,-55),(1970,1150)],
    [(1270,45),(1390,-28),(1935,-28)],
    [(1350,1100),(1910,1100)],[(1640,690),(1910,690)],
]:
    line(path,31,"f3e6c8")
    line(path,23,"899b9e",.8)
    line(path,1,"fff9db",1.15)
for x in range(1350,1910,24):
    for y in (464,505):
        if abs(x-1640)>20:
            tree(x,y)
for y in range(35,1080,24):
    if abs(y-485)>40:
        tree(1956,y)
for y in range(44,445,26):
    tree(1355,y)
for x in range(1050,1320,24):
    tree(x,782)
for i in range(55):
    tree(random.uniform(1060,1250),random.uniform(335,445))
for x in (1050,1180,1490):
    for y in range(1210,1460,45):
        tree(x,y)
for side in (-1,1):
    box(1930,484+side*29,21,16,30,"dfc099")
group = "EastLintel"
box(1930,484,36,85,4,"b35033",30)

group = "XA06 Lin Jican"
hall(1215,106,74,61,44)
hall(1215,248,74,62,44)
box(1215,180,67,82,14,"f9e6c1")
line([(1215,180),(1330,180)],32,"f6e4be")

def courtyard(name,x,y,w,d,h):
    global group
    group = name
    for side in (-1,1):
        hall(x,y+side*(d/2-19),w,38,h)
        hall(x+side*(w/2-14),y,28,d-76,h-12)
    line([(x,y+d/2),(x,y+d/2+24)],24,"f8e8cb")

courtyard("XA07 Jinquan",1146,647,177,190,57)
hall(1146,646,178,33,44)
courtyard("XA08 Hemu",1440,612,115,130,42)
hall(1520,747,127,33,44)
hall(1580,612,54,140,48)
courtyard("XA09 Xiping",1525,959,140,184,58)
courtyard("XA10 Zhoulongquan",1143,960,250,143,55)
courtyard("XA11 Laboratory",1775,597,180,164,40)
hall(1770,814,144,57,53)
courtyard("XA12 Laboratory",1775,979,180,170,45)
group = "XA13 Stadium"
box(1743,210,285,391,.3,"68a868")
line([(1330,209),(1630,209)],34,"f7e5c3")
line([(1840,209),(1925,209)],72,"f7e5c3")

def oval(r):
    return [(1743+r*math.cos(i*math.pi/32),210+(-84 if i<=32 else 84)-r*math.sin(i*math.pi/32)) for i in range(66)]

def ring(r,z,color):
    points = oval(r)
    mesh(color,[(x,y,z) for x,y in points],[tuple(range(len(points)))])

ring(108,.55,"7fb7c4")
ring(91,.8,"b85642")
ring(67,1,"559658")
for i in range(7):
    pts=oval(67+i*4)
    line(pts+[pts[0]],.65,"fff2db",1.04)
for i in range(10):
    box(1743,120+20*i,118,20,.22,["57995c","65a767"][i%2],1)
line([(1684,110),(1802,110),(1802,310),(1684,310),(1684,110)],1.5,"ffffeb",1.3)
line([(1684,210),(1802,210)],1.5,"ffffeb",1.3)
def circle(x,y,r):
    line([(x+r*math.cos(i*math.pi/16),y+r*math.sin(i*math.pi/16)) for i in range(33)],1,"ffffeb",1.32)
circle(1743,210,17)
for y,k in [(110,1),(310,-1)]:
    line([(1707,y),(1707,y+30*k),(1779,y+30*k),(1779,y)],1,"ffffeb",1.3)
    for x in (1735,1751):
        box(x,y,1,1,7,"ffffff")
    box(1743,y,17,1,1,"ffffff",7)
for i in range(8):
    box(1840+i*4,210,4,143,2+i*2,"8ab9c1")
for y in range(145,290,35):
    box(1870,y,3,3,38,"939c99")
box(1855,210,42,151,3,"fff9ec",38)
group = "XA14 Courts"
for x in range(1396,1550,34):
    for y in (74,139,295,351,407):
        box(x,y,32,53,1,"557591" if y<200 else "bf6a55")
        box(x,y,27,47,.2,"487799",1)
        line([(x-13,y-23),(x+13,y-23),(x+13,y+23),(x-13,y+23),(x-13,y-23)],.8,"fff9df",1.26)
        line([(x-13,y),(x+13,y)],.8,"fff9df",1.26)
        circle(x,y,4)


group = "XA15 South One"
for pts in [[(1020,1100),(1350,1100),(1315,1240),(1315,1660)],
            [(1315,1295),(1550,1295),(1550,1100)],
            [(1550,1295),(1875,1330),(1910,1150)],
            [(1200,1420),(1490,1400),(1750,1420),(1970,1470)],
            [(1970,1150),(1970,1660)]]:
    line(pts,32,"eee5ce")
    line(pts,24,"899b9e",.8)
    line(pts,1,"fff9db",1.15)
for x in (1280,1350):
    box(x,1300,14,15,15,"eedcb5")
    box(x,1300,17,19,2,"af4b31",15,roof=True)
group = "XA16 Nancuntian"
hall(1745,1199,270,41,46)
hall(1790,1144,215,34,35)
hall(1812,1243,128,38,38)
for x in (1690,1830):
    hall(x,1170,24,25,35)
for i in range(85):
    tree(random.choice([random.uniform(1060,1260),random.uniform(1385,1515)]),random.uniform(1135,1250))
for x in range(1380,1890,25):
    tree(x,1364)
for (name,color),(verts,faces) in parts.items():
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj = bpy.data.objects.new(name,bpy.data.meshes[data.name])
    bpy.context.collection.objects.link(obj)
    if color not in materials:
        mat = bpy.data.materials.new(color)
        mat.diffuse_color = tuple((i/255)**2.2 for i in bytes.fromhex(color))+(1,)
        materials[color] = mat
    data.materials.append(materials[color])
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root/"campus.blend"))

