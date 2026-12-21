"""Offline campus rebuild and per-stage verification. Run with the project Python environment."""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
STAGE=ROOT/"artifacts/rebuild"
DATA=ROOT/"data/osm"
MODELS=ROOT/"models"
ASSETS=ROOT/"source-code/frontend-web-ux/public/assets"
ASTRA=ROOT/".agents/skills/city-sandbox-astra/scripts"
BLENDER=os.getenv("BLENDER",str(Path.home()/"Applications/Blender-4.5.18.app/Contents/MacOS/Blender"))
PYTHON=sys.executable
def run(*args):
    subprocess.run(args,cwd=ROOT,check=True)

def blender(script, *args, model=None):
    file=[MODELS/f"{model}.blend"] if model else []
    run(BLENDER,"--background","--factory-startup","--disable-autoexec","-t","5",*file,"--python-exit-code","1","-P",script,"--",*args)

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def read(path):
    return json.loads(path.read_bytes())

def white():
    run(PYTHON,"source-code/osm/siming.py")
    run("bun","source-code/blender/ground.mjs")
    run(PYTHON,"source-code/osm/astra.py")
    blender("source-code/blender/white.py")
    blender("source-code/blender/read_white.py",model="campus-white")
    run(PYTHON,"source-code/osm/verify_white.py")

def detail():
    run(PYTHON,"source-code/osm/verify_white.py","--check")
    run("node","source-code/blender/schedule.mjs",STAGE/"plan.json")
    blender("source-code/blender/model.py",STAGE/"plan.json")
    blender("source-code/blender/export.py",model="siming")
    run(PYTHON,"source-code/blender/projections.py")

def audit():
    run(PYTHON,"source-code/osm/siming.py","--check")
    run(PYTHON,"source-code/osm/verify_white.py","--check")
    layout=read(DATA/"white-layout.json")
    full=read(MODELS/"manifest.json")
    mass=read(MODELS/"white-manifest.json")
    if not (sha(DATA/"white-layout.json")==full["whiteLayoutSHA256"]==mass["layout"] and
        sha(DATA/"siming.json")==full["sourceSHA256"]==mass["source"] and
        sha(MODELS/"campus-white.blend")==mass["blend"] and
        sha(MODELS/"siming.blend")==full["blendSHA256"] and
        sha(ASSETS/"campus-white.glb")==mass["glb"] and
        sha(ASSETS/"siming.glb")==full["glbSHA256"]):
        raise ValueError("Mixed map, Blender or GLB versions")
    source={str(row[0]) for row in read(DATA/"siming.json")["buildings"]}
    active={str(row[0]) for row in layout["buildings"]}
    passages=layout["passages"]
    if (active & passages.keys() or source != active|passages.keys() or
        set(full["mapping"])!=source or len(set(full["mapping"].values()))!=len(source)):
        raise ValueError("Invalid map or duplicate access envelope")
    for key,lot in full["mapping"].items():
        info=full["entries"][lot]
        if info["source_id"]!=key or info["parts"]<=0 or key in passages and (lot!=passages[key] or info["shell"]):
            raise ValueError("Incomplete lot or blocked passage "+key)
    pics = read(ROOT/"data/survey/landmarks.json")
    index = read(ASSETS/"projections.json")
    if len({item["id"] for item in pics})!=15 or [p["id"] for p in pics]!=[i["id"] for i in index]:
        raise ValueError("Survey and plate index mismatch")
    plates={}
    for item in pics:
        file=ASSETS/("projection-"+item["id"]+".webp")
        with Image.open(file) as plate:
            plate.load()
            if plate.size!=(2400,800) or plate.format!="WEBP":raise ValueError("Invalid projection")
        plates[item["id"]]=sha(file)
    with tempfile.TemporaryDirectory(dir=STAGE) as folder:
        for name in ["campus-white","siming","hero","chen-jiageng","luxun"]:
            dst=Path(folder)/(name+"-scene.json")
            blender(ASTRA/"scene_audit.py","--out",dst,model=name)
            report=read(dst)
            if report["missing"] or not report["scenes"] or any(s["sequencer_enabled"] or not s["mesh_objects"] for s in report["scenes"]):
                raise ValueError(name+" missing references or empty scene")
            if name=="siming" and (len(report["images"])!=full["referenceCameras"] or full["referenceCameras"]!=sum(len(p["photos"]) for p in pics)):
                raise ValueError("Missing photograph guides")
            if name=="campus-white" and report["scenes"][0]["whitebox_source_ids"]!=len(source):
                raise ValueError("Missing source IDs in white master")
            dst.replace(STAGE/"astra"/dst.name)
    blender("source-code/blender/audit_cameras.py",model="hero")
    result=dict(osmWays=len(source),passages=passages,instances=full["instances"],photoCameras=full["referenceCameras"],
          master=full["blendSHA256"],layout=mass["layout"],white=mass["blend"],plates=plates,
          scope="Model transfer, source IDs, photo guides, and decoded Blender plates only. No realism verdict.")
    (STAGE/"verified.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    print("Model transfer verified",len(source),len(plates))
if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("stage",choices=["white","detail","audit","all"],default="audit",nargs="?")
    args=cli.parse_args()
    (STAGE/"astra").mkdir(parents=True,exist_ok=True)
    for fn in [white,detail,audit]:
        if args.stage in [fn.__name__,"all"]:fn()
