"""Compose Blender views with Pillow and a local CJK font."""
from pathlib import Path
import sys
from PIL import Image, ImageFont, ImageDraw

root = Path(__file__).resolve().parents[2]
views = root/'models/views'
font = sys.argv[1] if len(sys.argv)>1 else 'C:/Windows/Fonts/msyh.ttc'
names = ['学武楼','坤銮楼','文宣楼','主楼群5号楼 · 公共实验楼','主校门 · 南广场',
         '黄朝阳楼','周隆泉楼','新工科大楼']
pages = []
for i,name in enumerate(names,1):
    sheet = Image.new('RGB',(2880,1320),'#f5f2eb')
    draw = ImageDraw.Draw(sheet)
    def label(x,y,t,size=35,color='#24434a'):
        draw.text((x,y),t,font=ImageFont.truetype(font,size),fill=color)
    label(58,44,f'0{i}   /   {name}',58)
    label(2230,64,'厦门大学  ·  翔安校区     2026.12',34)
    draw.line((60,160,2820,160),'#b55a39',5)
    for j,(key,title) in enumerate([('front','正立面'),('right','右立面'),('top','屋顶平面')]):
        x=50+940*j
        im=Image.open(views/f'{i}-{key}.png').convert('RGBA')
        l,t,r,b=im.getbbox()
        assert min(l,t,im.width-r,im.height-b)>1, (name,key,im.getbbox())
        sheet.paste(im,(x,190),im)
        label(x+380,1096,title,37)
    label(56,1220,'BLENDER    /    正交投影     ·     规划图推定模型，非测绘图     ·     同页等比例',32)
    if i==5:
        label(2190,1220,'铜像借用思明校区模型',32)
    pages.append(sheet)
pages[0].save(root/'not-code/翔安八景-正交三视图.pdf',save_all=True,append_images=pages[1:],resolution=180,quality=95)
