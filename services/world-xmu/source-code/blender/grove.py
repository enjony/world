"""Static, linked trees for the metre-scale Blender campus.

Locations are inferred plantings, not surveyed tree positions. Coordinates here
are east/north/up, including the road and relief samples in ground.json.
"""

from collections import defaultdict, Counter
import json
from math import cos, floor, hypot, pi, sin, tau
from pathlib import Path
from random import Random

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
UP = Vector((0, 0, 1))
SEED = 240437


def radial(angle):
    return Vector((cos(angle), sin(angle), 0))


class Tree:
    """Single vertex-coloured mesh per species, including its branch structure."""

    def __init__(self, seed):
        self.rng = Random(seed)
        self.points, self.colors, self.faces = [], [], []

    def point(self, p, color, light):
        self.points.append(p)
        self.colors.extend((*[channel * light for channel in color], 1.0))
        return len(self.points) - 1

    def branch(self, path, radii, color, sides=5):
        # Carry the ring orientation forward as the limb changes direction.
        axis = (path[1] - path[0]).orthogonal().normalized()
        prev = []
        for j, (p, radius) in enumerate(zip(path, radii)):
            tangent = (path[min(j+1, len(path)-1)] - path[max(0, j-1)]).normalized()
            side = tangent.cross(axis).normalized()
            axis = side.cross(tangent)
            ring = []
            for k in range(sides):
                a = k * tau / sides
                v = p + (axis * cos(a) + side * sin(a)) * radius
                ring.append(self.point(v, color, 0.88 + 0.12 * cos(3*a+j*0.15)))
            if prev:
                for k in range(sides):
                    self.faces.append((prev[k-1], prev[k], ring[k], ring[k-1]))
            else:
                self.faces.append(tuple(reversed(ring)))
            prev = ring
        self.faces.append(tuple(prev))

    def spray(self, p, direction, span, lift, color, brightness):
        # A forked, folded leaf spray. The basal vertex roots into a twig.
        side = UP.cross(direction).normalized() * span
        tip = p + direction
        mid = p + direction * 0.53 + UP * lift
        a = self.point(p, color, 0.54 * brightness)
        b = self.point(mid, color, brightness)
        c = self.point(tip, color, 1.17 * brightness)
        for s in (-1, 1):
            d = self.point(mid + side*s - UP*span*0.52, color, brightness * 0.73)
            e = self.point(tip + side*s*0.66 - UP*span*0.48, color, brightness * 0.89)
            for face in ((a, b, d), (d, b, e), (b, c, e)):
                self.faces.append(face if s > 0 else face[::-1])

    def mesh(self, name, material):
        mesh = bpy.data.meshes.new("canopy-" + name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.materials.append(material)
        attr = mesh.color_attributes.new(name="Foliage", type="BYTE_COLOR", domain="POINT")
        attr.data.foreach_set("color", self.colors)
        mesh.color_attributes.active_color = attr
        mesh.update()
        return mesh


# First fork, leader height, stem radius, mature lateral reach, limb count,
# upward growth of terminal twigs and crown colour (linear RGB).
SPECIES = {
    "banyan": (2.3, 5.9, 0.38, 4.8, 7, 1.18, (0.126, 0.295, 0.051)),
    "camphor": (3.2, 8.1, 0.29, 3.8, 7, 1.61, (0.094, 0.258, 0.069)),
    "flame": (2.8, 5.3, 0.27, 4.7, 6, 1.25, (0.235, 0.381, 0.052)),
    "masson-pine": (4.4, 11.0, 0.24, 3.4, 8, 0.85, (0.058, 0.193, 0.091)),
}


def broad_crown(tree, name):
    fork, height, radius, spread, count, lift, leaves = SPECIES[name]
    rand = tree.rng.uniform
    wood = (0.183, 0.119, 0.066)
    # Separate angular and vertical slots to avoid a visible spiral.
    slots = list(range(count))
    tree.rng.shuffle(slots)
    leader = [UP * -0.58, UP * 0.32]
    radii = [radius * 1.65, radius * 1.2]
    sprays = []
    for i, slot in enumerate(slots):
        t = i / (count - 1)
        p = UP * (fork + (height - fork)*t) + radial(t*3.1)*0.25
        leader.append(p)
        radii.append(radius * (1 - 0.68*t))
        a = (slot + rand(-0.23, 0.23)) * tau/count
        reach = spread * rand(0.81, 1.06) * (1 - 0.52*t*t)
        elbow = p + radial(a + 0.19) * reach*0.25 + UP*lift*0.33
        joint = p + radial(a) * reach*0.52 + UP*lift*0.66
        thick = radius * (0.52 - 0.22*t)
        tree.branch([p, elbow, joint], [thick, thick*0.78, thick*0.51], wood)
        for j in (-1, 0, 1):
            b = a + j*0.84 + rand(-0.23, 0.23)
            twig = joint + radial(b)*reach*0.29 + UP*lift*rand(0.32, 1.0)
            tree.branch([joint, twig], [thick*0.47, thick*0.14], wood, 3)
            sprays.append((twig, b, t))
        if name == "banyan" and i < 4:
            toe = radial(a + 0.5) * 1.1
            tree.branch([UP*0.94, toe*0.66, toe - UP*0.29], [0.17, 0.135, 0.039], wood)
    tree.branch(leader, radii, wood, 8)
    sprays.append((leader[-1], 0, 1))
    for p, a, t in sprays:
        # At map scale each folded spray represents a fan of many leaves.
        for j in range(6):
            axis = radial(a + j*tau/6 + rand(-0.29, 0.29))
            length = spread * rand(0.28, 0.43)
            tip = axis*length + UP*rand(-0.54, lift*0.9)
            light = rand(0.83, 1.12) * (0.68 + 0.57*t)
            tree.spray(p, tip, length*0.54, length*0.35, leaves, light)
            if name == "flame" and j % 3 == 0:
                bud = p + tip*0.53 + UP*length*0.35
                tree.spray(bud, axis*0.45 + UP*0.18, 0.32, 0.2, (0.74, 0.09, 0.026), light)


def palm(tree):
    path = [Vector((0.34*t*t, 0.13*t, -0.42 + 10.4*t)) for t in (0, 0.09, 0.41, 0.82, 1)]
    tree.branch(path, (0.35, 0.24, 0.32, 0.21, 0.17), (0.34, 0.27, 0.18), 9)
    base = path[-1]
    tree.branch([base-UP*1.38, base], (0.244, 0.191), (0.23, 0.31, 0.072), 7)
    palm_fronds(tree, base)


def palm_fronds(tree, base):
    rand = tree.rng.uniform
    # The lower fronds droop, the younger inner whorl stands nearly upright.
    for i in range(15):
        axis = radial(2.4*i + rand(-0.15, 0.15))
        side = UP.cross(axis)
        rank = i/14
        length = rand(3.65, 4.25)*(1-0.65*rank**3)
        green = (0.092 + 0.09*rank, 0.23 + 0.17*rank, 0.047)
        last = None
        for k in range(12):
            t = k/11
            p = base + axis*length*t + UP*t*(3.9 - (5.75-5.2*rank)*t)
            if last is not None:
                u, v = tree.point(last, green, 0.84), tree.point(p, green, 1.08)
                for sign in (-1, 1):
                    span = 0.85*sin(pi*(t-0.04))**0.64
                    end = p + axis*rand(0.29, 0.54) + side*span*sign - UP*span*rand(0.45, 1.0)
                    tip = tree.point(end, green, rand(0.55, 0.98))
                    tree.faces.append((u, v, tip) if sign == 1 else (v, u, tip))
            last = p


def clear_access(folder, totals, gates, models):
    """Keep crowns off gate roofs, queues, the west court and the inlet landing."""
    # Gate coordinates use the game's +Z south. In the local frame a negative
    # depth runs back into the compound. Each side wing needs its full canopy.
    areas = []
    for gate in gates:
        c, s = cos(gate["yaw"]), sin(gate["yaw"])
        key = gate["id"]
        half = max(gate["width"] / 2 + 0.8, {"danan": 27.5, "daxue": 12.0}.get(key, 0))
        rear = {"apartments": 14.5, "daxue": 12.5, "dongqu": 15.5}.get(key, 4.0)
        front = 15 if key == "south" else 4
        areas.append([(gate["x"] + u*c + v*s, gate["z"] - u*s + v*c)
                      for u, v in ((-half, -rear), (half, -rear), (half, front), (-half, front))])

    # Trim only the crowns reaching the boathouse, stored boats or landing.
    # Keep the seeded layout outside the inlet independent of dock placement.
    from watersports import ANCHOR, ANGLE, SHELTER, FRAME
    # Extra water inside the corrected east bank. Trim after seeded placement.
    areas.append(FRAME["eastBank"] + [(74, -344), (78, -333)])
    for a, b, w, d in [(0, -4, 9.8, 11), (*SHELTER, 4, 11.7), (-12,-16,2,10), (1,-17,5.2,8), (-1,-27,4,5)]:
        areas.append([(ANCHOR[0]+u*cos(ANGLE)-v*sin(ANGLE), -ANCHOR[1]-u*sin(ANGLE)-v*cos(ANGLE))
                      for u,v in ((a-w,b-d), (a+w,b-d), (a+w,b+d), (a-w,b+d))])

    # The ramps from the east gate and the short western approach converge
    # on the lower court. Keep the walk clear while preserving high overhangs.
    walks = [
        [(542.6, 452), (533, 446), (518, 444), (471, 447), (451, 439), (445, 425),
         (447, 411), (455.8, 385.4), (483, 386.8)],
        [(354.8, 334.3), (395, 365), (422, 386), (445, 406), (452, 411)],
    ]
    paths = [(p, q) for walk in walks for p, q in zip(walk, walk[1:])]
    reach = {mesh.name: r for mesh, r in models.values()}
    # Delay removal until all random placements are finished, so making a
    # change to a single gate never reseeds distant stands or campus groves.
    for obj in list(folder.objects):
        x, z = obj.location.x, -obj.location.y
        radius = reach[obj.data.name] * max(obj.scale.x, obj.scale.y)
        blocked = any(overlaps(poly, x, z, radius + 0.25) for poly in areas)
        if not blocked and 345 < x < 550 and 327 < z < 459:
            blocked = any(overlaps(line, x, z, 2.45) for line in paths)
        if blocked:
            totals[obj.name.split("-")[1]] -= 1
            bpy.data.objects.remove(obj, do_unlink=True)


def shangxian(folder, totals, material, plan):
    """Replace incidental trees across the stepped stands with the planted row."""
    c, s = cos(-0.194), sin(-0.194)
    # Prune only after all scattering to preserve the seeded groves elsewhere.
    for obj in list(folder.objects):
        dx, dz = obj.location.x + 728.2, -obj.location.y - 25.93
        u = dx*c - dz*s
        if not -101 < u < 117:
            continue
        edge = max(-95, min(111, u))
        v = dx*s + dz*c - 0.0105*max(0, abs(edge-8) - 53)**2
        if -8 < v < 33:  # Back slope, landing, seating and strip beside the track.
            totals[obj.name.split("-")[1]] -= 1
            bpy.data.objects.remove(obj, do_unlink=True)

    # Jiannan's trunks are in siming.glb. Their animated game fronds are not
    # exported there, so link one static crown mesh per trunk in the site only.
    crown = Tree(SEED + 5)
    palm_fronds(crown, Vector((0, 0, 0)))
    mesh = crown.mesh("shangxian-palm", material)
    for lot, shape, _, tint, x, y, z, _, h, *_ in plan["parts"]:
        if lot != "OSM 560033573" or shape != "post" or tint != "785c44":
            continue
        index = totals["shangxian"]
        obj = bpy.data.objects.new(f"tree-shangxian-palm-{index:04d}", mesh)
        folder.objects.link(obj)
        obj.location = (x, -z, y+h/2)
        obj.rotation_euler.z = 2.4*index
        spread = 0.49 + 0.035*sin(index*1.73)
        obj.scale = (spread, spread, 0.39)
        totals["shangxian"] += 1


def prototypes():
    mat = bpy.data.materials.new("canopy-wood-and-foliage")
    mat.use_nodes = True
    mat.diffuse_color = (0.14, 0.29, 0.059, 1)
    nodes = mat.node_tree.nodes
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Foliage"
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.88
    mat.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    for index, name in enumerate((*SPECIES, "royal-palm")):
        tree = Tree(SEED + index)
        if name == "royal-palm":
            palm(tree)
        else:
            broad_crown(tree, name)
        radius = max(hypot(p.x, p.y) for p in tree.points)
        yield name, (tree.mesh(name, mat), radius)


def north(poly):
    return [(x, -z) for x, z in poly]


def overlaps(poly, x, y, r=0):
    """Circle against polygon. Two points represent a road segment."""
    a, b = poly[-1]
    inside = False
    for c, d in poly:
        if (b > y) != (d > y) and x < a+(y-b)*(c-a)/(d-b):
            inside = not inside
        if r and min(a, c)-r <= x <= max(a, c)+r and min(b, d)-r <= y <= max(b, d)+r:
            u, v = c-a, d-b
            t = max(0, min(1, ((x-a)*u + (y-b)*v) / (u*u+v*v or 1)))
            if (x-a-t*u)**2 + (y-b-t*v)**2 <= r*r:
                return True
        a, b = c, d
    return inside


def barriers(data, survey, pad):
    cells = defaultdict(list)
    access = []

    def reserve(poly, gap=0.4):
        xx, yy = zip(*poly)
        margin = pad + gap
        for i in range(floor((min(xx)-margin)/32), floor((max(xx)+margin)/32)+1):
            for j in range(floor((min(yy)-margin)/32), floor((max(yy)+margin)/32)+1):
                cells[i, j].append((poly, gap))

    for _, _, ring in survey["buildings"]:
        reserve(north(ring), 2)
    # Zeng Chengkui is absent from this OSM extract. Reserve the measured
    # model envelope and the entrances, including the full north wing.
    from architecture_school import FRAME, WINGS
    x0,z0,a = FRAME
    for left,right,back,front,_ in WINGS.values():
        reserve([(x0 + u*cos(a) + v*sin(a), -z0 + u*sin(a) - v*cos(a))
                 for u,v in [(left,back),(right,back),(right,front),(left,front)]], 3)
    # Keep the existing clearing on the south leg of the L-shaped platform.
    # Moving this reserve changes the random sequence for the whole campus.
    reserve([(74.71, 334.76), (80.66, 340.11)], 4)
    reserve([(93.52, 335.55), (89.50, 340.01), (80.96, 332.31), (84.97, 327.85)], 3)
    for footprint in json.loads((ROOT / "data/survey/east-neighbors/footprints.json").read_bytes())["buildings"]:
        reserve(north(footprint["outline"]), 2)
    for _, ring in survey["water"] + survey["fields"] + survey["beaches"]:
        reserve(north(ring))
    for width, path in data["tracks"]:
        for p, q in zip(path, path[1:]):
            reserve((p[:2], q[:2]), width/2 + 0.35)
    for key, width, _, path in survey["roads"]:
        if key == 152575078:  # Lingyun, restored to the sandbox network
            route = north(path)
            for p, q in zip(route, route[1:]):
                reserve((p, q), width/2 + 0.35)
    # The coloured model includes dorms, covered walks and Haiyun access
    # roads missing from the OSM snapshot. Use the authored block quaternions.
    plan = ROOT / "artifacts/rebuild/plan.json"
    if plan.exists():
        for lot, shape, _, _, x, _, z, w, h, d, qx, qy, qz, qw in json.loads(plan.read_bytes())["parts"]:
            if shape != "block" or lot.startswith("OSM ") or abs(qx)+abs(qz) > 0.005:
                continue
            if w*d < 12 or max(w, d) > 250:
                continue
            c, s = 1-2*qy*qy, 2*qy*qw
            if lot == "海韵园" and h < 0.1 and d >= 5:
                access.append((d, [(x+i*w*c, -z+i*w*s) for i in (-0.5, 0.5)]))
            reserve([(x + i*w*c + j*d*s, -z + i*w*s - j*d*c)
                     for i, j in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))], 1.5)
    return cells, access


def elevation(data, x, y):
    """Fallback for previews from the standalone 8 m ground.json grid."""
    points, cols = data["hill"], data["cols"]
    u = (x - points[0][0]) / (points[1][0] - points[0][0])
    v = (y - points[0][1]) / (points[cols][1] - points[0][1])
    if not (0 <= u < cols-1 and 0 <= v < len(points)//cols - 1):
        return -0.25
    k = floor(v)*cols + floor(u)
    a, b, c, d = (points[k+step][2] for step in (0, 1, cols, cols+1))
    u, v = u%1, v%1
    if u + v <= 1:
        return (1-u-v)*a + u*b + v*c
    return (u+v-1)*d + (1-v)*b + (1-u)*c


def terrain_sampler(data):
    """Ray-cast on the two final solids, including the Lingyun tunnel cover."""
    surfaces = {}
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.name not in ("山体", "五老峰"):
            continue
        bm = bmesh.new()
        try:
            bm.from_mesh(obj.data)
            bm.transform(obj.matrix_world)
            surfaces[obj.name] = BVHTree.FromBMesh(bm)
        finally:
            bm.free()

    def sample(x, y):
        h = -0.25 if "山体" in surfaces else elevation(data, x, y)
        for tree in surfaces.values():
            hit = tree.ray_cast((x, y, 500), (0, 0, -1))[0]
            if hit is not None:
                h = max(hit.z, h)
        return h

    return sample, "五老峰" in surfaces


def traverse(path, spacing, phase):
    """Regular planting stations along the whole polyline, not per segment."""
    for p, q in zip(path, path[1:]):
        a, b = p[:2]
        u, v = q[0]-a, q[1]-b
        length = hypot(u, v)
        if not length:
            continue
        while phase < length:
            yield a+u*phase/length, b+v*phase/length, -v/length, u/length
            phase += spacing
        phase -= length


def build(folder, data):
    survey = json.loads((ROOT / "data/osm/siming.json").read_bytes())
    sample, has_wulao = terrain_sampler(data)
    models = dict(prototypes())
    rng = Random(SEED)
    rand = rng.uniform
    max_radius = max(r for _, r in models.values()) * 1.3
    cells, access = barriers(data, survey, max_radius)
    neighbors = defaultdict(list)
    totals = Counter()
    land = north(survey["land"])
    campus = north(survey["campuses"][0][1])

    def plant(zone, name, x, y, size):
        mesh, radius = models[name]
        r = radius*size
        i, j = floor(x/32), floor(y/32)
        # The coloured site's land extends to northing 1750 beyond OSM's
        # artificial closing edge at 1500. The new ridge lies entirely inland.
        if y < 1500 and not overlaps(land, x, y):
            return
        for p, q, other in neighbors[i, j]:
            if (x-p)**2 + (y-q)**2 < ((r+other)*0.92)**2:
                return
        for poly, gap in cells[i, j]:
            if overlaps(poly, x, y, gap+r):
                return
        h = sample(x, y)
        obj = bpy.data.objects.new(f"tree-{zone}-{name}-{totals[zone]:04d}", mesh)
        folder.objects.link(obj)
        obj.location = (x, y, h)
        obj.rotation_euler.z = rand(0, tau)
        obj.scale = (size, size*rand(0.9, 1.0), size*rand(0.91, 1.17))
        obj.color = (*SPECIES.get(name, SPECIES["camphor"])[-1], 1)
        totals[zone] += 1
        for a in range(i-1, i+2):
            for b in range(j-1, j+2):
                neighbors[a, b].append((x, y, r))
        return True

    # Leave the central view across Furong Lake open. The foot of each
    # canopy stays on the dry bank even at the reservoir's northern inlet.
    for key, ring in survey["water"]:
        if key not in (177695044, 152570681, 156166000):
            continue
        shore = north(ring)
        for x, y, nx, ny in traverse(shore + shore[:1], 10.4, 1):
            if key == 177695044 and abs(y - 0.435*(-x) - 8) < 15:
                continue
            species = rng.choice(("banyan", "camphor", "royal-palm", "camphor"))
            offset = rand(6.5, 10.5)
            if overlaps(shore, x+nx*offset, y+ny*offset):
                offset *= -1
            plant("lake", species, x+nx*offset, y+ny*offset, rand(0.82, 1.19))

    for width, path in data["tracks"] + access:
        if width < 5 or not path:
            continue
        # Use one dominant species per avenue with varied girth and azimuth.
        name = rng.choice(("camphor", "banyan", "royal-palm", "royal-palm", "flame"))
        for x, y, nx, ny in traverse(path, rand(12, 17), rand(0, 8)):
            if 620 < x < 1270 and -585 < y < 733:
                zone = "haiyun"
            elif overlaps(campus, x, y) or (-150 < x < 600 and -480 < y < -40):
                zone = "campus"
            else:
                continue
            for side in (-1, 1):
                size = rand(0.78, 1.12)
                offset = side*(width/2 + models[name][1]*size + rand(2.4, 3.2))
                plant(zone, name, x+nx*offset, y+ny*offset, size)

    # Younger camphors fit behind the path around Furong Lake. Search for
    # pockets on the bank without compromising the width of the promenade.
    shore = north(dict(survey["water"])[177695044])
    for x, y, nx, ny in traverse(shore + shore[:1], 8.4, 4):
        if abs(y - 0.435*(-x) - 8) < 15:
            continue
        side = -1 if overlaps(shore, x+nx*5, y+ny*5) else 1
        for distance in (11, 15, 19):
            offset = side*distance
            if plant("lake", "camphor", x+nx*offset, y+ny*offset, rand(0.57, 0.86)):
                break

    # Irregular mixed woodland follows the relief, thinning into clearings.
    for _ in range(3600):
        x, y = rand(-463, 745), rand(-162, 972)
        if sample(x, y) < 6:
            continue
        if sin(x/52) + cos(y/39) + sin((x+y)/26) < -1.69:
            continue
        name = rng.choice(("masson-pine", "camphor", "masson-pine", "banyan"))
        plant("hill", name, x, y, rand(0.86, 1.29))
    if has_wulao:
        # Thin the windward ridge and leave rocky ribs between groups of
        # Masson pines. Spacing is shared with the southern forest at the seam.
        for _ in range(2350):
            x, y = rand(-1540, 512), rand(919, 1645)
            h = sample(x, y)
            if h < 9 or (x >= -463 and y < 972):
                continue
            if cos(x/69 + y/87) + sin((x-y)/33) + cos(y/19) < -1.13:
                continue
            name = "masson-pine" if h > 125 or rng.random() < 0.6 else "camphor"
            plant("wulao", name, x, y, rand(0.82, 1.26))
    # Clustered courtyards and roadside groves. Do this last so older tree
    # positions, including the two forests, remain identical for review.
    for zone, bounds, attempts in [
        ("court",(-1300,-294,-54,797),2350),
        ("east",(602,1264,-542,705),1240),
        ("coast",(-1530,1185,-760,-74),1350),
        ("temple",(-1135,-535,491,959),850),
    ]:
        x0,x1,y0,y1=bounds
        for _ in range(attempts):
            x,y=rand(x0,x1),rand(y0,y1)
            if sample(x,y)>4 or (zone=="court" and not overlaps(campus,x,y)):
                continue
            if zone=="coast" and (y>20 or x<-900 and y<-100):
                continue
            if -1140 < x < -916 and 105 < y < 262 or -802 < x < -679 and 7 < y < 129:
                continue
            if -788 < x < -547 and abs(y+.435*x-8)<27:
                continue
            if -300<x<-205 and -225<y<-127 or abs(y-116.9-(x+198.4)*.06914)<13 and -235<x<860:
                continue
            if cos(x/39) + sin(y/28) + sin((x+y)/19)<.35:
                continue
            name=rng.choice(("camphor","banyan","flame","royal-palm"))
            if plant(zone, name, x, y, rand(.83,1.23)):
                for _ in range(2):
                    plant(zone, name, x+rand(-11,11), y+rand(-11,11), rand(.64,1.08))
    # Broken tiers of shoreline planting, with gaps on the actual access path.
    shore = north(dict(survey["water"])[152570681])
    for x,y,nx,ny in traverse(shore + shore[:1], 2.8, 1.5):
        if not (-83 < x < 75 and 288 < y < 409):
            continue
        side = -1 if overlaps(shore,x+nx*2,y+ny*2) else 1
        for scale, offset in ((rand(.57,.95), rand(5,11)),(rand(.21,.42), rand(2,4))):
            plant('bank', rng.choice(('camphor','banyan')), x+side*offset*nx, y+side*offset*ny, scale)
    # Preserve seeded planting elsewhere. Thicken only the wooded backdrop
    # around the northeastern storage area and the headland near the dock.
    # plant() retains the equipment, bank and route clearance envelopes.
    for _ in range(560):
        x, y = rand(52, 122), rand(316, 386)
        if x < 78 and y < 346 or x > 103 and y > 365:
            continue
        scale = rand(.4,1.08)
        plant("bank", rng.choice(("camphor", "banyan", "masson-pine")), x, y, scale)
    plan = json.loads((ROOT / "artifacts/rebuild/plan.json").read_bytes())
    clear_access(folder, totals, plan["gates"], models)
    shangxian(folder, totals, models["royal-palm"][0].materials[0], plan)
    print("Linked trees", dict(totals))
    return dict(totals)
