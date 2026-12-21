"""Build the metric campus block model from a pinned OSM extract in a dedicated Blender session."""
import bpy
import hashlib
import json
import sys
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))
from site_context import build as make_site
sys.path.insert(0, str(ROOT / ".agents/skills/city-sandbox-astra/scripts"))
from build_blocks import build as build_block
astra = ROOT / "artifacts/rebuild/astra"
records = json.loads((astra/"blocks.json").read_bytes())
assert records["meta"]["source_sha256"] == hashlib.sha256((astra/"enu.geojson").read_bytes()).hexdigest()


survey_file = ROOT / "data/osm/siming.json"
survey = json.loads(survey_file.read_bytes())
ground = json.loads((ROOT / "artifacts/rebuild/ground.json").read_bytes())
master = ROOT / "models/campus-white.blend"
output = ROOT / "source-code/frontend-web-ux/public/assets/campus-white.glb"
scene = bpy.context.scene
# Never reset or replace the user's working scene via MCP.
if bpy.data.filepath or set(bpy.data.objects.keys()) != {"Cube","Light","Camera"} or (not bpy.app.background and bpy.data.is_dirty):
    raise RuntimeError("Use a new dedicated factory-startup instance")
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
scene.name = "思明校区 · OSM"
scene.unit_settings.system = "METRIC"
scene["source"] = survey["license"]
scene["osm_sha256"] = hashlib.sha256(survey_file.read_bytes()).hexdigest()
scene["projection"] = "118.100 E, 24.437 N · X east, Y north, Z up (m)"
scene["origin"] = survey["origin"]
scene["scale"] = survey["scale"]
sheet = bpy.data.collections.new("建筑 · OSM")
scene.collection.children.link(sheet)
clay = bpy.data.materials.new("白模")
clay.diffuse_color = (0.94,0.92,0.88,1)
outlines = {str(n):(h,p) for n,h,p in survey["buildings"]}
assert len(outlines)==len(records["buildings"])
scene["source_meta"]=json.dumps(records["meta"],ensure_ascii=False)
for seq, rec in enumerate(records["buildings"]):
    key=rec["id"]
    height,outline=outlines[key]
    assert rec["h"]==height and rec["ground_m"]==ground["datum"][key]
    obj=build_block(rec,seq,sheet)
    obj.name="osm-"+key
    mesh=obj.data
    mesh.name="轮廓 · "+key
    mesh.materials.append(clay)
    # Astra orients rings for outward normals. Retain the map's original order
    # for the return trip from Blender into the navigation and facade layers.
    lut={(x,-z):i for i,(x,z) in enumerate(outline)}
    order=[lut[tuple(v)] for v in rec["p"]]
    mesh.attributes.new("way_vertex","INT","POINT").data.foreach_set("value",order+[-1]*len(order))
    tags=survey["tags"][key]
    obj["name_zh"]=tags.get("name:zh",tags.get("name",""))
    obj["osm_id"]=key
    obj["height_m"]=float(height)
    obj["source"]="OpenStreetMap"
    obj["feature"]=tags.get("building","yes")
    obj["levels"]=tags.get("building:levels","")
    obj["footprint_source"]="https://www.openstreetmap.org/way/"+key
    obj["ground_m"]=rec["ground_m"]
    obj["representation"]="map envelope"
# OSM returns whole ways crossing the bbox. Continue only the display
# backdrop at each coastline endpoint, without modifying the survey layer.
coast = survey["land"][:-2]
land = coast + [[5600,2400],[5600,-4500],[-5600,-4500],[-5600,-2400]]
make_site(scene,{**survey,**ground,"land":land,"extent":6200})
colors={
    "厦门湾":(0.22,0.46,0.56),"思明校区 · 陆地":(0.48,0.59,0.46),
    "湖泊与水库":(0.11,0.42,0.48),"运动场":(0.25,0.48,0.27),
    "沙滩":(0.81,0.71,0.49),"山体":(0.48,0.59,0.46),"路网":(0.71,0.69,0.59)
}
for name,color in colors.items():
    obj=bpy.data.objects[name]
    obj.color=(*color,1)
    obj.data.materials[0].diffuse_color=obj.color
    obj.data.materials[0].use_backface_culling=False
    if name=="山体":
        for face in obj.data.polygons:
            face.use_smooth=True
camera=bpy.data.objects.new("全景",bpy.data.cameras.new("全景"))
camera.data.type="ORTHO"
camera.data.ortho_scale=3200
camera.data.clip_end=12000
camera.location=(-780,-3400,3400)
target=Vector((-260,140,0))
camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
scene.collection.objects.link(camera)
scene.camera=camera
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=="VIEW_3D":
            view=area.spaces.active
            view.region_3d.view_location=target
            view.region_3d.view_distance=1800
            view.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
            view.region_3d.view_perspective="ORTHO"
            view.clip_end=12000
            view.overlay.show_overlays=False
            view.shading.show_cavity=True
            view.shading.show_shadows=True
            view.shading.color_type="MATERIAL"
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(master),compress=True)
result=bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_yup=True,
    export_extras=True,export_cameras=False,export_animations=False,export_attributes=False,
    export_copyright=survey["license"],use_active_scene=True)
assert "FINISHED" in result
print("OSM WHITE",len(sheet.objects),output.stat().st_size,scene["osm_sha256"])
