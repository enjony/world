"""Generate small, repeatable, edge-padded cutout textures for real branch meshes."""
import math as m
import random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
import cv2

OUT=Path(__file__).resolve().parents[2]/'source-code/frontend-web-ux/src/assets'
rng=random.Random(377510)
u=rng.uniform

def save(name,image):
    image=image.resize((512,512),Image.Resampling.LANCZOS)
    a=np.array(image)
    # Straight alpha WebP. Bleed the nearest surrounding colours into cut pixels.
    c=a[:,:,:3].copy()
    c[a[:,:,3]<18]=0
    c=cv2.dilate(c,np.ones((7,7),np.uint8))
    a[:,:,:3]=np.where((a[:,:,3]<18)[:,:,None],c,a[:,:,:3])
    Image.fromarray(a).save(OUT/(name+'.webp'),quality=92,method=6,exact=True)

def spray():
    image=Image.new('RGBA',(1024,1024))
    d=ImageDraw.Draw(image)
    def shoot(x,y,angle,length,level,width):
        dx,dy=m.sin(angle),-m.cos(angle)
        xx,yy=x+dx*length,y+dy*length
        if not level:
            power=u(.51,1.25)
            col=tuple(int(power*i) for i in (115,146,49))
            mid=(x*.5+xx*.5,y*.5+yy*.5)
            for sign in (-1,1):
                w=length*u(.14,.224)*sign
                d.polygon([(x,y),(mid[0]+dy*w,mid[1]-dx*w),(xx,yy)],tuple(int(c*(1.18 if sign>0 else .89)) for c in col))
            return
        d.line((x,y,xx,yy),fill=(96,94,42),width=max(1,int(width)))
        children=[8,9,9,7][level-1]
        for i in range(children):
            t=.14+.84*(i+u(.12,.88))/children
            tx,ty=x+length*dx*t,y+length*dy*t
            a=angle+(-1)**i*u(.38,1.24)
            shoot(tx,ty,a,length*u(.39,.65)*(1.05-.31*t),level-1,width*.45)
    shoot(521,1003,-.09,531,4,12)
    shoot(517,961,.35,424,3,9)
    shoot(512,881,-.53,355,3,8)
    save('spray',image)

def palm():
    image=Image.new('RGBA',(1024,1024))
    d=ImageDraw.Draw(image)
    for side in (-1,1):
        for i in range(64):
            t=.03+(i+u(-.27,.27))*.0145
            w=side*u(310,450)*m.sin(m.pi*t**.78)**.64
            x,y=512,1024*(1-t)
            height=u(68,136)*(1.21-.62*t)
            a=u(.64,1.12)
            color=tuple(int(j*a) for j in (108,144,43))
            h=u(6,15)*(1.13-.45*t)
            for s in (-1,1):
                d.polygon([(x,y),(x+w*.27,y-height*.48+s*h),(x+w*.75,y-height*.83+s*h*.68),(x+w,y-height),(x+w*.46,y-height*.68)],fill=tuple(int(c*(.84 if s<0 else 1.12)) for c in color))
    d.polygon([(494,1024),(512,0),(530,1024)],fill=(150,154,65))
    save('frond',image)


def rain():
    # A pinnate spray, with curved leaflets either side of the central vein.
    # Independent stream so changing a hedge does not move the roadside leaves.
    u=random.Random(1851).uniform
    image=Image.new('RGBA',(1024,1024))
    d=ImageDraw.Draw(image)
    def at(p,theta,length):
        return p[0]+m.sin(theta)*length,p[1]-m.cos(theta)*length
    def paint(p,theta,length,tone):
        bend=u(-.30,.3)
        w=u(.118,.293)*length
        def node(t,offset):
            return at(at(p,theta+t*bend,length*t),theta+m.pi*.5,offset*w)
        left=node(.59,0)
        end=node(1,0)
        for side in (-1,1):
            value=tone*u(.84,1.17)
            d.polygon([p,node(.31,.76*side),node(.62,side),node(.83,.63*side),end,left],
                      tuple(round(c*value) for c in (101,136,54)))
        if length>39:
            d.line([p,left,end],fill=tuple(round(c*tone) for c in (139,156,75)),width=1)
    def shoot(p,theta,length,level,side=1):
        n=[0,7,6,10][level]
        bend=u(-.13,.12)+[0,.34,.16,.021][level]*side
        tone=u(.64,1.34)
        for i in range(n):
            t=(i+.5)/n
            a=theta+bend*t
            end=at(p,a,length/n)
            d.line([p,end],fill=(85,76,45) if level>1 else (122,137,54),
                   width=max(1,round([0,2,5,11][level]*(1.-.77*t))))
            if i or level==1:
                if level==1:
                    for sign in (-1,1):
                        phi=a+sign*u(.56,1.4)
                        paint(at(p,a,u(0,.9)*length/n),phi,u(.238,.408)*length*(1.-.5*t),tone*u(.65,1.23))
                else:
                    sign=(-1)**i
                    phi=a+sign*u(.64,1.34)*(1.-.3*t)
                    shoot(p,phi,length*u(.46,.73)*(1.-.54*t),level-1,sign)
            p=end
        if level==1:
            paint(end,a,length*.23,tone)
        else:
            shoot(p,a,length*.245,level-1,side)
    shoot((512,1024),-.013,708,3)
    save('rain',image)

if __name__=='__main__':
    spray()
    palm()
    rain()
