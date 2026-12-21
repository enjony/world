"""Read the saved Blender mesh back into the metres used by the game and the detailed master."""
import bpy, hashlib, json
from pathlib import Path

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
blend = Path(bpy.data.filepath)
assert blend == root / "models/campus-white.blend"
source = (root / "data/osm/siming.json").read_bytes()
assert scene["osm_sha256"] == hashlib.sha256(source).hexdigest()
survey = json.loads(source)
blocks = {}
for obj in bpy.data.collections["建筑 · OSM"].objects:
    way = int(obj["osm_id"])
    order = obj.data.attributes["way_vertex"].data
    points = [(order[v.index].value, obj.matrix_world @ v.co) for v in obj.data.vertices]
    shape = [[round(v.x,1),round(-v.y,1)] for i,v in sorted(points,key=lambda t:t[0]) if i>=0]
    levels = [v.z for i,v in points]
    height=round(max(levels)-min(levels),3)
    assert len(shape)>=3 and way not in blocks and height>0
    blocks[way]=[way,height,shape]
for way, h, points in survey['buildings']:
    if blocks[way]!=[way,h,points]:
        raise ValueError(f"OSM {way} differs after Blender conversion, check projection and scale")
assert len(blocks)==len(survey['buildings'])
# Preserve the two walk-through structures as dedicated named models (not solid prisms).
links = {1362798450:"群贤校门",560033609:"芙蓉隧道西口上盖 · 560033609"}
outlines = []
for way, h, points in sorted(blocks.values()):
    if way in links:
        continue
    if way==560033608: # Preserve the calibrated tunnel headroom at the west mouth.
        points=[[x,round(z+3.5,1)] for x,z in points]
    outlines.append([way,h,points])
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
out = root / "data/osm/white-layout.json"
out.write_text(json.dumps(dict(license=survey["license"],origin=survey["origin"],scale=survey["scale"],
                             buildings=outlines,passages=links,buildingUses={n:survey["tags"][str(n)]["building"] for n in blocks},waterHoles={177695044:[ring for n,ring in survey["multipolygons"]["2372185"]["inner"]]}),ensure_ascii=False,separators=(',',':'))+'\n')
record=dict(blender=bpy.app.version_string,source=scene["osm_sha256"],blend=sha(blend),
            glb=sha(root/"source-code/frontend-web-ux/public/assets/campus-white.glb"),
            layout=sha(out),ways=len(blocks),collisionOutlines=len(outlines),passages=links,
            adjustments={"560033608":{"south_m":3.5,"reason":"tunnel clearance"}})
(root/"models/white-manifest.json").write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
print(record)
