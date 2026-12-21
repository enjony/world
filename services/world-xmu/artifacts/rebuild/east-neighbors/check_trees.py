"""Read-only Blender audit of linked trees against evaluated architectural triangles.

Run from the project root with Blender 4.5
  blender -b --factory-startup --disable-autoexec -t 3 models/xmu-sandbox.blend \
    --python-exit-code 1 -P artifacts/rebuild/east-neighbors/check_trees.py
Results are written to this directory with the first 12 characters of the file SHA256.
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
BLEND = ROOT / "models/xmu-sandbox.blend"
assert bpy.app.background and Path(bpy.data.filepath).resolve() == BLEND
digest = hashlib.sha256(BLEND.read_bytes()).hexdigest()
STAND = "上弦场看台"
HALL = "建南大会堂"
EAST = "东侧建筑"
ANCHOR = "OSM 560033573"
SURVEY = json.loads((ROOT / "data/survey/east-neighbors/footprints.json").read_bytes())
GATE_NAMES = "校门及山道闸门"
gates = {g["name"] for g in json.loads((ROOT / "artifacts/rebuild/plan.json").read_bytes())["gates"]}
gates.discard("海韵园东侧主门")
gates.add("海韵园塔楼与门廊")
houses = {b["id"]: b for b in SURVEY["buildings"]}
trees = list(bpy.data.collections["05 · 植被"].all_objects)
assert trees and all(t.type == "MESH" and not t.modifiers for t in trees)


def stand_coords(point):
    x, y, _ = point
    dx, dz = x + 728.2, -y - 25.93
    c, s = math.cos(-0.194), math.sin(-0.194)
    u = dx * c - dz * s
    offset = 0.0105 * max(0, abs(min(111, max(-95, u)) - 8) - 53) ** 2
    return u, dx * s + dz * c - offset


def lot_label(lot):
    return lot.startswith(("海滨周边住宅 · ", "海滨新区", "海滨博士后公寓 · "))


def inside_house(name, pt):
    b = houses[name[-3:]]
    c, s = math.cos(b["yaw"]), math.sin(b["yaw"])
    u, v = pt[0] - b["x"], -pt[1] - b["z"]
    return abs(u * c - v * s) < b["width"] / 2 and abs(u * s + v * c) < b["depth"] / 2


def section(lot, ob, transform):
    if lot != ANCHOR:
        return lot
    # Bleachers, curved end profiles, platform and rail belong to the same
    # Jiannan lot. Keep the architectural palm-post row in the test as well.
    x, y, h = transform.translation
    u, v = stand_coords((x, y, h))
    if abs(u) > 29 or v > 4.5 or h < 4.2:
        return STAND
    if ob.data.name == "Haiyun_post" and 2.9 < v < 4.95 and 8 < h < 10:
        return STAND
    return HALL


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


def classify_tree(tree):
    # grove.py generates bark from quad sweeps, and laminae from triangles.
    # The only triangular bark end caps are on fine upper twigs.
    mesh = tree.data
    points, faces = mesh_data(mesh)
    positions = world(points, tree.matrix_world)
    leaves = np.array([len(mesh.polygons[t.polygon_index].vertices) == 3
                       for t in mesh.loop_triangles], dtype=bool)
    return bvh(positions, faces), leaves


def rounded(coords):
    return [round(float(x), 4) for x in coords]


def capture():
    parts = defaultdict(list)
    graph = bpy.context.evaluated_depsgraph_get()
    for ins in graph.object_instances:
        if not ins.is_instance or not ins.parent or not ins.parent.parent:
            continue
        lot = ins.parent.parent.get("lot", "")
        if lot != ANCHOR and not lot_label(lot) and lot not in gates:
            continue
        obj = ins.object
        assert obj.type == "MESH" and len(obj.data.polygons)
        key = section(lot, obj, ins.matrix_world)
        coords, faces = mesh_data(obj.data)
        # Store numeric copies only. Depsgraph instance references are transient.
        parts[key].append((world(coords, ins.matrix_world), faces, obj.data.name))
    trim = bpy.data.objects.get("trim-jiannan")
    if trim:
        coords, faces = mesh_data(trim.data)
        parts[HALL].append((world(coords, trim.matrix_world), faces, trim.name))
    assert {name[-3:] for name in parts if lot_label(name)} == set(houses)
    assert gates.issubset(parts), gates - set(parts)
    assert len(parts) == len(houses) + len(gates) + 2 and parts[STAND] and parts[HALL]
    return parts


def verify_palms(parts):
    """Check designed crown attachment points instead of masking that whole row."""
    stems = {}
    for i, (p, _, mesh) in enumerate(parts[STAND]):
        if mesh != "Haiyun_post":
            continue
        point = (p.min(axis=0) + p.max(axis=0)) * 0.5
        _, v = stand_coords(point)
        if 2.9 < v < 4.95 and 8 < point[2] < 10:
            point[2] = p[:, 2].max()
            stems[i] = point
    crowns = {}
    for tree in trees:
        if not tree.name.startswith("tree-shangxian-palm-"):
            continue
        base = np.asarray(tree.matrix_world.translation)
        gap, index = min((float(np.linalg.norm(p-base)), i) for i, p in stems.items())
        crowns[tree.name] = {"gapM": round(gap, 6), "module": index, "ownPairs": 0}
    return dict(stems=len(stems), crowns=len(crowns),
                distinctAttachments=len({r["module"] for r in crowns.values()}),
                maxGapM=max([r["gapM"] for r in crowns.values()] or [None]),
                attachments=crowns)


def inspect():
    parts = capture()
    palms = verify_palms(parts)
    # All tree objects use linked meshes. The box only culls pairs that cannot
    # intersect. Every retained pair is tested on the transformed triangles.
    boxes = np.array([world(np.array(t.bound_box), t.matrix_world) for t in trees])
    lows, highs = boxes.min(axis=1), boxes.max(axis=1)
    tree_geometry = {}
    hits = []
    roots = []
    stats = {}
    for name in sorted(parts):
        modules = parts.pop(name)
        xyz = np.concatenate([p for p, _, _ in modules])
        lo, hi = xyz.min(axis=0), xyz.max(axis=0)
        candidates = np.flatnonzero(((lows <= hi) & (highs >= lo)).all(axis=1))
        ends = np.cumsum([len(f) for _, f, _ in modules])
        stats[name] = {"instances": len(modules), "triangles": int(ends[-1]),
                       "aabbPairs": len(candidates), "contacts": 0,
                       "boundsENU": [rounded(lo), rounded(hi)]}
        if not len(candidates):
            continue
        offset, faces = 0, []
        for p, f, _ in modules:
            faces.append(f + offset)
            offset += len(p)
        faces = np.concatenate(faces)
        target = bvh(xyz, faces)
        for idx in candidates:
            tree = trees[idx]
            base = tree.matrix_world.translation
            if idx not in tree_geometry:
                tree_geometry[idx] = classify_tree(tree)
            canopy, is_leaf = tree_geometry[idx]
            pairs = canopy.overlap(target)
            record = dict(tree=tree.name, lot=name, rootENU=rounded(base),
                          rootGameXZ=rounded((base.x, -base.y)))
            if name == STAND:
                u, v = stand_coords(base)
                record["localUV"] = rounded((u, v))
                top = target.ray_cast((base.x, base.y, 50), (0, 0, -1), 100)[0]
                if top and top.z > base.z and tree.name not in palms["attachments"]:
                    record["aboveRootM"] = round(top.z - base.z, 4)
                    roots.append(record.copy())
            elif lot_label(name) and inside_house(name, base):
                roots.append(record.copy())
            elif name == HALL or name in gates:
                top = target.ray_cast((base.x, base.y, 60), (0, 0, -1), 100)[0]
                if top and top.z > base.z:
                    roots.append(record.copy())
            if not pairs:
                continue
            a, b = np.asarray(pairs).T
            shape_ids = np.searchsorted(ends, b, side="right")
            attachment = palms["attachments"].get(tree.name)
            if name == STAND and attachment and attachment["gapM"] < 0.01:
                own = shape_ids == attachment["module"]
                attachment["ownPairs"] = int(own.sum())
                a, shape_ids = a[~own], shape_ids[~own]
                if not len(a):
                    continue
            bark = int(np.sum(~is_leaf[a]))
            record.update(trianglePairs=len(a), woodyPairs=bark,
                          foliagePairs=len(a)-bark,
                          targetMeshes=dict(Counter(modules[k][2] for k in shape_ids)))
            hits.append(record)
            stats[name]["contacts"] += 1
    return stats, hits, roots, palms

def markdown(prefix, data):
    lines = [
        "# 上弦场、建南大会堂、校门及海滨东侧植被核查",
        "",
        f"对应文件 `{data['blend']}`，SHA-256 为 `{digest}`。",
        f"Blender {bpy.app.version_string} 后台只读检查。共检查 {len(trees)} 个植被网格对象。",
        "",
        "| 区域 | 分组 | 建筑三角面 | 候选对象对 | 树根落在建筑投影内 | 实际接触树数 | 仅叶片接触 |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for k, row in data["summary"].items():
        cols = ["groups", "triangles", "aabbPairs", "rootProjections", "touchingTrees", "foliageOnly"]
        lines.append("| " + k + " | " + " | ".join(str(row[i]) for i in cols) + " |")
    palms = data["designedPalmRow"]
    lines += ["", "## 看台顶部棕榈", "",
              f"台面预设树干 {palms['stems']} 根，场地树冠 {palms['crowns']} 个，匹配到独立树干 {palms['distinctAttachments']} 根。"]
    if palms["crowns"]:
        lines.append(f"树冠原点与对应树干顶部的最大偏差为 {palms['maxGapM']*1000:.3f} 毫米。")
    lines += ["", "## 检测结果", ""]
    if data["contacts"]:
        lines += [
            "| 对象 | 目标 | 游戏 X | 游戏 Z | 树干或枝条相交面数对 | 叶片相交面数对 |",
            "| --- | --- | ---: | ---: | ---: | ---: |",
        ]
        for hit in data["contacts"]:
            x, z = hit["rootGameXZ"]
            lines.append(f"| {hit['tree']} | {hit['lot']} | {x:.2f} | {z:.2f} | {hit['woodyPairs']} | {hit['foliagePairs']} |")

    else:
        lines += ["未发现随机植被穿过所查建筑的实际网格。"]
    lines += [
        "",
        "## 检查方法",
        "",
        "从 Blender 依赖图读取几何节点实例和实际世界变换，纳入建南细部。先以三维包围盒排除分离对象，再用 BVH 对世界坐标三角面求交。树根另按独立楼体轮廓或竖向射线复核，以识别根部藏在建筑内部的情况。游戏 X 向东，Z 向南，单位为米。",
        "",
        "仅当预设树冠原点与其对应树干顶部相距不足 1 厘米，才将这对树冠与支撑树干的接触单独计入 JSON。其他树木及目标仍完整受检。枝叶按源网格面边数区分，三角形小枝端盖可能计入叶片。此核查只覆盖指定 Blender 工程中的植被及目标建筑。",
        "",
        f"[详细 JSON]({prefix.name}.json) · [只读复检脚本](check_trees.py)",
        "",
    ]
    prefix.with_suffix(".md").write_text("\n".join(lines))


def main():
    stats, hits, roots, palms = inspect()
    assert hashlib.sha256(BLEND.read_bytes()).hexdigest() == digest, "Re-run on the updated file"
    summary = {}
    for label in [STAND, HALL, EAST, GATE_NAMES]:
        keys = {k for k in stats if k == label or (label == EAST and lot_label(k)) or (label == GATE_NAMES and k in gates)}
        rows = [r for r in hits if r["lot"] in keys]
        summary[label] = dict(
            groups=len(keys), triangles=sum(stats[k]["triangles"] for k in keys),
            aabbPairs=sum(stats[k]["aabbPairs"] for k in keys),
            rootProjections=sum(r["lot"] in keys for r in roots),
            touchingTrees=len({r["tree"] for r in rows}),
            wood=len({r["tree"] for r in rows if r["woodyPairs"]}),
            foliageOnly=len({r["tree"] for r in rows if not r["woodyPairs"]}))
    record = dict(blend="models/xmu-sandbox.blend", sha256=digest,
                  blender=bpy.app.version_string, treeCount=len(trees),
                  coordinates="ENU metres. Game XZ = E,-N.",
                  method="Evaluated Geometry Nodes instance transforms and prototype triangles plus trim-jiannan. All linked tree meshes in 05 · 植被. World bounds reject disjoint pairs. BVHTree.overlap confirms triangle contacts. Root projections reported separately, including trees fully enclosed in an architectural volume.",
                  caveat="Wood versus foliage uses the original polygon sides. A triangular twig cap may be counted as foliage. The decorative palm posts above the bleachers are targets. For a dedicated crown with an origin within 1 cm of its own stem tip only that support's contacts are counted separately.",
                  summary=summary, designedPalmRow=palms, contacts=hits, projectedRoots=roots, targets=stats)
    prefix = OUT / ("tree-audit-" + digest[:12])
    prefix.with_suffix(".json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
    markdown(prefix, record)
    print(digest, len(trees), summary, flush=True)
    print([(r["tree"], r["lot"], r["woodyPairs"], r["foliagePairs"]) for r in hits], flush=True)
    print("Projected only", [r["tree"] for r in roots if r["tree"] not in {h["tree"] for h in hits}], flush=True)


if __name__ == "__main__":
    main()

