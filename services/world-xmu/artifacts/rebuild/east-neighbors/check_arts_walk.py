"""Check evaluated College of Arts triangles without altering either Blender file.

Run with blender -b --factory-startup --disable-autoexec -t 3 models/xmu-sandbox.blend
  --python-exit-code 1 -P artifacts/rebuild/east-neighbors/check_arts_walk.py
"""
from collections import Counter, defaultdict
from pathlib import Path
import hashlib
import json
import math

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
BLEND = Path(bpy.data.filepath).resolve()
assert bpy.app.background and BLEND.parent == ROOT / 'models'
digest = hashlib.sha256(BLEND.read_bytes()).hexdigest()
LOT = "艺术学院 · 1486350758"
cache = {}
def mesh_data(me):
    key = me.as_pointer()
    if key not in cache:
        pts = np.empty(len(me.vertices) * 3, dtype=np.float32)
        me.vertices.foreach_get("co", pts)
        me.calc_loop_triangles()
        tri = np.empty(len(me.loop_triangles) * 3, dtype=np.int32)
        me.loop_triangles.foreach_get("vertices", tri)
        cache[key] = pts.reshape(-1, 3), tri.reshape(-1, 3)
    return cache[key]


def world(points, matrix):
    m = np.asarray(matrix)
    transformed = np.einsum("ij,nj->ni", m[:3, :3], points) + m[:3, 3]
    assert np.isfinite(transformed).all()
    return transformed


def bvh(points, faces):
    return BVHTree.FromPolygons(points.tolist(), faces.tolist(), all_triangles=True)



def capture():
    items = []
    triangles = []
    offset = 0
    graph = bpy.context.evaluated_depsgraph_get()
    for ins in graph.object_instances:
        if not ins.is_instance or not ins.parent or not ins.parent.parent:
            continue
        if ins.parent.parent.get("lot") != LOT:
            continue
        p, f = mesh_data(ins.object.data)
        items.append(world(p, ins.matrix_world))
        triangles.append(f + offset)
        offset += len(p)
    assert items
    return bvh(np.concatenate(items), np.concatenate(triangles)), len(items), sum(len(f) for f in triangles)


YAW = -math.pi/2 - 0.052
C, S = math.cos(YAW), math.sin(YAW)
def xyz(u, v, h):
    return (475.8 + C*u + S*v, -(412.6 - S*u + C*v), h)


def test(mesh, u, start, end, stairs):
    def base(v):
        if stairs:
            return min(32,max(0, math.ceil((21.516-v)/0.312-1e-9)))*0.165
        return 0
    errors, headroom, true_clearance, sideways, blocked = [], [], [], [], []
    span = np.linspace(start, end, math.ceil((start-end)/0.04)+1)
    for v in span:
        h = base(v)
        for du in (-0.4, 0, 0.4):
            pt = xyz(u+du, v, h+0.26)
            below = mesh.ray_cast(pt, (0,0,-1), 0.41)[0]
            if below:
                errors.append(below.z-h)
            above = mesh.ray_cast(pt, (0,0,1), 25)[0]
            if above:
                headroom.append(above.z-h)
                if below:
                    true_clearance.append(above.z-below.z)
                if above.z-h < 1.91:
                    blocked.append([round(float(t),3) for t in (v, du, h, above.z)])
        for sign in [-1,1]:
            for dy in [0.38, 1.12, 1.88]:
                pt = xyz(u, v, h+dy)
                distance = mesh.ray_cast(pt,(sign*C,sign*S,0),8)[3]
                if distance is not None:
                    sideways.append((distance,v,dy))
                    if distance < .4:
                        blocked.append([round(float(t),3) for t in (v, distance, h, h+dy)])
    return dict(u=u, v=[start,end], samples=len(span),
                blockedSamples=len(blocked), firstBlocked=blocked[:6],
                headroomM=round(float(min(headroom)),4) if headroom else None,
                sampledFloorToCeilingM=round(float(min(true_clearance)),4) if true_clearance else None,
                shortestSideDistanceM=round(min(sideways)[0],4),
                limitingV=round(float(min(sideways)[1]),4),
                checkFootSamples=len(errors),
                floorAtOrAboveBaseM=[round(float(min(errors)),4),round(float(max(errors)),4)] if errors else None)


def main():
    mesh, modules, triangles = capture()
    result = dict(blend=str(BLEND.relative_to(ROOT)), sha256=digest, lot=LOT,
                  blender=bpy.app.version_string, instances=modules, triangles=triangles,
                  method="Evaluated lot triangles, local coordinates of artsCourt. Vertical rays sampled every 4 cm at centre and ±40 cm from a height of 0.26 m, to test overhead clearance for 1.91 m. Side rays at 0.38, 1.12 and 1.88 m. Independent of collision proxies. Does not cover exterior roads, vegetation or other lots.",
                  steps=test(mesh, -26.08,23,-11.4,True),
                  underSign=test(mesh,-26.08,5.98,5.51,True),
                  coveredPassage=test(mesh,11.76,15,-46,False))
    result["treadsM"]=[]
    for i in range(32):
        v = 21.36-i*0.312
        foot = mesh.ray_cast(xyz(-26.08,v,(i+1)*0.165+0.2),(0,0,-1),0.4)[0]
        result["treadsM"].append(round(foot.z,4) if foot else None)
    assert hashlib.sha256(BLEND.read_bytes()).hexdigest()==digest
    print(json.dumps(result,ensure_ascii=False))
    if BLEND.name in ("xmu-sandbox.blend", "siming.blend"):
        out = OUT / ("art-walk-" + digest[:12] + ".json")
        out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")


if __name__=="__main__":
    main()

