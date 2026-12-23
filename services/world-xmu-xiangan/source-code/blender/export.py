import bpy
from pathlib import Path
assert all(any(obj.name.startswith(key) for obj in bpy.data.objects) for key in ("XA01","XA02","XA03","XA04"))
bpy.ops.export_scene.gltf(filepath=str(Path(bpy.data.filepath).with_suffix(".glb")), export_format="GLB", export_yup=True)
