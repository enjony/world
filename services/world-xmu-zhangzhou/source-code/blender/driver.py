"""Parametric landmark models for Blender 4.5.
Local X = right, Y = inward from façade, Z = up. glTF export changes to Y-up.
"""

import bpy, os, sys, math, time, json, hashlib
from math import sin, cos, pi, tan, sqrt, atan2, radians, hypot, floor, ceil
from mathutils import Vector
from contextlib import contextmanager
from pathlib import Path
from collections import Counter

SRC = Path(__file__).resolve().parent
ROOT = SRC.parents[1]
WHITE = ROOT / "dist/landmarks/white"
OUT = ROOT / "dist/landmarks/fine"
OUT.mkdir(parents=True, exist_ok=True)


def script(name, scope):
    path = SRC / (name + ".py")
    exec(compile(path.read_text(encoding="utf8"), str(path), "exec"), scope)


inspect = os.environ.get("AUDIT") == "1"
if inspect:
    script("inspect_geometry", globals())
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
tau = 2 * pi


def seq(a, b, n):
    return [a + (b - a) * (i / n) for i in range(n + 1)]


def pairs(xs):
    return zip(xs, xs[1:])


def cyclepairs(xs):
    return zip(xs, xs[1:] + xs[:1])


def mix(a, b, t):
    return a + (b - a) * t


mats = {}


def mat(key, h, rough=0.65, metal=0):
    if key in mats:
        return key
    rgb = [int(h[i : i + 2], 16) / 255 for i in [0, 2, 4]]
    rgba = tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in rgb) + (1.0,)
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    m.diffuse_color = rgba
    mats[key] = m
    return key


# A local 2-D frame permits a single masonry panel to run around external corners.
frame = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0)


@contextmanager
def at(x=0.0, y=0.0, z=0.0, rot=0.0, mx=1.0, my=1.0):
    global frame
    prev = frame
    a, b, c, d, X, Y, Z = frame
    C, S = cos(rot), sin(rot)
    frame = (
        (a * C + b * S) * mx,
        (-a * S + b * C) * my,
        (c * C + d * S) * mx,
        (-c * S + d * C) * my,
        a * x + b * y + X,
        c * x + d * y + Y,
        Z + z,
    )
    try:
        yield
    finally:
        frame = prev


class Batch:
    def __init__(self, name):
        self.name = owner + " | " + name
        self.owner = owner
        self.v = []
        self.f = []
        self.m = []
        self.s = []
        self.slot = {}

    def add(self, key, verts, faces, smooth=None):
        # All parts author their outside winding before passing through frames.
        a, b, c, d, tx, ty, tz = frame
        reflected = a * d < b * c
        j = len(self.v)
        self.v.extend((a * x + b * y + tx, c * x + d * y + ty, z + tz) for x, y, z in verts)
        if inspect:
            diagnostics.add(key, self.v[j:], [f[::-1] for f in faces] if reflected else faces)
        k = self.slot.setdefault(key, len(self.slot))
        for i, face in enumerate(faces):
            if reflected:
                face = face[::-1]
            self.f.append(tuple(j + p for p in face))
            self.m.append(k)
            self.s.append(bool(smooth and i in smooth))

    def flush(self):
        if not self.v:
            return
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v, [], self.f)
        for key in self.slot:
            mesh.materials.append(mats[key])
        mesh.polygons.foreach_set("material_index", self.m)
        mesh.polygons.foreach_set("use_smooth", self.s)
        if mesh.validate(verbose=True):
            raise ValueError("invalid geometry " + self.name)
        mesh.update()
        mesh.set_sharp_from_angle(angle=radians(57))
        obj = bpy.data.objects.new(self.name, mesh)
        obj["wing"] = self.owner
        collection = bpy.data.collections.get(self.owner)
        if not collection:
            collection = bpy.data.collections.new(self.owner)
            bpy.context.scene.collection.children.link(collection)
        collection.objects.link(obj)
        print(self.name, len(self.v), "verts,", sum(len(f) - 2 for f in self.f), "tris", flush=True)


batch = None


def group(name):
    global batch
    if batch:
        batch.flush()
    batch = Batch(name) if name else None


def add_solid(*args):
    batch.add(*args)
    return batch


BOX_F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def box(m, x0, x1, y0, y1, z0, z1):
    assert min(x1 - x0, y1 - y0, z1 - z0) > 1e-6, (m, x0, x1, y0, y1, z0, z1)
    batch.add(
        m,
        [
            (x0, y0, z0),
            (x1, y0, z0),
            (x1, y1, z0),
            (x0, y1, z0),
            (x0, y0, z1),
            (x1, y0, z1),
            (x1, y1, z1),
            (x0, y1, z1),
        ],
        BOX_F,
    )


def block(m, x, y, z, w, d, h):
    box(m, x - w / 2, x + w / 2, y - d / 2, y + d / 2, z - h / 2, z + h / 2)


def loft(m, rings, closed=False, flip=False, smooth=False):
    # successive sections, anticlockwise when seen from end of path
    n = len(rings[0])
    L = len(rings)
    fs = []
    sm = set()
    for i in range(L if closed else L - 1):
        p = n * i
        q = n * ((i + 1) % L)
        for k in range(n):
            j = (k + 1) % n
            if smooth is True or (smooth and k in smooth):
                sm.add(len(fs))
            fs.append((p + k, p + j, q + j, q + k))
    if not closed:
        fs.extend([tuple(range(n))[::-1], tuple(range((L - 1) * n, L * n))])
    if flip:
        fs = [f[::-1] for f in fs]
    batch.add(m, [v for ring in rings for v in ring], fs, sm)


def area(path):
    return sum(a * d - b * c for ((a, b), (c, d)) in cyclepairs(path))


def prism(m, xy, z0, z1):
    if area(xy) < 0:
        xy = xy[::-1]
    loft(m, [[(x, y, z) for x, y in xy] for z in (z0, z1)])


def elev(m, xz, y0, y1):
    if area(xz) > 0:
        xz = xz[::-1]
    loft(m, [[(x, y, z) for x, z in xz] for y in (y0, y1)])


def profile(m, yz, x0, x1):
    if area(yz) < 0:
        yz = yz[::-1]
    loft(m, [[(x, y, z) for y, z in yz] for x in (x0, x1)])


def frustum(m, x, y, levels):
    loft(
        m,
        [
            [
                (x - w / 2, y - d / 2, z),
                (x + w / 2, y - d / 2, z),
                (x + w / 2, y + d / 2, z),
                (x - w / 2, y + d / 2, z),
            ]
            for z, w, d in levels
        ],
    )


def spindle(m, x, y, levels, n=16, phase=0, smooth=True):
    loft(
        m,
        [
            [(x + r * cos(t + phase), y + r * sin(t + phase), z) for t in seq(0, tau, n)[:-1]]
            for z, r in levels
        ],
        smooth=smooth,
    )


def col(m, x, y, z0, z1, r, n=12):
    spindle(m, x, y, [(z0, r), (z1, r)], n)


def section(m, path, shape, up=(0, 0, 1), closed=False, smooth=False):
    # rotation-minimizing cross section, projected onto normal planes
    path = [Vector(p) for p in path]
    up = Vector(up)
    rings = []
    for i, p in enumerate(path):
        t = (
            (path[(i + 1) % len(path)] - path[i - 1]).normalized()
            if closed or (i > 0 and i < len(path) - 1)
            else ((path[1] - p).normalized() if i == 0 else (p - path[i - 1]).normalized())
        )
        if abs(up.dot(t)) > 0.999:
            up = Vector((0, 1, 0)) if abs(t.y) < 0.95 else Vector((1, 0, 0))
        a = up.cross(t).normalized()
        up = t.cross(a).normalized()
        rings.append([tuple(p + a * w + up * h) for w, h in shape])
    loft(m, rings, closed=closed, smooth=smooth)


def bar(m, path, w, h=None, up=(0, 0, 1), closed=False):
    a = w / 2
    b = (h if h != None else w) / 2
    section(m, path, [(-a, -b), (a, -b), (a, b), (-a, b)], up, closed)


def beam(m, p, q, w, h=None, up=(0, 0, 1)):
    bar(m, [p, q], w, h, up)


def pipe(m, path, r, n=8, closed=False, up=(0, 0, 1)):
    section(m, path, [(r * cos(t), r * sin(t)) for t in seq(0, tau, n)[:-1]], up, closed, True)


def rod(m, p, q, r, n=8):
    pipe(m, [p, q], r, n)


def disk(m, x, y, z, r, depth, n=48):
    elev(m, [(x + r * cos(t), z + r * sin(t)) for t in seq(0, tau, n)[:-1]], y - depth / 2, y + depth / 2)


def ring(m, x, y, z, r, s, n=48):
    pipe(m, [(x + r * cos(t), y, z + r * sin(t)) for t in seq(0, tau, n)[:-1]], s, 8, True, (0, 1, 0))


def sheet(m, grid, dv, rev=False, smooth=False):
    # Closed skin with a finite thickness. dv points into the construction.
    rows, cols = len(grid), len(grid[0])
    pts = [p for row in grid for p in row]
    n = len(pts)
    vs = pts + [(x + dv[0], y + dv[1], z + dv[2]) for x, y, z in pts]
    fs = []
    sm = set()
    for i in range(rows - 1):
        for j in range(cols - 1):
            k = i * cols + j
            f = (k, k + 1, k + cols + 1, k + cols)
            if smooth:
                sm.update((len(fs), len(fs) + 1))
            fs += [f, tuple(v + n for v in f[::-1])]
    loop = (
        list(range(cols))
        + list(range(2 * cols - 1, n, cols))
        + list(range(n - 2, n - cols - 1, -1))
        + list(range(n - cols * 2, 0, -cols))
    )
    fs.extend((b, a, n + a, n + b) for a, b in cyclepairs(loop))
    if rev:
        fs = [f[::-1] for f in fs]
    batch.add(m, vs, fs, sm)


def prepare():
    global mats, frame
    bpy.ops.wm.read_factory_settings(use_empty=True)
    frame = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0)
    mats = {}
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene.world = bpy.data.worlds.new("Coastal daylight")


def reference_model(site):
    """Keep the verified Sculta solids in their own hidden collection."""
    path = WHITE / (site["id"] + ".glb")
    assert path.exists(), "Run bun run models:white before building the landmarks"
    coll = bpy.data.collections.new("00 | Sculta footprint")
    coll.hide_render = True
    bpy.context.scene.collection.children.link(coll)
    bpy.ops.import_scene.gltf(filepath=str(path))
    for ob in list(bpy.context.selected_objects):
        for other in list(ob.users_collection):
            other.objects.unlink(ob)
        coll.objects.link(ob)
        ob.hide_render = True
        ob.display_type = "WIRE"
    assert all(
        any(o.name == name.replace("-", "_") + "_body" for o in coll.objects) for name in site["wings"]
    ), "Missing Sculta source wing"
    coll.hide_viewport = True
    return coll


def studio(site, objects):
    # The inspection rig and reference geometry never reach the web model.
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 32
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.render.resolution_percentage = 100
    sc.render.resolution_x = 1600
    sc.render.resolution_y = 1080
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.63, 0.78, 1.0, 1)
    bg.inputs["Strength"].default_value = 0.86
    key = site["id"]
    anchor = next(p for p in site["parts"] if p["id"] == site["anchor"])
    yaw = anchor["yaw"] + site.get("view", 0.0)
    points = [Vector(v) for o in objects for v in o.bound_box]
    center = (
        sum((Vector(minmax(v[i] for v in points) for i in range(3)) for minmax in (min, max)), Vector())
        * 0.5
    )
    eye = Vector((sin(yaw + 0.46), -cos(yaw + 0.46), 0.46)).normalized()
    axis = (-eye).to_track_quat("-Z", "Y")
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.data.energy = 3.4
    sun.data.angle = 0.11
    sun.data.color = (1.0, 0.915, 0.805)
    sun.rotation_euler = (
        Vector((-sin(yaw - 0.81), cos(yaw - 0.81), -1.22)).to_track_quat("-Z", "Y").to_euler()
    )
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    sc.camera = cam
    cam.data.type = "ORTHO"
    local_points = [axis.inverted() @ (p - center) for p in points]
    lo, hi = [Vector(fun(v[i] for v in local_points) for i in range(3)) for fun in (min, max)]
    center += axis @ ((lo + hi) * 0.5)
    cam.data.ortho_scale = max(hi.x - lo.x, (hi.y - lo.y) * 1600 / 1080) * 1.10
    cam.location = center + eye * 260
    cam.rotation_euler = axis.to_euler()
    cam.data.clip_end = 1300
    sc.cursor.location = center
    # A separate presentation ground receives shadows in F12 renders.
    # It is created after glTF export and is never part of the game model.
    bpy.ops.mesh.primitive_plane_add(size=3000, location=(center.x, center.y, -0.028))
    table = bpy.context.object
    table.name = "Studio | shadow receiver"
    table.hide_viewport = True
    m = bpy.data.materials.new("Matte display surface")
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (0.724, 0.759, 0.744, 1.0)
    bs.inputs["Roughness"].default_value = 0.98
    table.data.materials.append(m)
    for a in bpy.context.screen.areas:
        if a.type == "VIEW_3D":
            space = a.spaces.active
            space.clip_end = 5000
            space.shading.color_type = "MATERIAL"
            space.shading.show_cavity = True
            space.overlay.show_floor = False
            reg = space.region_3d
            reg.view_rotation = axis
            reg.view_location = center
            reg.view_distance = cam.data.ortho_scale * 0.95
            reg.view_perspective = "ORTHO"


def construct(site):
    global owner, diagnostics
    start = time.time()
    prepare()
    palette()
    if inspect:
        diagnostics = Inspector()
    key = site["id"]
    plan = layout(site)
    print("BUILDING", key, flush=True)
    for part in site["parts"]:
        owner = part["id"]
        with at(part["x"], -part["z"], rot=part["yaw"]):
            if owner == "library":
                with at(0, -part["d"] / 2, 1.72):
                    script("library", globals().copy())
            elif owner == "music":
                script("music", globals().copy())
            else:
                assemble(site, part, plan[owner])
        group(None)
    if inspect:
        diagnostics.report(key)
        diagnostics = None
    detail = list(bpy.context.scene.objects)
    assert {obj["wing"] for obj in detail} == set(site["wings"])
    out = OUT / key
    bpy.ops.export_scene.gltf(
        filepath=str(out.with_suffix(".glb")),
        export_format="GLB",
        export_yup=True,
        export_normals=True,
        export_texcoords=False,
        export_cameras=False,
        export_lights=False,
        export_materials="EXPORT",
        export_animations=False,
        export_extras=True,
        export_tangents=False,
        export_image_format="NONE",
    )
    bpy.context.preferences.filepaths.save_version = 0
    studio(site, detail)
    base = reference_model(site)
    studio_scene = bpy.context.scene
    studio_scene["campus"] = 377509
    studio_scene["building"] = site["name"]
    studio_scene["survey_note"] = site["limits"]
    studio_scene["reference"] = site["sheet"]["sha256"]
    studio_scene["interpretation"] = site["sheet"]["design"]
    folder = os.environ.get("LANDMARK_SHEETS")
    if folder:
        sheet = Path(folder) / (key + ".png")
        assert hashlib.sha256(sheet.read_bytes()).hexdigest() == site["sheet"]["sha256"]
        im = bpy.data.images.load(str(sheet))
        im.pack()
        im.filepath = "//references/" + sheet.name
        obj = bpy.data.objects.new("Reference | " + key, None)
        obj.empty_display_type = "IMAGE"
        obj.data = im
        obj.empty_display_size = 76
        obj.rotation_euler.x = pi / 2
        obj.location = studio_scene.cursor.location
        obj.hide_render = True
        base.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.wm.save_as_mainfile(filepath=str(out.with_suffix(".blend")), compress=True)
    report = dict(
        id=key,
        reference=site["sheet"],
        plan=plan,
        objects=[
            dict(
                name=o.name,
                owner=o["wing"],
                vertices=len(o.data.vertices),
                triangles=len(o.data.loop_triangles),
                materials=len(o.data.materials),
            )
            for o in detail
        ],
    )
    out.with_suffix(".json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print("OUTPUT", key, round(time.time() - start, 2), flush=True)


for chapter in ("construction", "roofs", "facades", "colleges", "pavilions", "residences", "campus"):
    script(chapter, globals())
if __name__ == "__main__":
    sites = json.loads((WHITE / "footprints.json").read_text())
    sheets = json.loads((SRC / "references.json").read_text())
    assert set(sheets) == {s["id"] for s in sites}
    assert all(k in sheets for k in args)
    for site in sites:
        if args and site["id"] not in args:
            continue
        site["sheet"] = sheets[site["id"]]
        site["view"] = site["sheet"].get("view", 0.0)
        construct(site)
