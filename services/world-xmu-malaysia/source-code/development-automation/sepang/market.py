"""KIPMall · plate 07. The aerial view determines the orientation of the
long roof monitor and three banks of photovoltaic panels, the map the
sawtooth entry apron. Access is from the west."""
from facade import (PI, curtain, doors, ledge, letters, louvers, portico,
                    rooftop, sign)
from venues import shops
from shoplots import fit_shop


def panels(m, x0,x1,y0,y1,top):
    B=m.box
    nx=max(1,round((x1-x0)/2.061))
    ny=max(1,round((y1-y0)/3.841))
    pitch=(x1-x0)/nx
    step=(y1-y0)/ny
    with m.layer("29 · Photovoltaics"):
        for i in range(nx):
            x=x0+(i+.5)*pitch
            z=top(x)
            B(x,(y0+y1)/2,z-.047,pitch+.007,y1-y0,.141,"steel")
            for j in range(ny):
                B(x,y0+(j+.5)*step,z+.037,pitch-.064,step-.056,.063,
                  "solar" if (i*3+j)%13 else "navy")


def mall(m,s):
    B=m.box
    with m.layer("05 · Hall"):
        m.extrude(s["poly"],-.86,.157,"deck")
        m.extrude(s["poly"],.157,9.262,"concrete")
        m.sweep([[(x,y,z) for y in (-85.52,117.126)] for x,z in
                 [(-43.17,9.522),(-8.41,11.83),(43.12,9.522)]],2.848,"ivory")
        B(-8.41,25.65,11.81,14.18,138.35,3.02,"metal")
        B(-8.41,25.65,13.43,14.64,138.89,.25,"steel")
        B(21.7,-103.8,10.06,35.1,16.38,2.42,"stone")
        B(35.5,-111,8.96,14.65,12.42,17.65,"plaster")
        B(2.3,-98.15,6.72,12.38,10.4,13.34,"slate")
        for i in range(23):
            B(-8.413,-43.65+6.3*i,12.506,14.431,.151,1.681,"steel")
    def slope(x):
        return 12.015-abs(x+8.41)*(.0664 if x<-8.41 else .0448)
    panels(m,-40.118,-17.281,-79,82.54,slope)
    panels(m,-14.998,-1.926,-39.47,93.61,lambda _:13.714)
    panels(m,1.382,19.654,-80.36,84.743,slope)
    panels(m,-13.166,-2.451,-81.762,-47.2,lambda _:12.319)
    with m.layer("30 · Seam roof"):
        for j in range(21):
            x=20.491+j
            B(x,16.34,slope(x)-.138,.058,198.882,.102,"silver")
        for i in range(4):
            rooftop(m,-31.121,-58+i*38,slope(-31.121)+.024,5.731,6.525,2.669)
        rooftop(m,35.052,-111,17.759,7.24,6.443,2.736)
        for i in range(5):
            rooftop(m,-32.471+i*15.127,104.013,slope(-32.471+i*15.127)-.553,6.431,5.211,1.732)
    with m.layer("09 · Loading court"):
        with m.at(0,116.58,angle=PI):
            ledge(m,0,0,4.664,76,4.335)
            for j in range(9):
                x=(j-4)*8.574
                louvers(m,x,-.214,2.245,5.42,4.051,"steel",18)
                for e in (-1,1):
                    B(x+e*3.057,-.762,.632,.229,.229,1.237,"yellow")
        for side in (-1,1):
            with m.at(side*42.657,16.177,angle=side*PI/2):
                B(0,-.087,8.911,201.651,.572,.862,"slate")
                B(0,-.093,4.564,201.639,.513,.411,"metal")
                for i in range(26):
                    x=(i-12.5)*7.739
                    B(x,-.117,4.435,.391,.451,8.938,"wall")
                    if i%6==3:
                        doors(m,x+2.36,-.315,.16,3.624,3.183)
                        ledge(m,x+2.36,-.292,3.691,4.919,2.312)
                    if i%3==0:
                        louvers(m,x+2.711,-.043,6.83,4.571,1.992)
                    if i in (0,2,5):
                        curtain(m,x+3.851,-.267,.247,7.274,3.786,5)
    with m.layer("07 · Forecourt"):
        for x,y,w,levels in [(-23.1,-85.186,39.514,1),(-.09,-93.649,6.366,2),
                              (15.741,-105.36,25.397,2),(35.533,-117.169,14.319,2)]:
            n=round(w/6)
            for i in range(n):
                a=x+((i+.5)/n-.5)*w
                doors(m,a,y-.327,.151,w/n-.361,3.522,i)
                B(a-w/n*.5,y-.392,2.468,.387,1.038,4.691,"plaster")
            B(x,y-.52,4.035,w+.449,1.274,.648,"trim")
            if levels==2:
                curtain(m,x,y-.412,4.493,w,4.246,n*4,"glass","silver")
                B(x,y-.338,8.84,w+.277,1.087,.464,"ivory")
        # Raised entrance box and red steel terrace to its left.
        curtain(m,2.299,-103.581,4.495,11.825,8.447,8,"glass","metal")
        curtain(m,2.301,-103.604,.151,11.831,4.36,6,"shade","silver")
        doors(m,2.334,-103.782,.125,7.76,3.114)
        portico(m,2.317,-103.672,4.183,13.131,6.142)
        # Keep the adjoining restaurant (OSM 886413865) as its own
        # building. The terrace stops at the party wall, left of MR.DIY.
        B(-10.644,-91.324,4.464,13.602,12.731,.434,"crimson")
        for j in range(7):
            B(-17.277+j*2.214,-91.29,4.736,.183,12.83,.197,"red")
            if j in (0,6):
                B(-17.277+j*2.214,-96.65,2.179,.271,.289,4.442,"brick")
        with m.layer("41 · Entrance sign"):
            x=35.5
            B(x,-117.318,13.381,15.161,1.146,6.246,"crimson")
            sign(m,x,-118.025,13.396,14.945,5.628,"KIPMALL","red","text",False)
            letters(m,x,-117.283,9.779,"KOTA   WARISAN",11.528,.676,"trim")
        with m.at(42.981,-111,angle=PI/2):
            sign(m,0,-.331,13.391,13.478,5.711,"KIPMALL","red")
            curtain(m,0,-.171,.238,11.736,3.781,7,"glass","silver")
            curtain(m,0,-.174,4.471,11.736,4.423,7,"glass","silver")
        for shop in shops("mall"):
            x,y=shop["xy"]
            if shop["code"]=="econsave":
                # Tenant wayfinding on the shared public entrance. The
                # supermarket itself is set back inside the shopping hall.
                with m.at(x,-103.934):
                    fit_shop(m,shop,9.91,0)
                sign(m,x,-110.02,4.636,10.231,1.254,shop["sign"],shop["finish"])
            elif shop["code"]=="diy":
                with m.at(x,-85.725):
                    fit_shop(m,shop,6.104,0)
                sign(m,x,-97.941,4.492,7.61,1.119,shop["sign"],shop["finish"])
            else:
                with m.at(x,y-.461):
                    fit_shop(m,shop,6.318,0)
                sign(m,x,y-1.322,4.148,
                     7.62,1.49,shop["sign"],shop["finish"])
