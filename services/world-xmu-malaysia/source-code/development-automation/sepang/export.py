"""Read the saved Blender meshes and write one independent stream per building.

No GLTF dependency for the irregular cuts, raised lettering or platform roof.
Integer deltas are transposed into runs of like bytes, then compressed once.
The game rebuilds the flat normals at load time. Local units are 0.1 mm so
even the extruded letter faces survive the conversion.
"""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from layout import MODELS, SERVICE, DATA, plans
from solids import PALETTE
from studio import audit

ASSETS=SERVICE/'source-code/frontend-web-ux/src/assets'
FINISH={
    "concrete":1,"stone":1,"slate":11,"metal":5,"silver":5,"trim":5,"frame":5,
    "steel":5,"glass":2,"high":2,"reflection":2,"shade":2,"store":2,"frost":2,
    "oak":4,"wood":4,"clay":7,"brick":7,"light":6,"warm":6,"roof":11,"deck":1
}


def deltas(values):
    v=values.flatten().astype('<i4')
    v[1:]=v[1:]-v[:-1]
    return v.view(np.uint8).reshape(-1,4).T.tobytes()


def convert(s,study=False):
    points, faces, colors=[],[],[]
    parent=bpy.data.objects[s["name"]]
    if study:
        assert parent["phase"]=="study"
    else:
        assert parent["phase"]=="detail" and parent["reference"].endswith(s['id']+'.webp')
    n=0
    for child in sorted(parent.children,key=lambda ob:ob.name):
        mesh=child.data
        verts=np.empty((len(mesh.vertices),3),np.float32)
        mesh.vertices.foreach_get('co',verts.ravel())
        mesh.calc_loop_triangles()
        tri=np.empty((len(mesh.loop_triangles),3),np.int32)
        mesh.loop_triangles.foreach_get('vertices',tri.ravel())
        indices=np.empty(len(tri),np.int32)
        mesh.loop_triangles.foreach_get("material_index",indices)
        slots=np.array([list(PALETTE).index(slot.name.removeprefix('Sepang.'))
                        for slot in mesh.materials],np.uint8)
        if study:
            # A distant coloured edition of the survey mesh. Low towers
            # keep a continuous ribbon of shaded glazing under the slabs.
            number=child['layer'][:2]
            shade="concrete" if number=="00" else "plaster"
            if number=="01" or child["layer"]=="Shell":
                shade="glass" if s["id"] in ("olive","core","tangerine","bell") else "slate"
            if number=="04" and s["id"] in ("avenue","jasper"):
                shade="clay"
            if number=="02" and s["id"]=="avenue":shade="teal"
            if number=="02" and s["id"]=="erl":shade="steel"
            if number=="03" and s["id"]=="mall":shade="red"
            slots[:]=list(PALETTE).index(shade)
        colors.append(slots[indices])
        # Keep local Blender axes. A single affine transform per building
        # accounts for the rotation, uniform height scale and survey skew.
        points.append(verts)
        faces.append(n+tri)
        n+=len(verts)
    coords=np.concatenate(points)
    triangles=np.concatenate(faces)
    indices=np.concatenate(colors)
    quantized=np.rint(coords.astype(float)*10000).astype('<i4')
    result=quantized[triangles].astype(np.float64)
    nz=np.linalg.norm(np.cross(result[:,1]-result[:,0],result[:,2]-result[:,0]),axis=1)
    if np.any(nz==0):
        raise ValueError((s["id"],"collapsed face",int(np.sum(nz==0))))
    palette=b''.join(bytes.fromhex(rgb)+bytes([FINISH.get(k,0)]) for k,rgb in PALETTE.items())
    stream=struct.pack('<4sIII',b'XM01',n,len(triangles),len(PALETTE))+palette
    stream+=b''.join(deltas(axis) for axis in quantized.T)+deltas(triangles)+indices.tobytes()
    blob=gzip.compress(stream,compresslevel=9,mtime=0)
    assert gzip.decompress(blob)==stream
    if study:
        return blob
    path=ASSETS/('sepang-'+s['id']+'.bin')
    path.write_bytes(blob)
    print('EXPORT',s['id'],len(triangles),len(stream),len(blob),flush=True)
    return dict(file=path.name,vertices=n,triangles=len(triangles),plate=parent["reference"],
                sha256=hashlib.sha256(blob).hexdigest(),height=round(float(coords[:,2].max()),3))


if __name__=="__main__":
    bpy.ops.wm.open_mainfile(filepath=str(MODELS/'sunsuria-study.blend'),load_ui=False,use_scripts=False)
    audit()
    with (ASSETS/'sepang-silhouettes.bin').open("wb") as f:
        for s in plans():
            model=convert(s,True)
            f.write(struct.pack('<12sI',s['id'].encode(),len(model)))
            f.write(model)
    if '--study-only' in sys.argv: sys.exit(0)
    bpy.ops.wm.open_mainfile(filepath=str(MODELS/'sunsuria-detail.blend'),load_ui=False,use_scripts=False)
    audit()
    info={s['id']:convert(s) for s in plans()}
    (DATA/'library.json').write_text(json.dumps(info,indent=2)+'\n')
