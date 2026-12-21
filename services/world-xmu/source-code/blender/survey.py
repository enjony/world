"""Register photograph guides on Blender cameras, never in the exported GLB."""
from pathlib import Path
import hashlib
import json
import math
import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]

def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def attach(scene,master,plan):
    from projections import FRONTS,ITEMS
    white = json.loads((ROOT/"models/white-manifest.json").read_bytes())
    layout=ROOT/"data/osm/white-layout.json"
    if sha(layout)!=white["layout"] or sha(ROOT/"models/campus-white.blend")!=white["blend"]:
        raise ValueError("White master or extracted layout has changed, recheck the OSM transfer")
    if json.loads(layout.read_bytes())["passages"]!=plan["passages"]:
        raise ValueError("Access routes and the schedule do not match")
    scene["white_layout"]=white["layout"]
    scene["passages"]=json.dumps(plan["passages"],ensure_ascii=False)
    scene["raw_survey"]=white["source"]
    anchors={o["lot"]:o for col in master.children for o in col.objects if "lot" in o}
    records=json.loads((ROOT/"artifacts/rebuild/astra/blocks.json").read_bytes())["buildings"]
    links={**plan["passages"],"451482426":"海韵教学实验楼 · 1"}
    for rec in records:
        key=rec["id"]
        name=links.get(key) or next(k for k in anchors if k.endswith(key))
        anchor=anchors[name]
        anchor["source_id"]=key
        anchor["footprint_source"]="OSM way/"+key
        anchor["use"]=rec["type"]
        anchor["white_height_m"]=rec["h"]
        anchor["height_source"]=rec["height_source"]
        anchor["ground_source"]=rec["ground_source"]
        anchor["ground_m"]=rec["ground_m"]
        anchor["artistic_changes"]="tunnel clearance +3.5 m south" if key=="560033608" else ""
    assert {row["id"] for row in records}==set(map(str,plan["buildings"]))|set(plan["passages"])
    for anchor in anchors.values():
        if not anchor.get("source_id"):
            anchor["footprint_source"]="Local site plan / image interpretation"
        anchor["facade_source"]="Inferred detail"
    refs=bpy.data.collections.new("实景相机 · 仅供校核")
    refs.hide_render=True
    scene.collection.children.link(refs)
    sources={r["file"]:r for r in json.loads((ROOT/"real-world/sources.json").read_bytes())}
    for item in ITEMS:
        key=item["id"]
        x,z,yaw,*_=FRONTS[key]
        group=bpy.data.collections.new("校核 · "+item["name"])
        refs.children.link(group)
        group.hide_viewport=True
        for lot in item["lots"]:
            obj=anchors[lot]
            obj["landmark"]=key
            obj["front_xz_yaw"]=[float(n) for n in (x,z,yaw)]
            obj["facade_source"]="Photo interpretation / data/survey/landmarks.json#"+key
            obj["notes"]=item["notes"]
        for index,ref in enumerate(item["photos"]):
            row=sources[ref]
            f=ROOT/"real-world"/ref
            assert sha(f)==row["sha256"]
            x,y,z,tx,ty,tz,fov,light=row["camera"]
            label=item["name"]+" · "+row["key"]
            lens=bpy.data.cameras.new(label)
            lens.type="PERSP"
            lens.sensor_fit="VERTICAL"
            lens.lens=lens.sensor_height/(2*math.tan(math.radians(fov)/2))
            lens.clip_end=6500
            lens.display_size=.65
            ob=bpy.data.objects.new(label,lens)
            ob.location=(x,-z,y)
            ob.rotation_euler=(Vector((tx,-tz,ty))-ob.location).to_track_quat("-Z","Y").to_euler()
            ob["reference"]="../real-world/"+ref
            ob["camera_kind"]="Estimated pose, vertical FOV"
            ob["source_sha256"]=row["sha256"]
            ob["photo_dimensions"]=[row["width"],row["height"]]
            ob["light_mode"]=light
            ob["date"]=row["date"]
            image=bpy.data.images.load(str(f),check_existing=True)
            image.filepath="//../real-world/"+ref
            bg=lens.background_images.new()
            bg.image=image
            bg.display_depth="FRONT"
            bg.alpha=.4
            bg.frame_method="FIT"
            lens.show_background_images=False
            group.objects.link(ob)
    scene["reference_cameras"]=len(refs.all_objects)
    print("Reference cameras",len(refs.all_objects),len(refs.children),"landmarks")
