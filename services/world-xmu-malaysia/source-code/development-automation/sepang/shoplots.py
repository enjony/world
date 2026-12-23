"""Four independent rows. Survey plates 01, 04, 06 and 09.

Set the rhythm before emitting returns. All commercial strips have two public
faces except the short chamfers, which have their own glazing treatment.
"""
import math
from facade import (PI, curtain, doors, ledge, letters, louvers, parapet, planter,
                    portico, rooftop, sign)
from venues import row_centres, shops


def fit_shop(m,store,w,depth):
    # Furniture is an interpretation of the business type. Keep a clear
    # strip in the arcade and leave both door leaves free. The fabric
    # valance, corner blades and shop windows read from the side too.
    B=m.box
    kind=store["kind"]
    finish=store["finish"]
    with m.layer("48 · Retail displays"):
        x=w*.302
        if kind in ("餐饮","茶饮","咖啡"):
            wood="oak" if kind=="咖啡" else "wood"
            for side in (-1,1):
                q=x*side
                B(q,depth-.287,.576,w*.22,.376,.766,wood)
                B(q,depth-.311,.992,w*.239,.451,.088,"ivory")
                for j in range(5):
                    B(q+w*.043*(j-2),depth-.484,.563,.042,.037,.675,"umber")
                # A tray, service jars and a small card on the ledge.
                B(q-.107,depth-.316,1.049,.671,.257,.026,"frame")
                for j,tone in enumerate(("wall","tan","plaster")):
                    u=q-.326+.216*j
                    m.bar((u,depth-.313,1.061),(u,depth-.313,1.241+j*.037),
                          .142,"frost" if kind=="茶饮" else tone,sides=8)
                    B(u,depth-.321,1.253+j*.037,.153,.151,.029,finish)
                if side<0:
                    B(q,depth-.185,1.988,1.18,.105,1.181,wood)
                    B(q,depth-.247,1.988,1.094,.028,1.097,"frame")
                    for j in range(4):
                        B(q-.112,depth-.272,1.669+j*.205,.62-.067*(j%3),.028,.049,"chalk")
                        B(q+.369,depth-.272,1.669+j*.205,.134,.028,.048,"tan")
                else:
                    # Pendant lamps just inside the soffit.
                    for j in (-1,1):
                        u=q+j*.37
                        B(u,depth-.574,3.275,.022,.028,.961,"frame")
                        m.bar((u,depth-.574,2.728),(u,depth-.574,2.861),.289,"copper",sides=10)
                        m.bar((u,depth-.574,2.682),(u,depth-.574,2.746),.216,"warm",sides=10)
            if kind!="餐饮":
                for i in range(11):
                    a=w*((i+.5)/11-.5)*.839
                    b=w*.839/11
                    key=finish if i%2==0 else "ivory"
                    m.sweep([[(u,.34,2.853),(u,1.52,3.159)] for u in (a-b*.5,a+b*.5)],.047,key)
                    B(a,.344,2.777,b,.058,.164,key)
        if kind in ("采购","文印","寄件"):
            # Merchandising racks or parcel lockers, in different modules.
            for side in (-1,1):
                q=x*side
                width=w*.219
                B(q,depth-.194,1.196,width,.217,2.032,"frame")
                for j in range(4):
                    top=.267+j*.456
                    B(q,depth-.29,top,width+.026,.448,.08,"metal")
                    for k in range(4):
                        a=q+width*((k+.5)/4-.5)
                        color=("red","ivory","blue","tan","jade")[(k*11+j*3)%5]
                        if kind=="寄件":
                            B(a,depth-.364,top+.226,width*.245,.272,.385,
                              finish if k==1 else "steel")
                            B(a+.077,depth-.514,top+.312,.068,.044,.059,"frame")
                        else:
                            h=.324 if kind=="文印" else .194+(k+j)%3*.063
                            B(a,depth-.332,top+.04+h/2,width*.207,.26,h,color)
                            B(a,depth-.471,top+.077+h*.51,width*.19,.029,.075,"text")
                B(q,depth-.363,2.156,width,.371,.213,finish)
        if kind in ("洗衣","医疗"):
            # Projecting symbol to find the laundry or clinic down the row.
            u=w*.383
            B(u,-.196,3.135,.091,1.081,.071,"steel")
            B(u,-.443,2.769,.122,.665,.667,"chalk")
            for v in (-1,1):
                if kind=="医疗":
                    for d,h in [(.41,.129),(.129,.41)]:
                        B(u+v*.067,-.443,2.769,.029,d,h,"red")
                else:
                    m.bar((u+v*.059,-.443,2.769),(u+v*.082,-.443,2.769),.428,"blue",sides=12)
                    m.bar((u+v*.081,-.443,2.769),(u+v*.102,-.443,2.769),.272,"frost",sides=12)


def five_foot_way(m,width,depth,index,store,kind):
    avenue=kind=='avenue'
    giverny=kind=='giverny'
    jasper=kind=='jasper'
    arena=kind=='arena'
    col=.51 if jasper else .415
    concrete="ivory" if jasper else "stone" if arena else "concrete"
    brick="clay" if jasper else "brick" if avenue else "tan" if giverny else "slate"
    B=m.box
    ground=.15
    # Each unit owns its left column, one shop entrance, and one soffit.
    B(-width/2,.08,2.023,col,.584,3.793,concrete)
    B(-width/2,.07,.358,col+.13,.692,.475,"slate")
    B(-width/2,depth/2,2.03,.254,depth+.16,3.86,"ivory")
    B(0,depth/2-.16,3.935,width+.012,depth+1.11,.34,"ivory")
    B(0,depth/2+.053,.092,width,depth+.55,.174,"deck")
    B(0,depth+.054,3.66,width,.56,.69,concrete)
    if store or index%7!=0 or giverny:
        doors(m,0,depth,.178,width-.31,3.159,index)
        B(-width*.332,depth-.149,.36,width*.249,.34,.39,"concrete")
    else:
        with m.layer("34 · Roller shutters"):
            B(0,depth+.023,1.726,width-.18,.14,3.17,"stone")
            for j in range(19):
                B(0,depth-.06,.278+j*.16,width-.24,.072,.058,"silver")
    if store:
        finish,label=store['finish'],store['sign']
        fit_shop(m,store,width,depth)
    else:
        finish,label=(("slate","pine","red","marine","umber","jade","frame")[index%7],None)
    if not store and giverny:finish="navy"
    if not store and jasper:finish="concrete"
    sign(m,0,-.396,3.602,width-.123,.89,label,finish)
    if not label:
        # Plain fascia inserts indicate unnamed tenancies.
        B(-.175*width,-.414,3.57,.44*width,.037,.068,"concrete")
        B(width*.178,-.414,3.57,.14*width,.037,.068,"silver")
    if store and store['kind']=="医疗":
        for w,h in [(.52,.142),(.142,.52)]:
            B(width*.369,depth-.119,1.895,w,.071,h,"red")
        B(-width*.393,depth-.08,1.795,.94,.132,.59,"frost")
    if store and store['kind']=="洗衣":
        with m.layer("45 · Laundry"):
            for j in (-1,1):
                for k in (1.55,2.27):
                    q=k*j
                    B(q,depth-.271,.805,.71,.62,1.18,"plaster")
                    m.bar((q,depth-.5,.74),(q,depth-.604,.74),.526,"steel",sides=12)
                    m.bar((q,depth-.593,.74),(q,depth-.628,.74),.406,"shade",sides=12)
    with m.layer("46 · Arcade fittings"):
        B(0,.77,3.711,1.294,.178,.113,"light")
        if index%4==0:
            B(-width/2,-.258,2.491,.239,.243,.478,"trim")
            B(-width/2,-.387,2.52,.166,.053,.302,"warm")
        if index%5==1 and not arena and not store:
            planter(m,-width*.275,.486,.17,width*.31,brick)
    if giverny:
        with m.layer("27 · Canvas awnings"):
            # Each strip is pitched, producing a striped edge and real shadow.
            key="navy" if index%3 else "trim"
            for j in range(5):
                a,b=-.21-.395*j,-.21-.395*(j+1)
                za,zb=4.09-.163*j,4.09-.163*(j+1)
                m.sweep([[(x,b,zb),(x,a,za)] for x in (-width*.499,width*.499)],
                        .064,"tan" if j in (1,4) else key)
            B(0,-2.135,3.185,width,.101,.231,key)
            for i in (-1,1):
                m.bar((i*(width*.5-.17),-.083,3.01),
                      (i*(width*.5-.17),-2.056,3.27),.057,"trim")


def upper(m,kind,width,index,num,height):
    avenue=kind=="avenue"
    jasper=kind=="jasper"
    giverny=kind=="giverny"
    edge="clay" if jasper else "brick" if avenue else "plaster" if giverny else "slate"
    frame="steel" if jasper else "frame"
    cap="brick" if avenue else "ivory" if giverny else "chalk"
    B=m.box
    post=.56 if avenue or jasper else 1.06 if giverny and index%2 else .474
    step=(height-4.11)/num
    for level in range(num):
        z=4.11+step*level
        with m.layer("11 · Spandrels"):
            B(0,.19,z+.334,width-.004,.62,.684,"slate" if giverny else "ivory" if jasper else "stone")
            B(0,.167,z+step-.435,width-.004,.688,.904,
              "brick" if avenue else "frame" if giverny else "wall")
            if kind=="arena":
                B(0,-.222,z+.387,width-.368,.172,.68,("pink","violet","marine","red")[index%4])
            if avenue:
                # Recessed brickwork gains a shallow terracotta course and cap.
                B(0,-.214,z+step-.36,width-.73,.219,.918,
                  ("sienna","clay","brick","clay")[index%4])
                for i in range(3):
                    B(0,-.332,z+step-.635+i*.237,width-.852,.041,.035,"umber")
        curtain(m,0,.073,z+.651,width-post,step-1.457,4 if jasper else 5,
                ("glass","store","shade","glass","high")[(level+index)%5],frame)
        with m.layer("31 · Frames"):
            B(0,-.058,z+.657,width-post+.17,.374,.136,"ivory" if jasper else "metal")
            B(0,-.041,z+step-.852,width-post+.1,.415,.134,"concrete")
    with m.layer("13 · Piers"):
        B(-width/2,-.065,(height+4.2)*.5,post,.778,height-3.64,edge)
        if jasper or avenue:
            B(-width/2,-.476,(height+4.24)*.5,post-.06,.08,height-3.84,
              "peach" if jasper else "clay")
        if jasper and index%3==1 or giverny and index%2:
            B(-width/2+.46,-.22,(height+4.2)*.5,.318,.72,height-3.44,"trim")
        B(0,.028,height+.38,width-.175,.442,.8,cap)
        B(0,-.002,height+.804,width-.156,.523,.101,"silver")


def avenue_gate(m,d):
    B=m.box
    # The photo shows daylight through the arcade below the display.
    # Two enclosed stair flights sit to the west, leaving the other side open.
    B(0,0,8.87,17.89,d,8.01,"trim")
    B(0,0,13.242,20.14,d+5.3,.426,"slate")
    B(0,0,13.493,20.19,d+5.33,.103,"steel")
    for side in (-1,1):
        with m.at(0,-side*d/2,angle=0 if side==1 else PI):
            curtain(m,0,-.336,4.72,17.64,8.174,11,"glass","frame")
            B(0,-.581,8.674,14.412,.446,6.526,"frame")
            B(0,-.865,8.694,13.835,.174,6.069,"teal")
            B(0,-.994,8.699,13.44,.121,5.709,"jade")
            for i,key in enumerate(("marine","pool","olive","blue")):
                x=(-5.69,-4.74,4.74,5.69)[i]
                z=8.787+(-1 if i in (1,3) else 1)*.59
                with m.layer("40 · Gate panels"):
                    m.bar((x-.57,-1.099,z-.57),(x+.57,-1.099,z+.57),.082,key,1.607)
            letters(m,0,-1.07,9.082,"bell",7.06,2.66)
            letters(m,0,-1.071,7.042,"S U N S U R I A   C I T Y",7.81,.61)
            for a in (-1,1):
                B(7.68*a,.07,2.45,.79,1.244,4.92,"stone")
                B(8.37*a,-.311,8.86,.35,.806,8.59,"metal")
                B(7.13*a,-.888,8.98,.159,.324,7.539,"slate")
            portico(m,0,0,4.58,20.72,3.349)
    with m.layer("23 · Escalators"):
        for a in (-1,1):
            x=3.27+a*.86
            m.bar((x,-7.22,.257),(x,1.42,4.805),1.713,"trim",.401)
            for j in range(26):
                B(x,-7.29+j*.338,.226+j*.179,1.32,.354,.199,"steel")
            for q in (-.756,.756):
                m.bar((x+q,-7.32,.664),(x+q,1.45,5.3),.122,"slate",1.39)
                m.bar((x+q,-7.32,1.407),(x+q,1.45,6.043),.129,"frame",.091)
            B(x,2.48,4.77,1.757,2.335,.23,"silver")


def cafe(m,x,y,shade):
    # Small bistro sets sit clear of the covered path.
    with m.layer("47 · Café"):
        m.bar((x,y,0),(x,y,2.88),.065,"frame",sides=8)
        m.bar((x,y,.73),(x,y,.811),1.08,"oak",sides=12)
        for i in (-1,1):
            for j in (-1,1):
                m.box(x+i*.95,y+j*.16,.228,.067,.068,.468,"trim")
            m.box(x+i*.95,y,.479,.42,.51,.095,"wood")
            m.box(x+i*1.135,y,.693,.064,.51,.429,"oak")
        for j in range(10):
            a=2*PI*j/10
            b=2*PI*(j+1)/10
            p=[(x,y,3.081),(x+1.563*math.cos(a),y+1.563*math.sin(a),2.502),
               (x+1.563*math.cos(b),y+1.563*math.sin(b),2.502)]
            m.mesh(p+[(u,v,z-.047) for u,v,z in p],[(0,1,2),(5,4,3),(1,4,5,2)],shade)


def row(m,s):
    code=s["id"]
    w,d,h=s['width'],s['depth'],s['height']
    B=m.box
    avenue=code=='avenue'
    arena=code=='arena'
    giverny=code=='giverny'
    jasper=code=='jasper'
    centers=row_centres(code,w)
    step=abs(centers[1]-centers[0])
    stores=shops(code)
    depth=2.13 if avenue else 1.93
    if arena:
        m.extrude(s['poly'],-.667,.152,"concrete")
    else:
        B(0,0,-.245,w+.22,d+.64,.785,"concrete")
    if avenue:
        spans=[(a*(w/4+4.45),w*.5-8.9) for a in (-1,1)]
        avenue_gate(m,d)
    else:
        spans=[(0,w if not arena else 86.8)]
    for x,width in spans:
        with m.layer("05 · Shell"):
            B(x,0,1.989,width,d-depth*2-1.15,3.8,"reveal")
            B(x,0,(h+4.06)/2,width,d-1.637,h-4,"concrete")
            B(x,0,h-.087,width+.167,d-.29,.211,"roof")
            for k in range(round(width/5.8)):
                B(x+((k+.5)/round(width/5.8)-.5)*width,0,h+.081,.129,d-.526,.164,"steel")
        for j in range(max(1,round(width/27))):
            a=x+width*((j+.5)/max(1,round(width/27))-.5)
            rooftop(m,a,d*.129,h+.016,3.711,2.516,1.176)
            if avenue or giverny:
                with m.layer("26 · Skylights"):
                    B(a,0,h+.218,1.92,d*.793,.284,"high")
                    for k in (-1,1):
                        B(a+k*.936,0,h+.376,.098,d*.795,.102,"silver")
    for a in (-1,1):
        with m.at(0,-a*d/2,angle=0 if a==1 else PI):
            for j,cx in enumerate(centers):
                x=cx*a
                store=next((v for v in stores if v["side"]==a and abs(v['xy'][0]-cx)<.08),None)
                m.own("street",a,x,step)
                corner=abs(x)>w/2-step*1.25 if not arena else abs(x)>32
                height=h+4.07 if (jasper or arena) and corner else h
                with m.at(x,0):
                    five_foot_way(m,step,depth,j,store,code)
                    upper(m,code,step,j,s['levels']-1+int(height>h),height)
                    if giverny and j in (1,5,11,15) and a==1:
                        cafe(m,0,-3.851,"crimson" if j%3 else "tan")
            # Terminating piers close the outside edge of each wing.
            for x in ([w*.5,-8.9] if avenue else [43.4] if arena else [w*.5]):
                B(x,.05,h/2,.416,.654,h,"slate" if arena else "clay")
    if arena:
        arena_returns(m,h,d,step)
        return
    for a in (-1,1):
        # Corner offices have a higher roof, glazed return and additional
        # floor. Keep the raised cap physically seated on the main volume.
        size=step if jasper else 0
        if size:
            x=(w/2-size/2-.14)*a
            B(x,0,h+1.991,size,d-1.58,4.117,"wall")
            B(x,0,h+4.137,size+.052,d-.74,.211,"roof")
        with m.at(a*w/2,0,angle=a*PI/2):
            levels=s['levels']-1+int(bool(size))
            top=h+(4.07 if size else 0)
            B(0,.357,top*.5,d-.43,.832,top,"ivory" if jasper else "concrete")
            for j in range(levels):
                curtain(m,0,-.264,4.82+j*4.188,d*.65,2.784,8,"shade","silver")
                ledge(m,0,0,4.506+j*4.188,d*.72,.585)
            if size:
                for e in (-1,1):
                    B(e*d*.351,-.252,top/2,.74,.642,top+.781,"clay")
            else:
                louvers(m,0,-.074,1.914,4.4,2.16,"metal",9)
            sign(m,0,-.435,3.604,min(12,d*.6),.946,
                 {"jasper":"JASPER SQUARE","giverny":"GIVERNY WALK",
                  "avenue":"BELL AVENUE"}[code],"jade" if avenue else "trim")


def arena_returns(m,h,d,pitch):
    # Plate 09 has clipped corners on the east frontage. Wrap the glass
    # and coloured bands across the two chamfers and the rear returns.
    B=m.box
    cap=h+4.07
    for a in [-1,1]:
        edge=[(a*43.4,-d/2),(a*49.202,-5.031),(a*49.206,d/2),(a*43.4,d/2)]
        x=a*(43.4-pitch)
        B(x,0,h+2.006,2*pitch,d-1.27,4.132,"slate")
        B(x,0,cap,2*pitch,d-.372,.251,"roof")
        m.extrude(edge,.118,cap,"trim")
        m.extrude(edge,cap-.018,cap+.126,"roof")
        parapet(m,edge,cap,.568,.181,"plaster")
        for i,((p,q),(u,v)) in enumerate(zip(edge,edge[1:])):
            w=math.hypot(u-p,v-q)
            angle=math.atan2(v-q,u-p)+(PI if a<0 else 0)
            with m.at((p+u)/2,(q+v)/2,angle=angle):
                doors(m,0,-.294,.148,w-.46,3.432,i)
                B(0,-.388,3.882,w+.64,1.036,.359,"plaster")
                for j in range(3):
                    z=4.012+(cap-4.012)*j/3
                    curtain(m,0,-.206,z+.67,w-.27,3.348,round(w/1.412),"glass","frame")
                    B(0,-.398,z+.392,w+.231,.426,.742,("marine","jade","slate")[j])
                    B(0,-.418,z+4.091,w+.34,.773,.379,"plaster")
                B(-w*.5,-.218,cap/2,.391,.522,cap,"slate")
                if i==1:
                    sign(m,0,-.812,12.988,14.704,1.421,"ARENA XCHANGE","crimson")
        rooftop(m,x,1.674,cap+.116,5.4)
