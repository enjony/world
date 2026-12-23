"""Survey-stage clay models. Keep these independent from finish geometry."""
from math import pi, cos, sin
from solids import Model

# Two barrel shells above the platforms, turned up at the north end.
# The pitch is a visual estimate from the west end and platform photos.
def wave(i, x, u):
    y = (2.8 if i == 0 else 12.75) + 4.86*u
    rise = 3.48 - 2.46*cos((x+34)*pi/28) + 2.1
    lift = max(0, (-43-x)/14)**1.48
    z = 3 + rise*.77 + 2.92*lift + (1-u*u)*(1.17 + 1.91*sin((x+55)*pi/58)**2)
    return x + u*1.32 + 1.8*lift*(u*u-1), y - (x+43)*.051, z


def shell_grid(i, rows=66, cols=18):
    return [[wave(i, -56+59*j/rows, -1+2*k/cols) for k in range(cols+1)]
            for j in range(rows+1)]


def massing(s):
    m = Model(s)
    code, h, w, d = s['id'],s['height'],s['width'],s['depth']
    poly = s['poly']
    with m.layer("00 · Survey plinth"):
        m.extrude(poly, -.34, .16, "mass")
    if code == 'avenue':
        with m.layer("01 · Shop rows"):
            for a in (-1,1):
                m.box(a*(w/4+4.45),0,4.87,w/2-8.9,d-.16,9.42)
                m.box(a*(w/4+4.45),0,9.71,w/2-8.64,d+.15,.32,"cap")
        with m.layer("02 · Gate"):
            m.box(0,0,8.92,17.84,d,8.1,"mass")
            m.box(0,0,13.29,20.1,d+5.1,.65,"cap")
            for a in (-1,1):
                m.box(0,a*(d/2+.86),4.58,20.7,4,.27,"cap")
                m.box(a*7.76,0,2.54,.74,d,4.8,"mass")
    elif code == 'erl':
        with m.layer("01 · Platform"):
            m.box(-26.7,6.1,.65,59,18.9,1.01)
            for x in range(-51,1,9):
                for i in range(2):
                    _,y,z = wave(i,x,0)
                    m.box(x,y,z*.5,.88,.88,z-.15,"mass")
        with m.layer("02 · Canopies"):
            for i in range(2):
                m.sweep(shell_grid(i),.37,"cap")
        with m.layer("03 · Concourse"):
            m.extrude([poly[i] for i in [13,3,4,5,6,7,8,9,10,11,12]],.16,5.36)
            m.box(-10,-6.5,4.32,32,4.65,.36,"mass")
            m.box(20.1,-.87,6.19,24,9.41,1.62,"mass",-.32)
    elif code == 'mall':
        m.extrude(poly,.16,9.25)
        with m.layer("02 · Hall roofs"):
            # The continuous centre monitor runs back from the entrance.
            # Sink the bottom of each roof pitch into the survey shell.
            m.sweep([[(x,y,z) for y in (-84.89,116.54)] for x,z in
                     [(-42.57,9.57),(-8.41,11.83),(42.57,9.57)]],2.91,"cap")
            m.box(-8.41,25.65,11.81,14.18,138.35,3.02,"mass")
            m.box(-8.41,25.65,13.43,14.64,138.89,.25,"cap")
            m.box(21.7,-103.8,10.06,35.1,16.38,2.42,"mass")
        with m.layer("03 · Entry pylons"):
            m.box(35.5,-111,8.96,14.65,12.42,17.65,"cap")
            m.box(2.3,-98.15,6.72,12.38,10.4,13.34,"mass")
    elif code == 'core':
        m.extrude(poly,.16,14.32)
        with m.layer("02 · Two wings"):
            for outline in s['parts']:
                m.extrude(outline,14.28,h)
            m.box(42.8,-2.4,27.95,12.98,83.7,27.3,"mass")
            m.box(38.7,-45.14,29.786,15.6,12.15,31.208,"mass")
    elif code == 'bell':
        m.extrude(poly,.16,h)
        with m.layer("02 · Terrace and lift cores"):
            for x,y in [(-19,5.34),(19.7,-5.12)]:
                m.box(x,y,2.98,51,25,5.72,"mass")
                m.box(x,y,h+1.8,11.35,10,3.8,"mass")
                m.box(x,y,h+.33,49.5,23.75,.72,"cap")
            m.box(0,-15.12,6.99,16,9.46,3.15,"cap")
    elif code == 'tangerine':
        m.extrude(poly,.16,h)
        with m.layer("02 · Cores"):
            for x,y in [(-41,5.47),(-1.65,5.47),(40,-7.52)]:
                m.box(x,y,h+1.3,11,9,3.1,"mass")
            m.box(-14,-7.1,3.11,20,5.54,5.9,"mass")
            m.box(-14,-10.42,6.17,23.4,12.81,.43,"cap")
    elif code == 'olive':
        m.extrude(poly,.16,h)
        with m.layer("02 · Lift and sun screens"):
            m.box(0,0,h+1.87,14,12,3.95,"mass")
            for a in (-1,1):
                m.box(0,a*10.08,h/2,5.8,1.15,h,"mass")
                for x in (-24.9,-8.68,8.68,24.9):
                    m.box(x,a*10.28,h/2,3.42,1.46,h-1.04,"mass")
            m.box(0,0,h+.15,w+2.2,d+3,.47,"cap")
    elif code in ("jasper","giverny","arena"):
        extra = {"jasper":4.2,"giverny":.78,"arena":4.05}[code]
        length = {"jasper":8.55,"giverny":9.86,"arena":12.61}[code]
        m.extrude(poly,.16,h)
        with m.layer("02 · Corner returns"):
            for side in (-1,1):
                m.box((w-length-.6)*.5*side,0,h+extra/2-.14,length,d-.23,extra+.28,"mass")
            for a in (-1,1):
                m.box(0,a*(d/2+.61),4.12,w-3.1,1.85,.28,"cap")
    else:
        raise ValueError(code)
    # Set-out ribs are visible in both projections. These are survey aids,
    # deliberately separate from the mullions and window glazing in detail.
    if code in ('avenue','jasper','arena','giverny'):
        count = {'avenue':40,'jasper':10,'arena':14,'giverny':18}[code]
        with m.layer("04 · Bay rhythm"):
            for a in (-1,1):
                with m.at(0,-a*d/2,angle=0 if a==1 else pi):
                    for j in range(count):
                        x = w*((j+.5)/count-.5)
                        if code=='avenue' and abs(x)<9 or code=='arena' and abs(x)>w/2-7:
                            continue
                        top = h+(.45 if j%3 else .78)
                        m.box(x,-.21,top-.48,w/count-.62,.59,.93,"mass")
                        m.box(x,-.24,4.1,w/count-.31,1.31,.43,"mass")
                        m.box(x-w/count*.5+.22,-.25,h/2,.46,.63,h,"cap")
    if code in ('olive','bell','tangerine'):
        with m.layer("04 · Floor datums"):
            for i in range(1,s['levels']):
                m.extrude([(x*1.012,y*1.03) for x,y in poly],
                          5.1+(h-5.1)*(i-1)/(s['levels']-1),
                          5.34+(h-5.1)*(i-1)/(s['levels']-1),'cap')
    return m
