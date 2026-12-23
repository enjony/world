"""Intersect projected quads, including rotated roof plates and horizontal decking."""

from collections import defaultdict, Counter
from mathutils import Vector


def intersect(a, b):
    # Both polygons are counterclockwise in their common dominant plane.
    for (x, y), (X, Y) in cyclepairs(b):

        def side(p):
            return (X - x) * (p[1] - y) - (Y - y) * (p[0] - x)

        if not a:
            return []
        clipped = []
        for point, following in cyclepairs(a):
            u, v = side(point), side(following)
            if u >= 0:
                clipped.append(point)
            if u * v < 0:
                t = u / (u - v)
                clipped.append((mix(point[0], following[0], t), mix(point[1], following[1], t)))
        a = clipped
    return a


def compare_faces(data, tree, name):
    planes = defaultdict(list)
    for i, f in enumerate(data.faces):
        if len(f) != 4:
            continue
        vs = [data.vertices[k] for k in f]
        n = (vs[1] - vs[0]).cross(vs[2] - vs[0])
        if n.length < 1e-6:
            continue
        da = max(range(3), key=lambda j: abs(n[j]))
        n.normalize()
        if abs(n[da]) < 0.999999:
            continue
        if max(v[da] for v in vs) - min(v[da] for v in vs) > 0.00005:
            continue
        uv = [(p[(da + 1) % 3], p[(da + 2) % 3]) for p in vs]
        if area(uv) < 0:
            uv = uv[::-1]
        a, b = zip(*uv)
        planes[da, round(vs[0][da], 4), int(round(n[da]))].append(
            (min(a), max(a), min(b), max(b), data.owners[i], uv)
        )
    hits = Counter()
    sample = {}
    footings = Counter()
    for (d, k, s), rects in planes.items():
        u, v = (d + 1) % 3, (d + 2) % 3
        rects.sort()
        for j, (x0, x1, y0, y1, i, a) in enumerate(rects):
            for q in range(j + 1, len(rects)):
                X0, X1, Y0, Y1, h, b = rects[q]
                if X0 > x1 - 0.0007:
                    break
                same = data.material[i] == data.material[h]
                if same and (d != 2 or s != 1):
                    continue
                if min(y1, Y1) < max(y0, Y0) + 0.0007:
                    continue
                cross = intersect(a, b)
                overlap = area(cross) / 2
                # Even unpainted overlapping roofs can shadow themselves in Cycles.
                if overlap < (0.5 if same else 0.0003):
                    continue
                pair = tuple(sorted((data.lines[i], data.lines[h])))
                # Parts bearing on the same ground plane share a bottom
                # face. Log these separately from above-ground surfaces.
                if d == 2 and s < 0 and k <= 0.00005:
                    footings[pair] += overlap
                    continue
                P = Vector()
                P[d] = k + s * 0.0003
                P[u] = sum(q[0] for q in cross) / len(cross)
                P[v] = sum(q[1] for q in cross) / len(cross)
                E = Vector()
                E[d] = s
                if tree.ray_cast(P, E, 1.2)[0] is not None:
                    continue
                hits[pair] += overlap
                sample[pair] = (data.material[i], data.material[h], tuple(round(q, 3) for q in P), d, s)
    with open(OUT / (name + "-planes.log"), "w") as f:
        print("groups", len(hits), "potential area", round(sum(hits.values()), 4), file=f)
        for pair, total in hits.most_common():
            print(*pair, round(total, 4), sample[pair], file=f)
        print("underside contacts at grade", len(footings), file=f)
        for pair, total in footings.most_common():
            print("ground", *pair, round(total, 4), file=f)
    return len(hits)
