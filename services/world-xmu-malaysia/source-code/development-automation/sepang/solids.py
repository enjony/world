"""Small local-coordinate mesh writer for repeatable, editable architecture.

Compile every semantic layer to an indexed Blender mesh with material slots.
Interior faces of a single extrusion are eliminated, so a projecting soffit,
opening return or canopy is visible from both above and below.
"""
from collections import Counter
from contextlib import contextmanager
import math
import bpy
from mathutils import Matrix, Vector

# Albedo in sRGB. Glass uses opaque sky and shade samples for a mobile-friendly
# approximation. Recesses remain geometrical, even in the untextured clay view.
PALETTE = {
    "plaster": "f1eee4", "chalk": "fffdf7", "ivory": "e2dbca",
    "concrete": "b9bab4", "stone": "9a9e9f", "slate": "53606a",
    "metal": "707e86", "silver": "c2cdd0", "trim": "303c45",
    "frame": "1f2f37", "void": "172831", "reveal": "425459",
    "glass": "477283", "high": "7ca2ab", "reflection": "9bbec5",
    "shade": "335363", "frost": "c9deda", "store": "355b67",
    "oak": "a86d42", "wood": "c28753", "copper": "855639",
    "clay": "a15d40", "brick": "8d4937", "umber": "683e30",
    "peach": "c77c56", "sienna": "bd6549", "jade": "03847b",
    "pool": "28b1ab", "teal": "00737a", "navy": "273e64",
    "marine": "216f8e", "blue": "345ba8", "azure": "2788b5",
    "solar": "263b60", "olive": "566b3b", "leaf": "527d44",
    "lime": "8ba858", "pine": "366a49", "tan": "c8ad84",
    "yellow": "edbd43", "orange": "e68229", "red": "bd2531",
    "crimson": "932332", "pink": "cc5176", "light": "ffe7ad",
    "warm": "f0bb72", "text": "fff9ee", "violet": "723981",
    "deck": "aaa296", "roof": "73797b", "steel": "b0babe",
    "wall": "ebece8", "mass": "daddd9", "shadow": "959f9e",
    "datum": "c6cac6", "cap": "fafaf6"
}


def albedo(key):
    rgb = bytes.fromhex(PALETTE[key])
    return [((v/255 + .055)/1.055)**2.4 if v > 10 else v/3294.6 for v in rgb]


def material(key):
    name = "Sepang." + key
    old = bpy.data.materials.get(name)
    if old:
        return old
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*albedo(key), 1)
    glass = key in {"glass", "store", "shade", "high", "reflection", "solar"}
    m.roughness = .26 if glass else .48 if key in {"silver", "metal", "steel"} else .84
    m.metallic = .27 if glass else .42 if key in {"silver", "metal", "steel"} else 0
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    for pin, value in [("Base Color", m.diffuse_color), ("Roughness", m.roughness),
                       ("Metallic", m.metallic)]:
        shader.inputs[pin].default_value = value
    return m


class Layer:
    def __init__(self):
        self.points = []
        self.faces = []
        self.colors = []
        self.index = {}

    def close_joints(self):
        # Two units abutting on an exact boundary share the indexed vertices.
        # Drop both copies of their internal face, or keep a single copy when
        # adjacent frames own the very same outer face.
        seen = {}
        for f, key in zip(self.faces, self.colors):
            ids = tuple(sorted(f))
            if ids in seen:
                old = seen[ids][0]
                if old[(old.index(f[0])+1) % len(f)] != f[1]:
                    del seen[ids]
            else:
                seen[ids] = (f, key)
        self.faces = [f for f, _ in seen.values()]
        self.colors = [k for _, k in seen.values()]

    def add(self, matrix, vs, fs, key):
        ids = []
        for v in vs:
            p = tuple(round(i, 5) for i in (matrix @ Vector(v)))
            i = self.index.get(p)
            if i is None:
                i = len(self.points)
                self.index[p] = i
                self.points.append(p)
            ids.append(i)
        for f in fs:
            face = tuple(ids[k] for k in f)
            if len(set(face)) < 3:
                continue
            self.faces.append(face)
            self.colors.append(key)


def rotate_z(angle):
    return Matrix.Rotation(angle, 4, 'Z')


# Counter-clockwise base ordered from the front-left corner.
CUBE = [(3,2,1,0), (4,5,6,7), (0,1,5,4), (1,2,6,5), (2,3,7,6), (3,0,4,7)]


class Model:
    def __init__(self, spec):
        self.spec = spec
        self.layers = {}
        self.slot = "Shell"
        self.matrix = Matrix.Identity(4)
        self.counts = Counter()
        self.owners = set()

    @contextmanager
    def layer(self, name):
        previous = self.slot
        self.slot = name
        try:
            yield self
        finally:
            self.slot = previous

    @contextmanager
    def at(self, x, y, z=0, angle=0):
        previous = self.matrix
        self.matrix = previous @ Matrix.Translation((x, y, z)) @ rotate_z(angle)
        try:
            yield self
        finally:
            self.matrix = previous

    def mesh(self, verts, faces, key, frame=None):
        if self.slot not in self.layers:
            self.layers[self.slot] = Layer()
        self.layers[self.slot].add(self.matrix if frame is None else self.matrix @ frame,
                                   verts, faces, key)
        self.counts[self.slot] += 1

    def own(self, kind, *values):
        region = (kind, *(round(x, 3) for x in values))
        if region in self.owners:
            raise ValueError(f"Duplicate facade region {self.spec['id']}: {region}")
        self.owners.add(region)

    def box(self, x, y, z, w, d, h, key="wall", angle=0):
        if min(w, d, h) < .002:
            raise ValueError((self.spec['id'], self.slot, key, w, d, h))
        a, b, c = w/2, d/2, h/2
        points = [(u, v, q) for q in (-c, c) for u,v in
                  ((-a,-b), (a,-b), (a,b), (-a,b))]
        self.mesh(points, CUBE, key, Matrix.Translation((x,y,z)) @ rotate_z(angle))

    def extrude(self, points, z, high, key="wall"):
        assert high > z
        base = list(points)
        area = sum(x*v - y*u for (x,y), (u,v) in zip(base, base[1:] + base[:1]))
        if area < 0:
            base.reverse()
        n = len(base)
        verts = [(x,y,q) for q in (z, high) for x,y in base]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        faces += [(i, (i+1)%n, (i+1)%n + n, i+n) for i in range(n)]
        self.mesh(verts, faces, key)

    def bar(self, a, b, width, key="trim", depth=None, sides=4):
        mid = (Vector(a) + Vector(b)) * .5
        delta = Vector(b) - Vector(a)
        axis = delta.normalized()
        # +X is the horizontal transverse direction for a slanted member.
        right = Vector((-axis.y, axis.x, 0)).normalized() if abs(axis.z)<.99999 else Vector((1,0,0))
        up = axis.cross(right).normalized()
        right = up.cross(axis).normalized()
        pose = Matrix((right,up,axis)).transposed().to_4x4()
        pose.translation = mid
        if sides == 4:
            u, v = width/2, (depth or width)/2
            xy = [(-u,-v),(u,-v),(u,v),(-u,v)]
        else:
            xy = [(width/2*math.cos(i*math.tau/sides), (depth or width)/2*math.sin(i*math.tau/sides))
                  for i in range(sides)]
        n = len(xy)
        h = delta.length/2
        assert h > .001
        self.mesh([(x,y,z) for z in (-h, h) for x,y in xy],
                  [tuple(reversed(range(n))),tuple(range(n,2*n))] +
                  [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)], key, pose)

    def sweep(self, grid, thick, key):
        # Grid order is X then Y. Close both cut ends and the two fasciae.
        rows, cols = len(grid), len(grid[0])
        n = rows*cols
        vs = [(x,y,z-h) for h in (0,thick) for row in grid for x,y,z in row]
        fs = []
        for j in range(rows-1):
            for k in range(cols-1):
                i = j*cols + k
                face = (i,i+cols,i+cols+1,i+1)
                fs.extend([face,tuple(v+n for v in reversed(face))])
        edge = [i*cols for i in range(rows)] + list(range((rows-1)*cols+1, n))
        edge += [i*cols-1 for i in range(rows-1,0,-1)] + list(range(cols-2,0,-1))
        fs += [(i+n,j+n,j,i) for i,j in zip(edge,edge[1:]+edge[:1])]
        self.mesh(vs,fs,key)

    def emit(self, into, offset, clay=False):
        spec = self.spec
        parent = bpy.data.objects.new(spec['name'], None)
        parent.empty_display_type = 'PLAIN_AXES'
        into.objects.link(parent)
        parent.location = offset
        parent.rotation_euler.z = spec["angle"]
        parent['site'] = spec['id']
        parent['osm'] = "https://www.openstreetmap.org/way/" + str(spec["way"])
        parent['levels'] = spec['levels']
        parent['unit'] = 'metre'
        parent['phase'] = 'study' if clay else 'detail'
        parent['bays'] = len(self.owners)
        if not clay:
            parent['reference'] = 'study/' + self.reference
        for title, layer in self.layers.items():
            mesh = bpy.data.meshes.new(spec['id']+" · "+title)
            layer.close_joints()
            mesh.from_pydata(layer.points, [], layer.faces)
            if mesh.validate():
                raise ValueError("Blender repaired geometry: " + mesh.name)
            slots = list(dict.fromkeys(layer.colors))
            for k in slots:
                mesh.materials.append(material(k))
            order = {k:i for i,k in enumerate(slots)}
            mesh.polygons.foreach_set('material_index', [order[v] for v in layer.colors])
            mesh.update()
            obj = bpy.data.objects.new(mesh.name, mesh)
            into.objects.link(obj)
            obj.parent = parent
            obj['elements'] = self.counts[title]
            obj['layer'] = title
        return parent
