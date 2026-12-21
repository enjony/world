"""Closed Siming relief in Blender ENU metres. Build in a linked site collection.

The game grid doubles as the road deck in Lingyun. Its missing overburden is
interpreted here only. Both bores are actual voids, independent of the lining
and portal meshes in the detail model.
"""

import hashlib
import itertools
import json
import math
import shutil
import subprocess
from functools import lru_cache
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
REPORT = ROOT / "artifacts/rebuild/astra/terrain.json"
PLAIN = -0.25
BOTTOM = -0.72
FURONG = 151338217
LINGYUN = 152575078
DONGYUAN = 152570610


@lru_cache(maxsize=1)
def terrain():
    # Get the interleaved 4 m samples directly from the same generator as
    # ground.mjs. In particular, the 8 m subsample misses one end of the vault.
    bun = shutil.which("bun") or str(Path.home() / ".bun/bin/bun")
    program = """
    import { grid, terrainHeight as h } from './source-code/frontend-web-ux/src/pages/home/relief.ts';
    const osm=await Bun.file('data/osm/siming.json').json();
    const routes={};
    for(const [id,,,path] of osm.roads)
      if([151338217,152575078].includes(id))
        routes[id]=path.map(([x,z])=>[x,-z,id===151338217 ? 0 : h(x,z)]);
    const heights=[];
    for (let j=0;j<=grid.rows;j++)
      for (let i=0;i<=grid.cols;i++)
        heights.push(h(grid.x+i*grid.step,grid.z+j*grid.step)-0.14);
    const field=osm.fields.find(([id])=>id===152570610)[1].map(([x,z])=>[x,-z]);
    console.log(JSON.stringify({grid,heights,routes,field}));
    """
    return json.loads(subprocess.check_output([bun, "-e", program], cwd=ROOT))


def ground_tracks(data, *, wulao=True):
    """Keep ground.json order, restore pedestrian floor grade, append Lingyun."""
    paths = terrain()["routes"]
    portals = {(x, y) for x, y, _ in paths[str(FURONG)]}
    tracks = [
        [width, [[x, y, 0.12 if (x, y) in portals else z] for x, y, z in route]]
        for width, route in data["tracks"]
    ]
    if wulao:
        for _, route in tracks:
            if all(p[2] == 7.6 for p in route):
                continue
            for p in route:
                x, y, z = p
                if y >= 800:
                    p[2] = max(z, wulao_height(x, y) + 0.26)
    tracks.append([8.0, [[x, y, h + 0.12] for x, y, h in paths[str(LINGYUN)]]])
    return tracks


def survey(data):
    result = terrain()
    grid = result["grid"]
    step = grid["step"]
    x = np.arange(grid["cols"] + 1) * step + grid["x"]
    y = -grid["z"] - np.arange(grid["rows"] + 1) * step
    x, y = np.meshgrid(x, y)
    h = np.array(result["heights"]).reshape(x.shape)
    coarse = np.stack((x, y, h), axis=-1)[::2, ::2]
    if coarse.shape[1] != data["cols"] or not np.allclose(
        coarse.reshape(-1, 3), data["hill"], atol=0.00051, rtol=0
    ):
        raise ValueError("Mixed game and Blender height grids")
    routes = {int(k): np.array(v) for k, v in result["routes"].items()}
    return x, y, h, routes


def smooth(a, b, value):
    f = np.clip((value - a) / (b - a), 0, 1)
    return f * f * (3 - 2 * f)


def pitch_distance(x, y):
    """Signed distance in metres to the concave OSM boundary, positive outside."""
    ring = terrain()["field"]
    inside = np.zeros_like(x, dtype=bool)
    near = np.full_like(x, np.inf, dtype=float)
    for (a, b), (u, v) in itertools.pairwise([*ring, ring[0]]):
        dx, dy = u - a, v - b
        if dy:
            inside ^= ((b > y) != (v > y)) & (x < a + dx * (y - b) / dy)
        t = np.clip(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy), 0, 1)
        near = np.minimum(near, np.hypot(x - a - dx * t, y - b - dy * t))
    return np.where(inside, -near, near)


def pitch_grade(height, distance):
    # One metre beyond the rim protects the entire last triangle. The
    # nearest road node is only 2.72 m from the north-west corner.
    return -0.14 + (height + 0.14) * smooth(1, 2.25, distance)


def cover(x, y, h, path):
    """Blend a wooded cap into the banks, leaving both road approaches open."""
    # Only a small rectangle near the upper road is affected. Find nearest
    # stations, including the signed extension of both end tangents.
    mask = (x > 130) & (x < 244) & (y > 35) & (y < 185)
    u, v = x[mask], y[mask]
    best = np.full_like(u, np.inf, dtype=float)
    s = np.zeros_like(best)
    level = np.zeros_like(best)
    total = 0
    for i, (a, b) in enumerate(itertools.pairwise(path)):
        dx, dy, dz = b - a
        length = math.hypot(dx, dy)
        t = ((u - a[0]) * dx + (v - a[1]) * dy) / (length**2)
        t = np.clip(t, -1 if i == 0 else 0, 2 if i == len(path) - 2 else 1)
        d = np.hypot(u - a[0] - t * dx, v - a[1] - t * dy)
        nearer = d < best
        s[nearer] = total + t[nearer] * length
        level[nearer] = a[2] + t[nearer] * dz
        best = np.minimum(best, d)
        total += length
    end = np.minimum(s, total - s)
    amplitude = 6.35 + smooth(2, 28, end) * (3.7 + 1.55 * np.sin(s / 13))
    bank = smooth(35, 7, best) * smooth(-1.5, 2.0, end)
    h[mask] += np.maximum(0, level + amplitude - h[mask]) * bank
    # Sink the last two grid rows into the surrounding plain. Never leave a
    # coincident face over the site or a vertical green rim at the crop edge.
    edge = np.minimum.reduce([x - x.min(), x.max() - x, y - y.min(), y.max() - y])
    h -= 0.175 * smooth(12, 0, edge)
    distance = pitch_distance(x, y)
    band = np.flatnonzero((distance >= -6) & (distance <= 8))
    original = h.ravel()[band].copy()
    h[:] = pitch_grade(h, distance)
    return band, original


def refine_pitch(mesh, band, original):
    """Subdivide the field rim only, sharing its edges with the original terrain."""
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        bm.verts.ensure_lookup_table()
        # Interpolate from the original slopes before cutting the foot of
        # the bank. Applying the coarse clip twice would undercut the road.
        rim = [bm.verts[i] for i in band]
        for vert, height in zip(rim, original):
            vert.co.z = height
        edges = {edge for vert in rim for edge in vert.link_edges}
        bmesh.ops.subdivide_edges(
            bm, edges=sorted(edges, key=lambda e: e.index), cuts=5, use_grid_fill=True
        )
        bm.to_mesh(mesh)
    finally:
        bm.free()
    coords = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", coords)
    x, y, z = coords.reshape(-1, 3).T
    top = z > BOTTOM + 0.1
    z[top] = pitch_grade(z[top], pitch_distance(x[top], y[top]))
    mesh.vertices.foreach_set("co", coords)
    mesh.update()


def check_pitch(tree):
    ring = terrain()["field"]
    a, b = np.min(ring, axis=0)
    u, v = np.max(ring, axis=0)
    x, y = np.meshgrid(np.arange(a, u, 1), np.arange(b, v, 1))
    inside = pitch_distance(x, y) <= 0
    probes = list(zip(x[inside], y[inside]))
    for p, q in itertools.pairwise([*ring, ring[0]]):
        probes.extend(np.linspace(p, q, math.ceil(math.dist(p, q) * 4), endpoint=False))
    heights = [tree.ray_cast((x, y, 20), (0, 0, -1))[0].z for x, y in probes]
    if max(abs(z + 0.14) for z in heights) > 0.001:
        raise ValueError(f"Dongyuan pitch intrusion {min(heights)} .. {max(heights)}")
    return {
        "way": DONGYUAN,
        "samples": len(heights),
        "minimum_m": round(min(heights), 4),
        "maximum_m": round(max(heights), 4),
    }


def surface(x, y, h, bottom=BOTTOM):
    """The same NE/SW diagonal as relief.ts, with one continuous skirt and cap."""
    _rows, cols = h.shape
    grid = np.arange(h.size).reshape(h.shape)
    rim = np.concatenate((grid[0, ::-1], grid[1:, 0], grid[-1, 1:], grid[-2:0:-1, -1]))
    top = np.stack((x, y, h), axis=-1).reshape(-1, 3)
    base = top[rim].copy()
    base[:, 2] = bottom
    vertices = np.vstack((top, base, [(x.mean(), y.mean(), bottom)]))
    i = grid[:-1, :-1].ravel()
    j = np.arange(len(rim)) + h.size
    k = np.roll(j, -1)
    r = np.roll(rim, -1)
    faces = np.concatenate(
        (
            np.stack((i, i + cols, i + 1), axis=1),
            np.stack((i + 1, i + cols, i + cols + 1), axis=1),
            np.stack((rim, j, r), axis=1),
            np.stack((r, j, k), axis=1),
            np.stack((k, j, np.full_like(j, len(vertices) - 1)), axis=1),
        )
    )
    mesh = bpy.data.meshes.new("山体 · 双层隧洞")
    mesh.from_pydata(vertices.tolist(), [], faces.tolist())
    mesh.update()
    return mesh


def section(way):
    if way == FURONG:
        # tunnel.py has a 4 m semi-span and a 4.71 m apex. Keep the terrain
        # just outside that independent vault, even between sampled arch points.
        return [
            (-4.16, -0.08),
            *(
                (4.16 * math.sin(a), 1.24 + 3.64 * math.cos(a))
                for a in np.linspace(-math.pi / 2, math.pi / 2, 41)
            ),
            (4.16, -0.08),
        ]
    return [
        (-4.86, -0.08),
        (-4.86, 4.36),
        (-3.1, 5.47),
        (3.1, 5.47),
        (4.86, 4.36),
        (4.86, -0.08),
    ]


def sweep(path, profile):
    """Closed cutter with bisector mitres, sloping floor and daylight extensions."""
    d = np.diff(path, axis=0)
    d /= np.linalg.norm(d[:, :2], axis=1)[:, None]
    path = np.vstack((path[0] - 9 * d[0], path, path[-1] + 9 * d[-1]))
    d = np.vstack((d[0], d[0], d, d[-1], d[-1]))
    verts = []
    faces = []
    n = len(profile)
    for i, (x, y, h) in enumerate(path):
        a, b = d[i, :2], d[i + 1, :2]
        tx, ty = (a + b) / (1 + np.dot(a, b))
        verts.extend((x - ty * u, y + tx * u, h + height) for u, height in profile)
        if i:
            for j in range(n):
                p = (i - 1) * n + j
                q = (i - 1) * n + (j + 1) % n
                faces.extend(((p, p + n, q), (q, p + n, q + n)))
    faces.extend((tuple(range(n)), tuple(reversed(range(len(verts) - n, len(verts))))))
    mesh = bpy.data.meshes.new("洞身切削体")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    return mesh


def carve(obj, folder, way, path):
    tool = bpy.data.objects.new(str(way), sweep(path, section(way)))
    folder.objects.link(tool)
    try:
        modifier = obj.modifiers.new("贯穿 " + str(way), "BOOLEAN")
        modifier.operation = "DIFFERENCE"
        modifier.solver = "EXACT"
        modifier.object = tool
        graph = bpy.context.evaluated_depsgraph_get()
        graph.update()
        cut = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
        obj.modifiers.remove(modifier)
        old = obj.data
        obj.data = cut
        bpy.data.meshes.remove(old)
    finally:
        cutter = tool.data
        bpy.data.objects.remove(tool, do_unlink=True)
        bpy.data.meshes.remove(cutter)


def topology(mesh, expected_euler=-2):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    try:
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.normal_update()
        failures = sum(not e.is_manifold or not e.is_contiguous for e in bm.edges)
        vertices = sum(not v.is_manifold for v in bm.verts)
        chi = len(bm.verts) - len(bm.edges) + len(bm.faces)
        volume = bm.calc_volume(signed=True)
        # Two independent bores give -2, a closed relief without holes gives 2.
        if failures or vertices or chi != expected_euler or volume <= 0:
            raise ValueError(
                f"Invalid relief mesh: {failures} edges, {vertices} vertices, Euler {chi}, volume {volume}"
            )
        bm.to_mesh(mesh)
        return BVHTree.FromBMesh(bm), {
            "vertices": len(bm.verts),
            "triangles": len(bm.faces),
            "badEdges": failures,
            "badVertices": vertices,
            "euler": chi,
            "volume_m3": round(volume, 2),
        }
    finally:
        bm.free()


def check_bore(tree, way, path):
    """Probe the finished terrain at both shoulders and the axis every metre."""
    samples = 0
    length = 0
    roof = []
    for a, b in itertools.pairwise(path):
        d = b - a
        distance = math.hypot(*d[:2])
        length += distance
        normal = np.array([-d[1], d[0], 0]) / distance
        for t in np.linspace(0, 1, math.ceil(distance) + 1):
            center = a + d * t
            for side in (-3.5, 0, 3.5):
                point = center + normal * side
                samples += 1
                limit = 4.5 if not side else (2.9 if way == FURONG else 4.0)
                origin = Vector(point) + Vector((0, 0, 0.03))
                floor, normal_below, _, drop = tree.ray_cast(origin, (0, 0, -1))
                if not floor or normal_below.z <= 0 or drop > 0.25:
                    raise ValueError(f"Bore {way} floor mismatch at {point}")
                hit, _, _, gap = tree.ray_cast(origin, (0, 0, 1))
                if hit and gap < limit - 0.03:
                    raise ValueError(f"Bore {way} obstructed at {point} after {gap}")
                if (
                    side == 0
                    and min(
                        np.linalg.norm((point - p)[:2]) for p in (path[0], path[-1])
                    )
                    > 6
                ):
                    if not hit:
                        raise ValueError(f"Bore {way} has an open roof at {point}")
                    _, _, _, depth = tree.ray_cast(
                        hit + Vector((0, 0, 0.002)), (0, 0, 1)
                    )
                    if depth is None or depth < 0.10:
                        raise ValueError(
                            f"Insufficient roof thickness {way} at {point}"
                        )
                    roof.append(depth + 0.002)
    return {
        "way": way,
        "length_m": round(length, 3),
        "centerline_ENU_m": path.round(4).tolist(),
        "samples": samples,
        "halfSpanTested_m": 3.5,
        "minClearanceTested_m": {
            "axis": 4.5,
            "shoulder": 2.9 if way == FURONG else 4.0,
        },
        "coverEndExclusion_m": 6,
        "minimumCover_m": round(min(roof), 3),
    }


def check_roads(tree, data):
    # Non-bridge road nodes in the grid, including approaches at both mouths.
    # Drop from just above deck level so the upper tunnel's roof is skipped.
    tracks = ground_tracks(data, wulao=False)
    gaps = []
    for _, route in tracks:
        if all(p[2] == 7.6 for p in route):
            continue
        for x, y, z in route:
            if -512 <= x <= 832 and -240 <= y <= 1000:
                _, normal, _, drop = tree.ray_cast((x, y, z + 0.01), (0, 0, -1))
                if drop is None or normal.z <= 0 or drop < 0.01 or drop > 0.46:
                    raise ValueError(f"Unseated road node at {(x, y, z)}")
                gaps.append(drop - 0.01)
    return {
        "sampledCenterlineNodes": len(gaps),
        "minDeckToTerrain_m": round(min(gaps), 3),
        "maxDeckToTerrain_m": round(max(gaps), 3),
        "portalGradeFixes": sum(
            p != q
            for (_, path), (_, other) in zip(tracks, data["tracks"])
            for p, q in zip(path, other)
        ),
        "additionalRoad": LINGYUN,
    }


def paint(obj):
    mesh = obj.data
    mesh.update()
    coords = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    normals = np.empty_like(coords)
    mesh.vertices.foreach_get("co", coords)
    mesh.vertices.foreach_get("normal", normals)
    x, y, z = coords.reshape(-1, 3).T
    slope = 1 - normals.reshape(-1, 3)[:, 2]
    # World-anchored colour bands share their phase across the two solids.
    # Smooth noise at three scales avoids diagonal tiling on long ridges.
    lut = np.random.default_rng(41).random((512, 512), dtype=np.float32)

    def patch(scale):
        a, b = (x + 0.37 * y + 0.2 * z) / scale, (y - 0.37 * x + 0.43 * z) / scale
        i, j = np.floor(a).astype(int), np.floor(b).astype(int)
        u, v = smooth(0, 1, a - i), smooth(0, 1, b - j)
        i, j = i % 511, j % 511
        return (1 - u) * ((1 - v) * lut[j, i] + v * lut[j + 1, i]) + u * (
            (1 - v) * lut[j, i + 1] + v * lut[j + 1, i + 1]
        )

    canopy = smooth(0.15, 20, z) * (
        0.44 + 0.24 * patch(91) + 0.21 * patch(29) + 0.17 * patch(9)
    )
    rock = smooth(0.12, 0.44, slope) * smooth(-0.03, 3, z)
    color = np.ones((len(z), 4), np.float32)
    color[:, :3] = (1 - canopy[:, None]) * np.array([0.35, 0.48, 0.275]) + canopy[
        :, None
    ] * np.array([0.095, 0.214, 0.105])
    color[:, :3] += (np.array([0.31, 0.305, 0.225]) - color[:, :3]) * rock[:, None]
    attr = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    attr.data.foreach_set("color", color.ravel())
    material = bpy.data.materials.new("山坡 · 草甸与岩坡")
    material.diffuse_color = (0.195, 0.335, 0.156, 1)
    material.use_nodes = True
    tree = material.node_tree
    layer = tree.nodes.new("ShaderNodeVertexColor")
    layer.layer_name = attr.name
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.92
    tree.links.new(layer.outputs["Color"], bsdf.inputs["Base Color"])
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.use_smooth = face.normal.z > 0.2
    obj.color = material.diffuse_color


def build(folder, data):
    x, y, h, paths = survey(data)
    band, original = cover(x, y, h, paths[LINGYUN])
    obj = bpy.data.objects.new("山体", surface(x, y, h))
    refine_pitch(obj.data, band, original)
    folder.objects.link(obj)
    for way in (FURONG, LINGYUN):
        carve(obj, folder, way, paths[way])
    tree, report = topology(obj.data)
    report["tunnels"] = [check_bore(tree, k, paths[k]) for k in (FURONG, LINGYUN)]
    report["roads"] = check_roads(tree, data)
    report["sportsGround"] = check_pitch(tree)
    paint(obj)
    obj.data.name = "山体 · 双层隧洞"
    obj["datum_m"] = PLAIN
    obj["source"] = "Siming relief.ts and OSM ways 151338217 / 152575078"
    report.update(
        datum_m=PLAIN,
        bottom_m=BOTTOM,
        grid_m=float(x[0, 1] - x[0, 0]),
        scope="游戏标高与 OSM 轴线。凌云隧道覆土和两处开挖剖面为造型推定。采样只检查山体自身，不包含独立衬砌、灯具或车辆。",
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    )
    print("RELIEF", report)
    return obj


DEM = ROOT / "source-code/frontend-web-ux/src/pages/home/hills.json"


@lru_cache(maxsize=1)
def wulao_grid():
    """Bilinear interpolation of Mapzen Terrarium heights on the game's datum."""
    samples = np.array(json.loads(DEM.read_bytes()), dtype=float).reshape(65, 65)
    x, y = np.meshgrid(np.arange(-1576, 561, 8), np.arange(1680, 799, -8))
    u, v = (x + 1800) / 50, (2400 - y) / 50
    i, j = u.astype(int), v.astype(int)
    u -= i
    v -= j
    h = (1 - v) * ((1 - u) * samples[j, i] + u * samples[j, i + 1]) + v * (
        (1 - u) * samples[j + 1, i] + u * samples[j + 1, i + 1]
    )

    # Pull the toe back behind the temple, cable station and eastern outbuilding.
    # At the western end of the existing grid, fill the artificial edge taper.
    station = smooth(-1450, -1035, x) * smooth(-857, -976, x)
    front = 918 + 195 * station + 62 * smooth(-845, -793, x) * smooth(-533, -756, x)
    east = smooth(-715, -553, x)
    front -= east * (42 + 46 * smooth(-255, -492, x))
    run = 174 - 100 * smooth(145, 0, np.abs(x + 849)) - 70 * smooth(-707, -510, x)
    ramp = smooth(front, front + run, y)
    # Extend under the northern edge of the main terrain. Away from the
    # overlap the whole perimeter sits below the separate plain.
    ramp *= smooth(1680, 1440, y) * smooth(-1576, -1275, x) * smooth(560, 265, x)
    elevation = np.maximum(0, h - 13) * ramp
    return x, y, elevation - 0.32


def wulao_height(x, y):
    """Interpolate on exactly the two triangles emitted per grid cell."""
    gx, gy, h = wulao_grid()
    tx, ty = (x - gx[0, 0]) / 8, (gy[0, 0] - y) / 8
    i, j = math.floor(tx), math.floor(ty)
    if i < 0 or j < 0 or i + 1 >= h.shape[1] or j + 1 >= h.shape[0]:
        return PLAIN
    u, v = tx - i, ty - j
    if u + v <= 1:
        return h[j, i] * (1 - u - v) + h[j, i + 1] * u + h[j + 1, i] * v
    return h[j + 1, i + 1] * (u + v - 1) + h[j, i + 1] * (1 - v) + h[j + 1, i] * (1 - u)


def build_wulao(folder, data):
    x, y, h = wulao_grid()
    bottom = -0.65
    obj = bpy.data.objects.new("五老峰", surface(x, y, h, bottom))
    folder.objects.link(obj)
    tree, report = topology(obj.data, expected_euler=2)
    osm = json.loads((ROOT / "data/osm/siming.json").read_bytes())
    checked = []
    for key, _, ring in osm["buildings"]:
        # The complete cell halo protects edges and corners as well as centres.
        xs, ys = zip(*ring)
        rows = (y[:, 0] >= -max(ys) - 8) & (y[:, 0] <= -min(ys) + 8)
        cols = (x[0] >= min(xs) - 8) & (x[0] <= max(xs) + 8)
        if rows.any() and cols.any():
            if np.max(h[np.ix_(rows, cols)]) >= data["datum"][str(key)]:
                raise ValueError(f"Wulao intrudes into way {key}")
            checked.append(key)
    if max(h[0].max(), h[-1].max(), h[:, 0].max(), h[:, -1].max()) >= PLAIN:
        raise ValueError("Wulao border visible above site")
    views = {}
    for photo in json.loads((ROOT / "real-world/sources.json").read_bytes()):
        if photo["scene"] != "五老峰":
            continue
        a, b, c, d, e, f = photo["camera"][:6]
        eye = Vector((a, -c, b))
        direction = Vector((d, -f, e)) - eye
        _, _, _, first = tree.ray_cast(eye, direction.normalized())
        if first is not None and first < direction.length - 0.2:
            raise ValueError(
                f"Wulao sight line {photo['key']} blocked after {first} of {direction.length}"
            )
        ground = tree.ray_cast((a, -c, 400), (0, 0, -1))[0]
        if ground and ground.z > b:
            raise ValueError(f"Buried Wulao camera {photo['key']}")
        views[photo["key"]] = {
            "eye_ENU_m": list(eye),
            "aimDistance_m": round(direction.length, 3),
            "terrain_m": round(ground.z, 3) if ground else None,
        }
    if len(views) != 4:
        raise ValueError("Missing Wulao camera controls")
    raised = 0
    for (_, route), (_, original) in zip(ground_tracks(data), data["tracks"]):
        for (a, b, c), (_, _, old) in zip(route, original):
            if c > old:
                hit = tree.ray_cast((a, b, 400), (0, 0, -1))[0]
                if not hit or abs(c - hit.z - 0.26) > 0.002:
                    raise ValueError(f"Road missed Wulao terrain at {(a, b)}")
                raised += 1
    paint(obj)
    obj.data.name = "五老峰 · 北侧山脊"
    obj["datum_m"] = PLAIN
    obj["source"] = "Mapzen Terrarium 13/6783/3521-3522 via hills.json"
    obj["license"] = "USGS GMTED2010 and SRTM, NOAA ETOPO1. See not-code/README.md"
    summit = np.unravel_index(h.argmax(), h.shape)
    report.update(
        source=obj["source"],
        attribution=obj["license"],
        sourceSHA256=hashlib.sha256(DEM.read_bytes()).hexdigest(),
        sourceSpacing_m=50,
        meshSpacing_m=8,
        datum_m=PLAIN,
        bottom_m=bottom,
        extent_EN_m=[int(x.min()), int(y.min()), int(x.max()), int(y.max())],
        meshHighPoint_ENU_m=[round(float(a[summit]), 3) for a in (x, y, h)],
        checkedBuildings=checked,
        raisedRoadNodes=raised,
        cameraControls=views,
        scope="采用游戏平原参照高程 13 米。南侧避让南普陀、索道站及周边建筑，北侧与东西边缘收坡。山道沿沙盘三角面取样。相机检查仅针对本山体至目标点的视线。",
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.with_name("wulao.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    )
    print("WULAO", report)
    return obj


if __name__ == "__main__":
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Use Blender --background --factory-startup")
    build(
        bpy.context.scene.collection,
        json.loads((ROOT / "artifacts/rebuild/ground.json").read_bytes()),
    )
    build_wulao(
        bpy.context.scene.collection,
        json.loads((ROOT / "artifacts/rebuild/ground.json").read_bytes()),
    )
