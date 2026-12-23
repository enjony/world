"""Join a small directory to footprint-relative model bays.

Retain the input node position separately from the chosen sign, visitor view
and navigation destination. Public names are labels, no opening hours inferred.
"""
import json
from pathlib import Path
import sys
from layout import DATA, metric, plans, rotate

# site, OSM node, display code, Chinese label, category, sign copy, palette
rows = [
    ("avenue",14508175018,"speedmart","99 便利超市","采购","99 SPEEDMART","orange"),
    ("avenue",10931025296,"shudu","蜀都火锅","餐饮","SHUDU","crimson"),
    ("avenue",11815841416,"stationery","Hey 文具店","文印","HEY STATIONERY","blue"),
    ("avenue",9516636788,"seven","7-Eleven 便利店","采购","7-ELEVEN","jade"),
    ("avenue",10931025294,"coffee","星巴克","咖啡","STARBUCKS","pine"),
    ("avenue",11815841414,"mixue","蜜雪冰城","茶饮","MIXUE","red"),
    ("avenue",10931025295,"kk","KK 便利超市","采购","KK SUPER MART","orange"),
    ("avenue",12389837095,"cosmo","Cosmo 诊所","医疗","KLINIK COSMO","teal"),
    ("avenue",11078034961,"parcel","369 快递","寄件","369 EXPRESS","orange"),
    ("avenue",12389837097,"shaxian","沙县小吃","餐饮","SHAXIAN","red"),
    ("avenue",10931111277,"recipe","Secret Recipe 蛋糕店","餐饮","SECRET RECIPE","crimson"),
    ("avenue",14508175014,"yihe","益禾堂","茶饮","YIHETANG","olive"),
    ("avenue",11211369170,"hajeera","Al-Hajeera 咖喱饭","餐饮","AL-HAJEERA","pine"),
    ("avenue",13068221556,"panda","茶百道","茶饮","CHAPANDA","blue"),
    ("avenue",11078034959,"dobi","Dobi 自助洗衣","洗衣","DOBI SANTAI","azure"),
    ("avenue",13086972043,"mitarik","新疆拉面","餐饮","MI TARIK XIN JIANG","teal"),
    ("avenue",13912357460,"sushi","Sushi Plus 寿司","餐饮","SUSHI PLUS","orange"),
    ("bell",12000494877,"medical","征阳医疗诊所","医疗","SUNSURIA MEDICAL","teal"),
    ("bell",10931111278,"soi","Soi 55 泰餐","餐饮","SOI 55","sienna"),
    ("jasper",11005313900,"sprint","Sprint 洗衣店","洗衣","SPRINT LAUNDRY","azure"),
    ("jasper",11005349805,"busybee","Busy Bee","生活","BUSY BEE","orange"),
    ("mall",8881606248,"econsave","Econsave 超市","采购","ECONSAVE","red"),
    ("mall",8242418456,"diy","MR.DIY 家居用品","采购","MR.DIY","orange"),
    ("mall",8881606243,"tealive","Tealive 茶饮","茶饮","TEALIVE","violet"),
    ("core",10938670484,"jandt","J&T 快递","寄件","J&T EXPRESS","red"),
    ("arena",11951322420,"utama","Utama 诊所","医疗","KLINIK UTAMA","teal"),
    ("arena",12384110138,"ahmad","Ahmad 超市","采购","PASAR RAYA AHMAD","crimson"),
    ("arena",12185334325,"ayam","Ayam Gepuk 炸鸡","餐饮","AYAM GEPUK","orange"),
    ("erl",12311418394,"minit","站前便利店","采购","MINITMART","jade"),
    ("erl",1769238060,"bus","车站巴士站","交通","BAS","marine"),
    ("warisan",10931156059,"mumtaz","Mumtaz 诊所","医疗","KLINIK MUMTAZ","teal"),
    ("warisan",10931156053,"warisanwash","Warisan 洗衣店","洗衣","WARISAN LAUNDRY","blue"),
    ("sentral",6200097723,"anda","Anda 诊所","医疗","KLINIK ANDA","teal"),
    ("horizon",11898786137,"mmwash","MM 洗衣店","洗衣","MM LAUNDRY","azure")
]

# Positive x increases toward the west on Bell Avenue. Both the front row
# and its south-facing service frontage use this same site coordinate.
def row_centres(code, w):
    if code == 'avenue':
        step = (w/2 - 8.9)/19
        return [sign*(8.9+step*(j+.5)) for sign in (-1,1) for j in range(19)]
    if code=='arena':
        return [-43.4+(j+.5)*(86.8/13) for j in range(13)]
    count={'jasper':10,'giverny':18,'core':15}[code]
    return [(j+.5-count/2)*w/count for j in range(count)]


def generate(raw):
    sites={s['id']:s for s in plans()}
    nodes={e['id']:e for e in json.loads(raw.read_text())['elements'] if e['type']=='node'}
    result=[]
    seen=set()
    for site,id,code,title,kind,sign,key in rows:
        node=nodes[id]
        loc=[node['lon'],node['lat']]
        e,n=metric(loc)
        x,y=e,n
        side=1
        if site in sites:
            s=sites[site]
            x,y=rotate(e-s['center'][0],n-s['center'][1],-s['angle'])
            if site in ('avenue','core','jasper','arena'):
                centers=row_centres(site,s['width'])
                x=min(centers,key=lambda i:abs(x-i))
                if site=='avenue' and y>0:side=-1
                y=-side*s['depth']/2
            else:
                x,y={'medical':(-20.66,-7.82),'soi':(-32.7,-7.82),
                     'minit':(-3.15,-6.9),'bus':(-11,-15.57),
                     'diy':(-9.2,-85.3),'tealive':(16,-105.4),
                     'econsave':(2.30,-103.83)}[code]
        assert (round(x,1),round(y,1),site) not in seen, (code,x,y)
        seen.add((round(x,1),round(y,1),site))
        result.append(dict(site=site,node=id,code=code,name=title,en=node['tags']['name'],
                           kind=kind,sign=sign,finish=key,lonlat=loc,side=side,
                           xy=[round(x,3),round(y,3)],
                           handbook=72 if code in ('medical','utama','anda','mumtaz') else None))
    (DATA/'venues.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')


def shops(key):
    return [item for item in json.loads((DATA/'venues.json').read_text()) if item['site']==key]


if __name__=='__main__':
    generate(Path(sys.argv[1]))
