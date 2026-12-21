"""Astra 1.3 geometry preflight. Coordinates are local ENU metres, not lon/lat GeoJSON."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess
import sys
import xml.etree.ElementTree as ET
import math
from shapely.geometry import Polygon
import shapely

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / ".agents/skills/city-sandbox-astra/scripts"
OUT = ROOT / "artifacts/rebuild/astra"
SOURCE = ROOT / "data/osm"
sys.path.insert(0,str(SCRIPTS))
from prepare_blocks import transform
OUT.mkdir(parents=True,exist_ok=True)
data = json.loads((SOURCE/"siming.json").read_bytes())
ground = json.loads((OUT.parent/"ground.json").read_bytes())["datum"]
def save(file,doc):
    file.write_text(json.dumps(doc,ensure_ascii=False,allow_nan=False,indent=2)+"\n")
def features(path,rows):
    items=[]
    for n,poly,props in rows:
        ring=[[x,-z] for x,z in poly]
        items.append(dict(id=str(n),type="Feature",properties=props,geometry={"type":"Polygon","coordinates":[ring+[ring[0]]]}))
    save(path,dict(type="FeatureCollection",features=items))
def properties(n,h):
    key=str(n)
    tags=data['tags'][key]
    return {**{k:tags[k] for k in ('name','building','height','building:levels','building:min_level','min_height','historic','heritage','layer','amenity','leisure') if k in tags},
        "height":h,"height_source":data["heightSources"][key],"ground_m":ground[key],
        "ground_source":"Siming game grade / 50 m grid, local campus datum",
        "footprint_source":"OSM way/"+key}
with TemporaryDirectory() as folder:
    tmp=Path(folder)
    coords=tmp/"enu.geojson"
    features(coords,[(n,p,properties(n,h)) for n,h,p in data['buildings']])
    def run(name,*args):
        subprocess.run([sys.executable,"-B",str(SCRIPTS/name),*args],check=True)
    run("context_audit.py",coords,tmp/"review.json","--special","校门|塔|寺|体育|餐厅|博物|艺术|图书馆|教学|礼堂|群贤|嘉庚|station|gatehouse")
    run("prepare_blocks.py",coords,tmp/"blocks.json","--local-m")
    for file in ["review.json","blocks.json","enu.geojson"]:
        (tmp/file).replace(OUT/file)
# Triangulate the *visible* surface with the corresponding inner rings. The game
# and the editable site share the same vertices. Area must exclude each island.
holes={}
for rel in data["multipolygons"].values():
    if rel["inner"]:
        assert len(rel["outer"])==1
        holes[rel["outer"][0]]=[ring for key,ring in rel["inner"]]
triangles={}
for n,p in data["water"]+data["fields"]:
    if n not in holes: continue
    polygon=Polygon(p,holes[n])
    assert polygon.is_valid
    tris=shapely.constrained_delaunay_triangles(polygon).geoms
    assert math.isclose(sum(t.area for t in tris),polygon.area,abs_tol=.001)
    assert all(polygon.covers(t) for t in tris)
    triangles[n]=dict(net_m2=round(polygon.area,3),holes=holes[n],triangles=[list(t.exterior.coords)[:3] for t in tris])
save(OUT/"insets.json",triangles)
# Compare to the independent WGS84 curvature formula in Astra. This tests scale
# and axes, not alignment to an external land survey.
osm=ET.parse(SOURCE/"raw/siming.osm")
way=osm.find("./way[@id='151338217']")
ends=way.findall("nd")
portal=[]
project=transform(data["origin"])
game=next(row[-1] for row in data["roads"] if row[0]==151338217)
for i in [0,-1]:
    node=ends[i].get('ref')
    ref=osm.find(f"./node[@id='{node}']")
    xy=project(float(ref.get("lon")),float(ref.get("lat")))
    pt=(game[i][0],-game[i][1])
    portal.append(dict(osm_node=node,game_EN=pt,wgs84_EN=xy,residual_m=math.dist(xy,pt)))
def span(k):
    return math.dist(*(r[k] for r in portal))
save(OUT/"controls.json",dict(portals=portal,game_chord_m=span("game_EN"),wgs84_chord_m=span("wgs84_EN"),
    difference_m=abs(span("game_EN")-span("wgs84_EN")),scope="Two projections of the same OSM endpoints. No survey control or vertical accuracy claim."))
print("Water/pitch areas",[(k,v["net_m2"]) for k,v in triangles.items()])
