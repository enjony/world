"""Optional diagnostics on the individual construction solids within each assembly."""

from mathutils.bvhtree import BVHTree
from mathutils import Vector
from collections import Counter
import sys

script("planes", globals())


class Inspector:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.parts = []
        self.owners = []
        self.volumes = []
        self.lines = []
        self.material = []

    def add(self, key, verts, faces):
        offset = len(self.vertices)
        own = len(self.parts)
        coords = [Vector(v) for v in verts]
        self.parts.append((offset, len(verts)))
        self.vertices.extend(coords)
        self.faces.extend([tuple(q + offset for q in f) for f in faces])
        self.owners.extend([own] * len(faces))
        fr = sys._getframe(2)
        while fr and fr.f_code.co_filename.endswith("driver.py"):
            fr = fr.f_back
        while fr and fr.f_code.co_name in ("panel", "fins", "railing"):
            fr = fr.f_back
        self.lines.append((Path(fr.f_code.co_filename).stem + "." + str(fr.f_lineno)) if fr else "unknown")
        self.material.append(key)
        origin = coords[0]
        vol = 0.0
        for face in faces:
            a = coords[face[0]] - origin
            for i in range(1, len(face) - 1):
                b, c = coords[face[i]] - origin, coords[face[i + 1]] - origin
                vol += a.dot(b.cross(c))
        self.volumes.append(vol / 6.0)

    def report(self, name):
        tree = BVHTree.FromPolygons(self.vertices, self.faces, all_triangles=False, epsilon=0.003)
        exposed = compare_faces(self, tree, name)
        parent = list(range(len(self.parts)))

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i

        for f, g in tree.overlap(tree):
            a, b = find(self.owners[f]), find(self.owners[g])
            if a != b:
                parent[b] = a
        groups = Counter(find(i) for i in range(len(self.parts)))
        ground = set()
        for i, (offset, n) in enumerate(self.parts):
            if min(v.z for v in self.vertices[offset : offset + n]) < 0.004:
                ground.add(find(i))
        isolated = Counter()
        for i in range(len(self.parts)):
            if find(i) not in ground:
                isolated[(self.lines[i], self.material[i], groups[find(i)])] += 1
        bad = [i for i, v in enumerate(self.volumes) if v <= 0]
        with open(OUT / (name + "-geometry.log"), "w") as fp:
            print(
                "solids",
                len(self.parts),
                "groups",
                len(groups),
                "grounded",
                len(ground),
                "isolated",
                sum(isolated.values()),
                "negative or zero vol",
                len(bad),
                file=fp,
            )
            print("negative", Counter((self.lines[i], self.material[i]) for i in bad), file=fp)
            for (lin, m, sz), cnt in isolated.most_common():
                i = next(
                    i
                    for i in range(len(self.parts))
                    if self.lines[i] == lin
                    and self.material[i] == m
                    and groups[find(i)] == sz
                    and find(i) not in ground
                )
                v = self.vertices[self.parts[i][0]]
                print(
                    lin, m, "count", cnt, "group size", sz, "sample", tuple(round(c, 3) for c in v), file=fp
                )
        if bad or isolated or exposed:
            raise ValueError("Invalid solids, unsupported assemblies or exposed coplanar faces: " + name)
