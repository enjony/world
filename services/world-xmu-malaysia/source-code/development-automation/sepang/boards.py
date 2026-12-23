"""Lay out true orthographic Cycles frames with independent metre bars.

Requires Pillow. Source frames and camera JSON are produced by studio.py.
The dimensions in the title block refer to the mapped ground footprint.
"""
from pathlib import Path
import argparse
import hashlib
import json
import math
import os
from PIL import Image, ImageDraw, ImageFont
from layout import plans

BG = '#182f36'
GRID = '#1f3940'
INK = '#f1f1e8'
LIGHT = '#acc5c3'
DIV = '#4a6669'
CYAN = '#7bdcc6'
GOLD = '#eac194'
BOLD = os.getenv('SHEET_BOLD','/System/Library/Fonts/Supplemental/Arial Bold.ttf')
REG = os.getenv('SHEET_REGULAR','/System/Library/Fonts/Supplemental/Arial.ttf')
MONO = os.getenv('SHEET_MONO','/System/Library/Fonts/Monaco.ttf')
TITLES = {
    'avenue': 'SHOPFRONTS   /   CENTRAL PASSAGE',
    'bell': 'OFFSET WINGS   /   TERRACE',
    'olive': 'APARTMENTS   /   CENTRAL BLOCK',
    'jasper': 'SHOP OFFICES   /   SOUTH ROW',
    'tangerine': 'APARTMENTS   /   STEPPED PLAN',
    'giverny': 'SHOPS   /   LAKESIDE ROW',
    'core': 'PODIUM   /   SOHO WINGS',
    'arena': 'SHOP OFFICES   /   NORTH ROW',
    'mall': 'MALL   /   WEST ENTRANCE',
    'erl': 'CONCOURSE   /   TWIN CANOPIES',
}


def board(root,out,s,index,stage):
    canvas=Image.new('RGB',(5120,3520),BG)
    draw=ImageDraw.Draw(canvas)
    def text(x,y,txt,size=36,f=MONO,col=LIGHT,anchor='lm'):
        draw.text((x,y),txt,font=ImageFont.truetype(f,size),fill=col,anchor=anchor)
    def line(x,y,u,v,color=DIV,weight=3):
        draw.line((x,y,u,v),fill=color,width=weight)
    for i in range(150,4971,60):
        for j in range(435,3248,60):
            draw.ellipse((i-1,j-1,i+1,j+1),fill='#365055')
    code=s['id']
    text(150,120,'XMUM    /    SEPANG                                        ARCHITECTURE     •     '+stage.upper(),38,MONO,CYAN)
    text(150,280,s['name'],139,BOLD,INK)
    text(4970,115,'SUNSURIA CITY    +    KOTA WARISAN',36,MONO,LIGHT,'rm')
    text(4970,273,f'{index:02d}   /   10',89,MONO,GOLD,'rm')
    line(150,408,4970,408)
    # Each view is letterboxed. Never stretch pixels to fit the page.
    normal = {'front':(150,548,3070,1840), 'right':(3310,548,4970,1840),
              'plan':(150,2130,3070,3156), 'info':(3310,2120,4970,3156)}
    strips = {'front':(150,556,4960,1150), 'right':(150,2370,2650,3176),
              'plan':(150,1440,4960,2078), 'info':(3000,2350,4950,3170)}
    tall = {'front':(150,560,2890,1380), 'right':(150,1660,2890,2250),
            'plan':(3110,560,4970,3130), 'info':(150,2460,2890,3170)}
    panels = tall if code=='mall' else strips if code in ('avenue','giverny','arena') else normal
    report = {}
    for view,name in [('front','01     FRONT  ELEVATION'),('right','02     RIGHT  ELEVATION'),('plan','03     ROOF  PLAN')]:
        fn = root/f'{code}.{view}.png'
        with Image.open(fn) as src:
            im=src.convert('RGBA')
        meta=json.loads(fn.with_suffix('.json').read_text())
        assert meta['stage']==stage and meta['site']==code and meta['view']==view
        assert im.size==tuple(meta['pixels']) and max(im.size)>=3840
        alpha=im.getchannel('A')
        bounds=alpha.getbbox()
        assert bounds and min(*bounds[:2], im.width-bounds[2],im.height-bounds[3])>4, fn
        x,y,u,v=panels[view]
        text(x,y-56,name,39,MONO,INK)
        im=im.crop(bounds)
        scale=min((u-x-80)/im.width,(v-y-94)/im.height)
        size=(round(im.width*scale),round(im.height*scale))
        im=im.resize(size,Image.Resampling.LANCZOS)
        x1=(u+x-size[0])//2
        y1=(v+y-size[1])//2
        line(x1-18,y1+size[1]+4,x1+size[0]+18,y1+size[1]+4,DIV,2)
        canvas.paste(im,(x1,y1),im)
        px=scale*max(meta["pixels"])/meta['scale']
        units=next((n for n in [50,25,20,10,5,2,1] if n*px<min((u-x)*.25,590)),1)
        right=u-32
        width=round(units*px)
        text(right-width-24,y-56,f'{units} m',32,MONO,CYAN,'rm')
        for j in range(4):
            line(right-width+j*width/4,y-54,right-width+(j+1)*width/4,y-54,
                 CYAN if j%2==0 else DIV,12)
        line(right-width,y-73,right-width,y-35,CYAN)
        line(right,y-73,right,y-35,CYAN)
        for a,b in [(x,y),(u,y),(x,v),(u,v)]:
            line(a-12,b,a+12,b,DIV)
            line(a,b-12,a,b+12,DIV)
        report[view]=dict(dimensions=meta['pixels'],renderHash=hashlib.sha256(fn.read_bytes()).hexdigest(),
                          bounds=bounds,metresPerPixel=round(meta['scale']/max(meta['pixels']),7))
    x,y,u,v=panels['info']
    text(x,y-36,'04     MAP  CONTROL',39,MONO,INK)
    unit=(v-y)/6.7
    line(x,y+unit*.25,u,y+unit*.25)
    labels=[
        ('TYPE',TITLES[code]),
        ('FOOTPRINT',f"{s['width']:.1f}  ×  {s['depth']:.1f} m"),
        ('FRONT BEARING',f"{(180-math.degrees(s['angle']))%360:.1f}°   TRUE"),
        ('CENTRE',f"{2.8329+s['center'][1]/110577:.6f} N   {101.7029+s['center'][0]/111184.4:.6f} E"),
        ('OSM WAY',str(s['way']))
    ]
    for i,(label,value) in enumerate(labels):
        t=y+(i+1.15)*unit
        text(x,t,label,35,MONO,LIGHT)
        text(u,t,value,39 if u-x<1780 else 42,MONO,GOLD if i==1 else INK,'rm')
    line(150,3302,4970,3302)
    text(150,3404,'BLENDER 4.5     /     CYCLES     /     ORTHOGRAPHIC',32,MONO,CYAN)
    text(4970,3404,'© OpenStreetMap contributors   ·   ODbL 1.0     /     Heights and unseen faces estimated',34,REG,LIGHT,'rm')
    dest=out/f"{index:02d}-{code}.webp"
    canvas.save(dest,quality=96,method=5)
    with Image.open(dest) as check:
        check.load()
        assert check.size==canvas.size
    print(dest.name, dest.stat().st_size,flush=True)
    return {'id':code,'views':report,'plate':dest.name,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument("root",type=Path)
    p.add_argument("out",type=Path)
    p.add_argument("--stage",default="study",choices=["study","detail"])
    p.add_argument("--only")
    args=p.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    result=[board(args.root,args.out,s,i,args.stage) for i,s in enumerate(plans(),1)
            if not args.only or s['id'] in args.only.split(',')]
    if not args.only:
        assert len(result)==10
        (args.out/'index.json').write_text(json.dumps(result,indent=2)+'\n')
