"""Estimated context. All coordinates are local east/north metres.

CCIS drone views 015 + 019, IOI Arena progress frames 1–5, and the Sunsuria
township photo are visual constraints. Only the base parcels and street
junctions are mapped; keep these structures out of the surveyed inventory.
"""
from layout import DATA, rotate
import json
import math
from shapely.geometry import Polygon, LineString
from shapely import STRtree

streets=json.loads((DATA/'streets.json').read_text())
ms=json.loads((DATA/'footprints.json').read_text())
base=streets['buildings']+ms['buildings']
solid=[Polygon(g[0],g[1:]) for _,_,_,g in base]
roads=[(i,LineString(g)) for i,k,l,g in streets['lines'] if k not in ('trees','path','drain')]
tree=STRtree(solid)
extra=[]
areas=[]


def shape(x,y,w,d,angle):
    return [[round(x+dx,2),round(y+dy,2)] for dx,dy in
            [rotate(i*w/2,j*d/2,math.radians(angle)) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]]


def est(name,kind,x,y,w,d,angle,h):
    g=shape(x,y,w,d,angle)
    p=Polygon(g)
    for j in tree.query(p,predicate='intersects'):
        if p.intersection(solid[j]).area>.5:
            raise ValueError((name,base[j][0],"footprint"))
    for i,k in roads:
        if k.distance(p)<1.42:
            raise ValueError((name,i,"street"))
    assert all(not p.intersects(Polygon(row[3][0])) for row in extra),name
    extra.append([name,kind,h,[g]])


# The gate drive at -203,-411 separates two classroom blocks. The driveway
# turns behind the buildings and meets the dormitory in the eastern corner.
est("CC-East","flats",-85,-462,48,16,-8.8,31.7)
est("CC-Middle","school",-155,-452,52,20,-9,12.3)
est("CC-Portico","pavilion",-203,-446,31,15,-9,9.8)
est("CC-West","school",-245,-438,42,22,-8.8,16.5)
est("CC-Return","school",-211,-474,69,13,-.9,12.2)
est("CC-Gym","hall",-293,-431,32,50,-1.2,12.5)
est("CC-Courts","pavilion",-331,-408,29,10,-8.8,4.8)
est("CC-Pool","roof",-358,-450,14,42,-.9,6.2)
est("CC-Covered","roof",-303,-475,48,15,0,5.13)
areas.extend([
    ["CC-Track","trackfield",[shape(-406,-430,60,93,0)]],
    ["CC-Tennis","tennis",[shape(-330,-440,36,44,0)]],
    ["CC-Pool","water",[shape(-355,-448,5,25,0)]],
    ["CC-Parking","parking",[shape(-297,-399,67,9,-8.8)]],
])
# Two separate residential slabs and a parking podium are visible behind
# the shop row on the 2024 construction photos. This row faces the trunk.
est("Arena-N","flats",-1194,-620,41,15,-1,70.6)
est("Arena-S","flats",-1181,-703,47,17,-1,70.6)
est("Arena-Deck","parking",-1190,-662,43,64,0,18.4)
report={"status":"photo interpretation, not OSM",
        "photos":["https://www.concordcollege.edu.my/wp-content/uploads/2026/08/ccis-drone-015.webp",
                  "https://www.concordcollege.edu.my/wp-content/uploads/2026/07/ccis-drone-019.webp",
                  "https://www.ioiproperties.com.my/warisan-puteri-sepang/arena-residences"],
        "areas":areas,"buildings":extra}
(DATA/'interpretation.json').write_text(json.dumps(report,indent=2)+'\n')
