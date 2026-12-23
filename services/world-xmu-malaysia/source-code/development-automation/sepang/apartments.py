"""Façade schedules for the four apartment plates, in local metres.

Fit bays to the exterior edges of the surveyed polygon. The return walls
of the two stepped blocks face different directions. No internal party
walls are treated as elevations.
"""
import math
from facade import (PI, MUTE, curtain, doors, edges, ledge, letters, louvers, parapet,
                    planter, portico, rooftop, sign)
from venues import shops
from shoplots import fit_shop


def balconies(m, x, w, z, d, tone, rail):
    B=m.box
    with m.layer("26 · Loggias"):
        B(x,-d/2,z,w,d+.09,.19,"plaster")
        B(x,-d+.04,z+.099,w,.135,.211,"stone")
        B(x,-d+.055,z+.621,w-.09,.079,.808,tone)
        B(x,-d+.035,z+1.077,w+.022,.121,.079,rail)
        for side in [-1,1]:
            u=x+side*(w/2-.058)
            B(u,-d/2,z+.638,.105,d-.05,.863,tone)
            B(u,-d/2,z+1.077,.119,d+.02,.084,rail)
            B(u,-d+.043,z+.624,.09,.09,.94,rail)
        B(x,-d+.017,z+.63,.075,.116,.889,rail)


def floor_bays(m, code, tree, length, start, top, count):
    """Alternating service slots, inset glazing and balconies. Front is -Y."""
    olive=code=="olive"
    bell=code=="bell"
    core=code=="core"
    side=length<28
    width=length-.24
    n=max(1,round(width/(3.53 if olive else 4.28 if core else 4.64)))
    dy=(top-start)/count
    pitch=width/n
    B=m.box
    if length<3:
        B(0,-.032,(start+top)/2,length,.232,top-start,"plaster")
        return
    stone="ivory" if olive else "concrete" if bell else "plaster"
    trim="trim" if core else "metal" if bell else "slate"
    # A full height pier terminates the run once. Floors only own sills and heads.
    for i in range(n+1):
        x=(i-n/2)*pitch
        with m.layer("13 · Piers"):
            B(x,-.134,(start+top)/2,.27,.51,top-start,stone)
    for level in range(count):
        z=start+level*dy
        with m.layer("11 · Slab bands"):
            B(0,-.121,z,width+.56,.765,.198,trim if core else "chalk")
            if core and level in (2,5):
                B(0,-.32,z-.063,width+.89,.62,.356,"frame")
        for i in range(n):
            x=(i+.5-.5*n)*pitch
            m.own("unit",tree,level,i)
            inset=side and (i==0 or i==n-1) and not core
            service=(olive and i in (n//2-1, n//2)) or (not olive and i%8==3)
            balcony=(not side and not service and
                     (i%4==1 if olive else i%3!=0 if bell else i%5==2 if not core else i%4==2))
            pane=MUTE[(i*31+level*17+tree*13+(level//3)*i)%len(MUTE)]
            if olive and (i*5+level*3)%23==2: pane="light"
            if core: pane=("shade","glass","store","shade","glass")[(level+i*2)%5]
            window=pitch*(.82 if balcony or core else .34 if service else .54 if olive else .682)
            if inset:window=pitch*.317
            sill=.13 if balcony or core else 1.08 if service else .858
            head=dy-(.355 if core else .544 if not service else .88)
            finish=("concrete" if service else "frame" if core else
                    "stone" if bell and (i%4==1 or side) else "ivory" if olive and i%2 else stone)
            with m.layer("15 · Reveals"):
                B(x,-.163,z+sill/2,pitch-.204,.435,sill,finish)
                B(x,-.161,z+(dy+head)/2,pitch-.204,.437,dy-head,finish)
                span=(pitch-.222-window)*.5
                for s in (-1,1):
                    B(x+s*(window+span)/2,-.178,z+(head+sill)/2,
                      span+.008,.459,head-sill+.011,finish)
                B(x,-.308,z+sill,window+.074,.428,.115,trim if core else "concrete")
            with m.layer("21 · Glass"):
                B(x,-.089,z+(head+sill)/2,window+.011,.116,head-sill+.019,pane)
            with m.layer("31 · Window bars"):
                if window>1.023:
                    B(x+window*.143,-.211,z+(head+sill)/2,.081,.141,head-sill+.068,trim)
                if balcony or core:
                    B(x,-.189,z+head-.428,window,.129,.073,trim)
                if bell and not service:
                    B(x,-.552,z+head+.019,window+.214,.452,.096,"plaster")
            if balcony:
                balconies(m,x,pitch-.245,z+.071,1.306 if bell else 1.11,
                          "high" if bell else "shade" if core else "steel",trim)
            if service and level%2==1:
                with m.layer("35 · Compressor boxes"):
                    B(x,-.578,z+.586,.849,.478,.561,"ivory")
                    B(x-.102,-.822,z+.6,.484,.046,.381,"slate")
            if core and (i%3==0 or i==n-1):
                with m.layer("33 · Vertical louvres"):
                    B(x+pitch*.36,-.619,z+dy/2,.672,.351,dy-.057,
                      "pool" if i%2 else "high")
    if not core:
        for i in range(n):
            dark=bell and i%4==0 or not olive and not bell and i%4==1
            if dark:
                with m.layer("16 · Solar fins"):
                    B((i+.03-n/2)*pitch,-.566,(top+start)/2,.472,.911,top-start+.364,
                      "umber" if bell else "slate")
    if core:
        with m.layer("16 · Solar fins"):
            for side in (-1,1):
                B(side*width*.5,-.41,(top+start)/2,.518,.864,top-start+.332,"chalk")
            B(0,-.463,top,width+1.1,.941,.588,"chalk")


def roof(m,poly,top,cores):
    with m.layer("10 · Roof deck"):
        m.extrude(poly,top-.256,top+.023,"roof")
        parapet(m,poly,top,.72)
        for x,y,w,d,h in cores:
            B=m.box
            B(x,y,top+h/2,w,d,h,"plaster")
            B(x,y,top+h,w+.407,d+.407,.251,"concrete")
            for side in (-1,1):
                with m.at(x,y-side*d/2,top,0 if side==1 else PI):
                    louvers(m,0,-.066,h*.47,w*.837,h*.54,"steel",7)
            rooftop(m,x,y,top+h+.077,w*.5,1.907,.952)
            with m.layer("38 · Safety rail"):
                for i in (-1,1):
                    m.bar((x+i*w*.45,y,top+h),(x+i*w*.45,y,top+h+2.148),.068,"metal")


def entrance(m,length,h,seed,finish="stone",facing=False):
    B=m.box
    n=max(1,round(length/6))
    for i in range(n):
        step=length/n
        x=step*(i+.5-n/2)
        if step<3.7:
            B(x,-.079,h*.5,step,.35,h,finish)
            continue
        B(x-step/2,-.328,h/2,.527,1.033,h,finish)
        if facing and i==n//2:
            doors(m,x,-.29,.143,step-.49,3.35,i)
        else:
            curtain(m,x,-.288,.173,step-.516,3.337,max(2,int(step/1.602)),None,
                    "silver" if i%4 else "frame",False,i+seed)
        B(x,-.196,(h+3.47)/2,step,.602,h-3.47,finish)
        if i%4==1 and facing:
            planter(m,x,-1.53,.073,step*.67)
    B(0,-.409,h-.129,length+.237,1.313,.253,"concrete")


def apartment(m,s):
    code,h,poly=s["id"],s["height"],s["poly"]
    bell,olive=code=="bell",code=="olive"
    base=5.73 if bell else 5.199
    B=m.box
    with m.layer("05 · Shell"):
        m.extrude(poly,-.829,.151,"concrete")
        m.extrude(poly,.151,base,"reveal")
        m.extrude(poly,base,h-.216,"void")
    for i,x,y,length,a in edges(poly):
        with m.at(x,y,angle=a):
            with m.layer("07 · Podium"):
                entrance(m,length,base,i,"brick" if bell else "concrete",length>30)
            floor_bays(m,code,i,length,base,h,s["levels"]-1)
    if olive:
        # The elevation has four narrow bronze recesses on either side
        # of one full-height lift shaft. The end fins stop under the brim.
        with m.layer("16 · Solar fins"):
            for side in (-1,1):
                with m.at(0,-9.74*side,angle=0 if side==1 else PI):
                    B(0,-.68,(h+base)/2,5.85,1.49,h-base,"plaster")
                    for level in range(s["levels"]-1):
                        z=base+(h-base)*(level+.5)/(s["levels"]-1)
                        B(0,-1.448,z,2.821,.122,1.773,"slate")
                        B(0,-1.514,z,.18,.127,1.855,"silver")
                    for x in (-24.9,-8.68,8.68,24.9):
                        for sign_ in (-1,1):
                            B(x+sign_*1.64,-.781,(h+base)/2,.337,1.819,h-base-.14,"copper")
                        for level in range(s["levels"]-1):
                            z=base+(h-base)*level/(s["levels"]-1)
                            B(x,-.989,z+.108,3.379,1.778,.216,"tan")
                            B(x,-1.82,z+.556,3.146,.098,.703,"metal")
                    for x in (-30.1,30.1):
                        B(x,-.64,(h+base)/2,1.54,1.3,h-base,"stone")
                    B(0,-2.461,4.34,15.31,5.601,.374,"slate")
                    for x in (-6.85,6.85):
                        B(x,-4.75,2.12,.51,.54,4.31,"copper")
                    letters(m,0,-5.292,4.36,"the Olive",6.391,.339,"light")
                    for x in [-12,12]:
                        planter(m,x,-2.17,0,7.381,"stone")
        B(0,0,h+.119,s["width"]+2.8,23.726,.388,"plaster")
        roof(m,poly,h+.313,[(0,0,14,12,3.95)])
        for x in (-23,-16,16,23):
            rooftop(m,x,0,h+.324,4.73,3.15,1.285)
    elif bell:
        # Split front, broken return and a framework of planted steel
        # cubes over the brick retail podium. Two signs face Bell Avenue.
        with m.layer("07 · Podium"):
            for x,y,w in [(-23.95,-7.82,40.67),(20.5,-17.984,48.06)]:
                B(x,y+1.121,.031,w+.483,4.65,.288,"deck")
                B(x,y+.895,5.36,w+.471,4.22,.74,"brick")
                B(x,y-.36,4.93,w+.29,1.98,.238,"frame")
                for j in range(8):
                    B(x+w*(j/7-.5),y+.22,2.518,.587,.774,5.001,"brick")
            for shop in shops("bell"):
                x,y=shop['xy']
                sign(m,x,y-.58,4.129,10.61,1.39,shop["sign"],shop["finish"])
                doors(m,x,y+.327,.147,9.968,3.513)
                with m.at(x,y-.076):
                    fit_shop(m,shop,8.742,0)
                    if shop["kind"]=="医疗":
                        for w,h in ((.935,.269),(.269,.935)):
                            B(-2.827,-.159,1.948,w,.128,h,"red")
                        B(2.91,-.142,1.911,1.447,.178,1.117,"ivory")
                        for j in range(3):
                            B(2.8,-.265,2.127-j*.225,.914,.114,.056,"teal")
            for x,y in [(3.79,-17.982),(-11.011,-7.82)]:
                with m.at(x,y):
                    B(0,-1.192,5.64,13.9,5.31,.536,"trim")
                    for i in range(5):
                        q=-6.75+3.375*i
                        for v in (-3.734,.919):
                            B(q,v,7.18,.19,.206,3.1,"frame")
                        B(q,-1.414,8.689,.181,4.826,.169,"frame")
                    for v in (-3.704,.921):
                        B(0,v,8.68,13.667,.194,.192,"frame")
                    for q in (-4.961,0,4.961):
                        planter(m,q,-3.25,5.87,2.671,"trim")
            sign(m,4.23,-21.112,5.314,6.672,1.368,"bell suites","frame","frost")
        roof(m,poly,h,[(-19,5.34,11.35,10,3.8),(19.7,-5.12,11.35,10,3.8)])
        for x,y in [(-34,6.5),(34,-5),(-5,9),(10,-10)]:
            rooftop(m,x,y,h+.011,5.36)
    else:
        with m.layer("24 · Porte cochère"):
            # Recessed drive-in bay below the low, floating entrance roof
            # visible in the front and right study plates.
            B(-14,-7.128,2.901,20,5.54,5.858,"slate")
            B(-14,-10.42,6.072,23.4,12.81,.472,"concrete")
            B(-14,-10.42,6.333,23.611,12.946,.129,"trim")
            for x in (-24.84,-3.16):
                B(x,-15.687,2.973,.605,.728,5.957,"slate")
                B(x,-16.027,2.348,.133,.085,4.347,"warm")
            for x in (-21.72,-6.273):
                louvers(m,x,-10.12,2.871,4.139,4.766,"wood",20)
            doors(m,-14,-10.218,.146,9.92,3.71)
            letters(m,-14,-10.232,4.68,"Tangerine Suites",10.27,.845)
            for i in range(9):
                B(-24+i*2.5,-12.937,5.744,.098,7.508,.24,"steel")
                B(-24+i*2.5,-14.478,5.598,.142,1.564,.07,"light")
            for x in (-28,0):
                planter(m,x,-13.821,.016,4.125,"tan")
        roof(m,poly,h,[(-41,5.47,11,9,3.1),(-1.65,5.47,11,9,3.1),(40,-7.52,11,9,3.1)])
        for x,y in [(-55,4.5),(-28,5.47),(13,8),(55,-8),(26,-8)]:
            rooftop(m,x,y,h+.007,6)


def core(m,s):
    """CORE SoHo. The north paired slabs are mapped building parts.
    The shorter west return, red core and planted court are photo estimates.
    """
    B=m.box
    poly=s["poly"]
    base,top=14.32,s["height"]
    with m.layer("05 · Shell"):
        m.extrude(poly,-.784,.116,"deck")
        m.extrude(poly,.116,base,"frame")
        m.extrude(poly,base-.18,base+.034,"deck")
    with m.layer("07 · Podium"):
        for i,x,y,length,a in edges(poly):
            with m.at(x,y,angle=a):
                entrance(m,length,4.211,i,"slate")
                n=max(1,round(length/5))
                pitch=length/n
                # Storeys two to four behind a framed screen.
                B(0,-.3,4.512,length+.23,.906,.587,"chalk")
                B(0,-.217,base-.217,length+.54,.663,.459,"chalk")
                for j in range(n):
                    u=(j+.5-n/2)*pitch
                    curtain(m,u,-.362,4.812,pitch,9.074,4,"shade","trim")
                    for level in (1,2):
                        B(u,-.559,4.771+3.04*level,pitch,.162,.194,"metal")
                    if j%2==1:
                        B(u,-.609,9.378,.631,.283,8.679,"pool")
                    if j%9==0:
                        B(u-pitch/2,-.556,9.339,.345,.558,9.526,"chalk")
        for shop in shops('core'):
            x,y=shop['xy']
            # Fix the sign to the front rail of the suspended canopy.
            sign(m,x,-54.205,3.584,6.654,.895,shop["sign"],shop["finish"])
            with m.at(x,y-.675):
                fit_shop(m,shop,5.84,0)
            doors(m,x,y-.537,.147,5.238,2.961)
        portico(m,11.322,-51.875,3.751,13.22,4.819)
        portico(m,-26.422,-51.292,3.218,7.26,2.697)
    west=[(36.31,-38.46),(49.29,-38.46),(49.29,39.45),(36.31,39.45)]
    for idx,part in enumerate([*s['parts'],west]):
        # The first two points on the northern wing lie on the same line.
        p=part[:1]+part[2:] if len(part)==5 else part
        with m.layer("08 · SoHo wings"):
            m.extrude(p,base,top,"slate")
            for j,x,y,w,angle in edges(p):
                with m.at(x,y,angle=angle):
                    floor_bays(m,"core",20*idx+j,w,base,top,8)
            roof(m,p,top,[])
            if idx<2:
                for x in ([-34,-21,-7] if idx==0 else [9,22]):
                    rooftop(m,x,-45.64,top+.021,6.6,4.32,1.376)
            else:
                for y in range(-26,36,12):
                    rooftop(m,42.7,y,top+.021,5.69,5.316,1.251)
    with m.layer("18 · Lift tower"):
        B(38.677,-45.14,24.739,15.62,12.235,41.323,"wall")
        for idx in (0,1):
            with m.at(38.677 if idx==0 else 46.13,-51.212 if idx==0 else -45.14,
                      angle=idx*PI/2):
                B(0,-.422,24.749,6.394,1.681,41.379,"red")
                curtain(m,0,-1.322,4.211,5.21,39.91,4,"shade","frame")
                for j in range(12):
                    B(0,-1.454,4.281+j*3.421,5.487,.19,.191,"silver")
                for j in (-1,1):
                    B(j*3.22,-1.346,24.798,.486,1.064,41.375,"crimson")
        sign(m,27.894,-51.777,39.139,9.881,4.586,"KIP","plaster","pine")
    # Open deck over the tapered retail footprint.
    with m.layer("19 · Courtyard"):
        B(13.827,-21.11,base+.065,33.411,11.695,.194,"pine")
        for j in range(10):
            B(-1.18+j*3.311,-21.11,base+.191,3.154,1.423,.086,"ivory")
        for j in range(7):
            for y in (-25.652,-17.194):
                planter(m,1.15+j*4.348,y,base+.137,3.533,"concrete")
        for j in range(4):
            rooftop(m,29.181,-9+j*8,base+.013,4.62,3.611)
        parapet(m,poly,base+.03,.96,.246,"stone")
