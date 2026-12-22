"""Water music pavilion. The shell is generated as a fan of elliptic arches
rotating around a horizontal axis linking the two foundation shoes.
X right, +Y stage, -Y coffee counter, +Z up in Blender.
"""

views = {
    "front": ((-14, -50, 5.95), (0, 0, 6.93), 43, 900, 514),
    "stage": ((0, 60, 29), (0, 1, 6.89), 53, 900, 536),
    "stadium": ((2.5, 46, 4.7), (0, 1.7, 7.03), 36, 900, 514),
    "angle": ((33, 42, 14), (0, 0.2, 6.34), 44, 900, 546),
    "side": ((55, -6, 7), (0, 0, 6.19), 55, 900, 601),
    "aerial": ((36, -49, 36), (0, 0, 6), 53, 900, 680),
    "plan": ((0, -0.25, 65), (0, 0, 0), -47, 900, 647),
    "coffee": ((10, -24, 3.64), (4, -9, 4.45), 33, 900, 595),
    "shoe": ((24, -11, 3.9), (17.3, 0, 4.1), 30, 900, 640),
    "under": ((5, 14, 3.31), (-1, 1, 7), 23, 900, 655),
    "deck": ((-5, 22, 4.7), (3, 10, 1.9), 31, 900, 616),
    "crown": ((6, 30, 19), (0, 3, 11.75), 47, 900, 476),
}
sides = (-1, 1)
# Powder-coated steel, tinted glass and weathered timber.
white = mat("Warm painted fascia", "eee9dc")
whiteB = mat("Mineral paint", "d7d4cb")
pearl = mat("Pavilion white", "faf7ee")
panel = mat("Porcelain soffit", "dfdcd2")
panelB = mat("Porcelain soffit • warm", "e8e2d9")
silver = mat("Brushed aluminium", "b7bec0", 0.4, 0.27)
steel = mat("Gunmetal", "50535b", 0.5, 0.32)
truss = mat("Rig steel", "7f888b", 0.38, 0.3)
black = mat("Charcoal", "242530")
rubber = mat("Graphite lining", "34333a")
concrete = mat("Cement", "b6b1a8")
granite = mat("Exposed aggregate", "797b7c")
stone = mat("Basalt", "575659")
bronze = mat("Anodised bronze", "89614b", 0.43, 0.34)
copper = mat("Burnished supports", "b36a50", 0.45, 0.35)
gold = mat("Lacquered brass", "deb275", 0.45, 0.3)
glass = mat("Café glass • blue", "526369", 0.25)
glassA = mat("Café glass • wicker", "735847", 0.28)
glassB = mat("Café glass • honey", "9c7041", 0.31)
glassC = mat("Café glass • amber", "b48146", 0.29)
glassD = mat("Café glass • deep", "51413c", 0.28)
glassE = mat("Café glass • shade", "3e454c", 0.28)
cedar = mat("Cladding • cedar", "986848")
deck0 = mat("Iroko", "9b6540")
deck1 = mat("Iroko • dark strip", "8f5c39")
deck2 = mat("Iroko • sun strip", "aa7651")
deck3 = mat("Iroko • toasted", "976442")
deck4 = mat("Iroko • weathered", "a06e49")
hardwood = mat("Iroko end grain", "6e4731")
door = mat("Stage door", "583934")
felt = mat("Dark screen", "29252a")
bevel = mat("Matte screen edge", "494047")
archred = mat("Crimson enamel", "ad1733", 0.46, 0.20)
archB = mat("Garnet edge", "85132c", 0.52, 0.1)
archA = mat("Red arch crown", "d8333e", 0.46, 0.18)
archC = mat("Pomegranate laths", "c72438", 0.53, 0.15)
archD = mat("Rose laths", "b8233d", 0.51, 0.15)
skin = mat("Coated roof", "e19595", 0.5, 0.14)
skinB = mat("Coated roof • light", "e7b2aa", 0.48, 0.15)

# Plan ellipse and vertical sweep helpers. The inward offset is normal to
# the ellipse, so the coping thickness does not change at the tight ends.
RX, RY = 16.12, 11.84
half = pi / 2


def plan(t, inside=0, z=0):
    x, y = RX * sin(t), -RY * cos(t)
    dx, dy = RX * cos(t), RY * sin(t)
    L = hypot(dx, dy)
    return x - dy / L * inside, y + dx / L * inside, z


def angle(t):
    return atan2(RY * sin(t), RX * cos(t))


def equal_angles(a, b, n):
    N = n * 16
    ts = seq(a, b, N)
    dist = [0.0]
    for i, j in pairs(ts):
        x, y, _ = plan(i)
        X, Y, _ = plan(j)
        dist.append(dist[-1] + hypot(X - x, Y - y))
    out = [a]
    k = 1
    for q in seq(0, dist[-1], n)[1:-1]:
        while dist[k] < q:
            k += 1
        out.append(mix(ts[k - 1], ts[k], (q - dist[k - 1]) / (dist[k] - dist[k - 1])))
    return out + [b]


def arc_band(m, a, b, shape, n=72):
    if area(shape) < 0:
        shape = shape[::-1]
    loft(m, [[plan(t, j, z) for j, z in shape] for t in seq(a, b, n)], smooth=True)


def fascia(m, a, b, i0, i1, z0, z1, n=72):
    arc_band(m, a, b, [(i0, z0), (i1, z0), (i1, z1), (i0, z1)], n)


def arc_tube(m, a, b, inside, z, r, n=72):
    pipe(m, [plan(t, inside, z) for t in seq(a, b, n)], r, 8)


@contextmanager
def bay(a, b, inside=0):
    x, y, _ = plan(a, inside)
    X, Y, _ = plan(b, inside)
    with at((x + X) / 2, (y + Y) / 2, rot=atan2(Y - y, X - x)):
        yield hypot(X - x, Y - y)


@contextmanager
def fin(t, inside=0):
    x, y, _ = plan(t, inside)
    with at(x, y, rot=angle(t)):
        yield


def oval(rx, ry, z0, z1, m, segments=96):
    prism(m, [(rx * cos(t), ry * sin(t)) for t in seq(0, tau, segments)[:-1]], z0, z1)


# Pier heads, webs and a stepped elliptical concrete slab, open beneath.
group("01   Waterline • piles, deck structure and perimeter rim")
oval(12.38, 8.886, 0, 0.684, stone)
oval(13.301, 9.292, 0.548, 0.858, granite)
for i, t in enumerate(equal_angles(-pi, pi, 26)[:-1]):
    x, y, _ = plan(t, 1.955)
    spindle(stone, x, y, [(0, 0.34), (0.46, 0.34), (0.585, 0.407), (0.81, 0.41)], 12)
    with fin(t):
        box(granite, -0.289, 0.289, 0.768, 3.441, 0.671, 0.927)
oval(15.396, 11.113, 0.813, 1.091, stone)
oval(15.933, 11.701, 0.969, 1.39, concrete)
oval(16.06, 11.791, 1.307, 1.507, whiteB)
level = 1.565
# A return footpath at each side aligns with the two wings of the bridge.
# It stops at the platform. The campus walkways are separate structures.
for s in sides:
    with at(mx=s):
        box(granite, 14.38, 16.379, -1.056, 1.138, 0.885, 1.298)
        box(whiteB, 14.329, 16.423, -1.067, 1.17, 1.298, 1.50)
        box(concrete, 14.255, 16.449, -1.074, 1.171, 1.50, 1.555)


# A bent steel basket under the stage apron. Section starts at the soffit,
# passes the rolled lower edge and rises to the upper bead.
def bent_post(t, top, front=False):
    with fin(t):
        path = [(0, 1.176 if front else 0.92, 0.583 if front else 0.724)]
        if front:
            path += [(0, 0.622 - 0.728 * sin(u), 1.311 - 0.728 * cos(u)) for u in seq(0, half, 5)]
        else:
            path += [(0, 0.365 - 0.551 * sin(u), 1.275 - 0.551 * cos(u)) for u in seq(0, half, 5)]
        p = path[-1]
        path.append((0, p[1], top))
        bar(pearl, path, 0.082 if front else 0.079, 0.131 if front else 0.124, up=(0, 1, 0))


# stage apron is shallow and shows the dark triangular line under the wood
with at(my=-1):
    arc_band(
        whiteB,
        -half,
        half,
        [(0.636, 0.745), (0.917, 0.965), (0.91, 1.605), (-0.015, 1.605), (-0.026, 1.164), (0.139, 0.88)],
        92,
    )
    fascia(silver, -half, half, -0.03, 0.19, 1.412, 1.61, 93)
    fascia(white, -half, half, -0.049, 0.192, 1.573, 1.661, 93)
    arc_tube(pearl, -half, half, -0.169, 1.757, 0.073, 94)
    for t in equal_angles(-half + 0.016, half - 0.016, 47):
        bent_post(t, 1.764)
    for s in sides:
        with at(mx=s):
            box(whiteB, 15.915, 16.34, -0.008, 0.13, 0.978, 1.737)
# coffee house side skirt
arc_band(
    concrete,
    -half,
    half,
    [(0.514, 0.649), (1.119, 0.684), (1.117, 1.477), (0.021, 1.477), (0.029, 1.175), (0.211, 0.791)],
    92,
)
fascia(silver, -half, half, 0.004, 0.198, 1.405, 1.552, 93)
for a, b in [(-half, -0.063), (0.063, half)]:
    fascia(white, a, b, -0.023, 0.202, 1.477, 1.615, 47)

# The stage deck is laid in parallel staves, trimmed to the real plan.
group("02   Oak apron • radial nosing and parallel staves")


def stave_end(x, inset=0.617):
    return (RY - inset) * sqrt(max(0.0, 1.0 - (x / (RX - inset)) ** 2))


oval(RX - 0.316, RY - 0.316, 1.486, 1.537, hardwood, 136)
width = RX - 0.611
for i, (x0, x1) in enumerate(pairs(seq(-width, width, 142))):
    x0 += 0.005
    x1 -= 0.005
    cuts = [x1, (x0 + x1) * 0.5, x0] if abs(x0) > 14 else [x1, x0]
    shape = [(x0, -0.11), (x1, -0.11), *[(x, stave_end(x, 0.60)) for x in cuts]]
    timber = (
        deck0,
        deck4,
        deck3,
        deck2,
        deck0,
        deck3,
        deck1,
        deck0,
        deck4,
        deck3,
        deck4,
        deck2,
        deck3,
        deck1,
        deck4,
        deck0,
    )[i % 16]
    prism(timber, shape, 1.526, level)
with at(my=-1):
    fascia(cedar, -half, half, 0.241, 0.622, 1.528, 1.579, 112)
    fascia(steel, -half, half, 0.181, 0.247, 1.536, 1.60, 112)
    fascia(white, -half, half, -0.021, 0.184, 1.562, 1.674, 112)
    for t in equal_angles(-half, half, 44):
        with fin(t):
            box(hardwood, -0.006, 0.006, 0.243, 0.619, 1.549, 1.581)

# A recessed, radially glazed cafe. Screen blades wrap around a separate upper
# terrace and double as supports for its cable railing.
group("03   Coffee house • convex glazing, doors and curved soffit")


# plans have a shallow bow toward the water and a straight stage wall
def half_plan(inset, back):
    return [(plan(t, inset)[0], plan(t, inset)[1]) for t in seq(-half, half, 88)] + [
        (RX - inset, back),
        (-RX + inset, back),
    ]


prism(stone, half_plan(0.95, 0.248), 1.53, 5.739)
prism(concrete, half_plan(0.189, 0.207), 1.538, 1.569)
# The opening through the stone apron is as wide as the two entrance leaves.
angles = equal_angles(-half + 0.023, half - 0.023, 48)
for a, b in [(-half, angles[23]), (angles[25], half)]:
    fascia(concrete, a, b, 0.189, 1.22, 1.556, 2.041, 48)
    fascia(whiteB, a + 0.0009, b - 0.0009, 0.399, 0.986, 2.029, 2.417, 48)
    fascia(bronze, a, b, 0.373, 0.652, 2.389, 2.463, 48)
prism(whiteB, half_plan(0.178, 0.23), 5.316, 6.169)
prism(panel, half_plan(0.061, 0.336), 6.141, 6.339)
prism(granite, half_plan(0.15, 0.265), 6.335, 6.402)
fascia(white, -half, half, 0.016, 0.311, 5.234, 6.304, 108)
fascia(silver, -half, half, -0.037, 0.323, 6.235, 6.372, 108)
fascia(steel, -half, half, 0.386, 0.874, 4.878, 5.372, 92)
fascia(gold, -half, half, 0.372, 0.688, 5.064, 5.149, 92)


# Angular end panels are solid on either side of the two return stair cores.
def cafe_glass(a, b, j):
    with bay(a, b, 0.546) as w:
        tint = (
            glassA,
            glassB,
            glassA,
            glassC,
            glassB,
            glassA,
            glassD,
            glassA,
            glassB,
            glassE,
            glassB,
            glassC,
            glassA,
            glassB,
            glassD,
            glassC,
            glassB,
        )[j % 17]
        box(tint, -w * 0.51, w * 0.51, -0.013, 0.108, 2.404, 4.878)
        box(glassD if j % 5 else glass, -w * 0.51, w * 0.51, -0.016, 0.096, 4.631, 5.091)
        for z in [2.462, 4.634, 5.017]:
            box(bronze, -w * 0.52, w * 0.52, -0.057, 0.058, z - 0.025, z + 0.034)
        box(whiteB, -w * 0.487, -w * 0.411, -0.112, 0.06, 2.417, 5.029)
        box(white, -w * 0.516, -w * 0.465, -0.147, 0.057, 2.379, 5.093)
        if j % 3:
            # slender casement handle on the outside of the glazed frame
            box(bronze, -w * 0.428, -w * 0.397, -0.163, 0.017, 3.151, 3.346)
            rod(bronze, (-w * 0.412, -0.173, 3.294), (-w * 0.301, -0.173, 3.294), 0.014, 6)
        if j % 4 == 1:
            box(gold, 0.298 * w, 0.314 * w, -0.069, 0.045, 2.501, 4.567)
        # Recessed timber transoms define the narrow opening casements.
        box(steel, -w * 0.46, w * 0.5, -0.068, 0.062, 2.555, 2.591)
        box(bronze, -w * 0.455, w * 0.5, -0.079, 0.037, 4.115, 4.149)
        for x in [-0.364 * w, 0.411 * w]:
            box(bronze, x - 0.016, x + 0.016, -0.058, 0.049, 2.486, 4.616)


def cafe_doors(x, y, w):
    with at(x, y):
        box(steel, -w / 2 - 0.039, w / 2 + 0.039, 0.071, 0.442, 1.528, 5.34)
        for s in sides:
            with at(mx=s):
                box(glassB if s == 1 else glassC, 0.028, w / 2 - 0.019, -0.039, 0.153, 1.775, 4.689)
                for xx in [0.03, w / 2 - 0.036]:
                    box(bronze, xx - 0.043, xx + 0.043, -0.228, 0.115, 1.576, 4.692)
                    box(gold, xx - 0.012, xx + 0.012, -0.239, -0.157, 1.864, 4.488)
                for zz in [1.771, 2.428, 4.592]:
                    box(bronze, 0.032, w / 2 - 0.021, -0.206, 0.085, zz - 0.047, zz + 0.057)
                box(steel, 0.037, w / 2 - 0.037, -0.184, 0.121, 1.584, 1.765)
                rod(gold, (0.168, -0.339, 2.557), (0.168, -0.339, 3.437), 0.028)
                for zz in [2.61, 3.39]:
                    rod(gold, (0.168, -0.339, zz), (0.168, 0.035, zz), 0.024)
        for side in [-w / 2, w / 2]:
            box(whiteB, side - 0.092, side + 0.096, -0.242, 0.192, 1.555, 5.131)
        box(white, -w / 2 - 0.077, w / 2 + 0.075, -0.245, 0.15, 4.63, 4.786)
        box(glassA, -w / 2, w / 2, -0.014, 0.083, 4.78, 5.183)
        box(bronze, -w / 2, w / 2, -0.311, 0.12, 1.563, 1.617)


# Central door sits behind the bowed pilasters at a short landing.
for j, (a, b) in enumerate(pairs(angles)):
    if j in [23, 24]:
        continue
    if j < 4 or j > 43:
        with bay(a, b, 0.401) as w:
            box(whiteB, -w * 0.522, w * 0.522, -0.013, 0.752, 1.712, 5.621)
            box(steel, -w * 0.441, w * 0.441, -0.052, 0.194, 2.175, 4.947)
            for z in seq(2.243, 4.867, 16):
                profile(
                    silver,
                    [(-0.17, z - 0.05), (0.055, z + 0.022), (0.055, z + 0.078), (-0.17, z + 0.016)],
                    -w * 0.462,
                    w * 0.462,
                )
    else:
        cafe_glass(a, b, j)
with bay(angles[23], angles[25], 0.421) as w:
    cafe_doors(0, 0, w)
    # small roof lip over the center bay
    box(steel, -1.755, 1.755, -0.993, 0.373, 5.086, 5.201)
    box(gold, -1.782, 1.782, -1.037, 0.393, 5.201, 5.243)
    for x in [-1.49, 1.49]:
        beam(bronze, (x, -0.916, 5.147), (x, -0.183, 5.883), 0.046, 0.067)

group("04   Lakefront basket • balustrade, brise-soleil and landing")
for i, t in enumerate(angles):
    if i == 24:
        continue
    bent_post(t, 7.514, True)
    with fin(t):
        box(white, -0.047, 0.047, -0.151, 0.486, 2.191, 2.327)
        box(white, -0.054, 0.054, -0.142, 0.361, 5.297, 5.468)
        box(silver, -0.068, 0.068, -0.16, 0.198, 6.209, 6.447)
        if i % 2 == 0:
            box(whiteB, -0.06, 0.06, -0.151, 0.207, 7.378, 7.498)
arc_tube(pearl, -half + 0.014, half - 0.014, -0.091, 7.509, 0.088, 108)
for z in [6.58, 6.762, 6.944, 7.126, 7.308]:
    arc_band(
        silver,
        -half + 0.016,
        half - 0.016,
        [(-0.075, z - 0.012), (-0.047, z - 0.012), (-0.047, z + 0.012), (-0.075, z + 0.012)],
        100,
    )
# Shallow rectangular lake landing, no street furniture or signage.
box(stone, -2.29, 2.29, -14.613, -10.63, 0.746, 1.283)
box(whiteB, -2.411, 2.411, -14.714, -10.787, 1.223, 1.501)
for s in sides:
    col(stone, 1.841 * s, -13.969, 0, 0.846, 0.267)
    box(whiteB, 2.439 * s - 0.061, 2.439 * s + 0.061, -14.688, -11.644, 1.391, 1.578)
    for y in seq(-14.584, -11.875, 3):
        col(bronze, s * 2.339, y, 1.53, 2.451, 0.036, 8)
    for h in [1.729, 1.947, 2.184, 2.432]:
        rod(silver, (s * 2.339, -14.589, h), (s * 2.339, -11.82, h), 0.019 if h < 2.35 else 0.048, 8)
for i, (x0, x1) in enumerate(pairs(seq(-2.359, 2.359, 24))):
    box(
        [deck2, deck0, deck4, deck3, deck1, deck0][i % 6],
        x0 + 0.004,
        x1 - 0.004,
        -14.694,
        -11.241,
        1.487,
        1.58,
    )

# Proscenium. The central acoustic screen, its return bracing, and both
# door recesses are part of the building. No lighting fixtures or loose props.
group("05   Proscenium • acoustic screen, shutter pockets and door recesses")


def stage_door(x):
    with at(x, -0.614, 1.566):
        a = 1.179
        box(rubber, -a, a, 0.064, 0.376, 0.006, 2.856)
        for s in sides:
            with at(mx=s):
                box(door, 0.019, a - 0.062, 0.01, 0.152, 0.068, 2.715)
                box(hardwood, 0.037, a - 0.076, -0.019, 0.095, 0.079, 0.296)
                box(rubber, 0.039, a - 0.084, -0.028, 0.07, 0.307, 0.334)
                box(bronze, 0.066, 0.122, -0.053, 0.062, 0.951, 1.389)
                rod(gold, (0.117, -0.116, 1.29), (0.382, -0.116, 1.29), 0.018, 6)
                rod(bronze, (0.117, -0.116, 1.29), (0.117, 0.026, 1.29), 0.022, 6)
                box(steel, a - 0.073, a + 0.064, -0.028, 0.356, 0.009, 2.776)
                for zz in [0.416, 2.381]:
                    col(steel, a - 0.088, 0.003, zz - 0.082, zz + 0.088, 0.021, 8)
        box(steel, -a - 0.077, a + 0.077, -0.036, 0.359, 2.714, 2.866)
        box(silver, -a - 0.079, a + 0.079, -0.225, 0.427, -0.024, 0.023)
        box(white, -a - 0.217, a + 0.217, -0.296, 0.377, 2.886, 3.018)


def acoustic_field(x):
    with at(x, -0.647):
        # integrated louver box, flush with the concrete return
        box(steel, -0.862, 0.861, -0.276, 0.251, 1.842, 6.057)
        box(black, -0.82, 0.82, -0.327, -0.244, 1.878, 6.013)
        for xx in [-0.838, 0.838]:
            box(rubber, xx - 0.041, xx + 0.041, -0.368, 0.014, 1.846, 6.038)
        for h in seq(2.011, 5.927, 24):
            profile(
                rubber,
                [(-0.381, h - 0.043), (-0.26, h + 0.032), (-0.26, h + 0.097), (-0.381, h + 0.013)],
                -0.803,
                0.803,
            )
        for h in [2.942, 3.949, 4.957]:
            box(black, -0.814, 0.814, -0.412, -0.321, h - 0.033, h + 0.048)


def screen():
    # A full-depth steel housing projects over the central wall.
    box(whiteB, -5.591, 5.591, -1.342, 0.142, 2.863, 9.519)
    box(steel, -5.463, 5.463, -1.371, -0.845, 2.982, 9.421)
    box(felt, -5.291, 5.291, -1.423, -1.14, 3.147, 9.249)
    for s in sides:
        with at(mx=s):
            box(white, 5.39, 5.667, -1.683, 0.176, 2.793, 9.608)
            box(silver, 5.344, 5.407, -1.569, -1.13, 3.004, 9.398)
            box(bevel, 5.268, 5.351, -1.455, -1.032, 3.111, 9.276)
            box(concrete, 5.409, 5.674, -0.931, 0.205, 1.531, 2.867)
            box(white, 5.352, 5.718, -0.999, 0.223, 1.542, 1.753)
            box(whiteB, 5.336, 5.515, 0.122, 1.426, 6.378, 6.597)
            beam(silver, (5.446, 0.205, 8.742), (5.446, 1.358, 6.471), 0.096, 0.112)
    for z in [2.919, 9.478]:
        box(white, -5.673, 5.673, -1.695, 0.161, z - 0.146, z + 0.146)
        box(pearl, -5.702, 5.702, -1.721, -1.512, z - 0.029, z + 0.129)
    box(silver, -5.359, 5.359, -1.554, -1.103, 3.068, 3.153)
    box(silver, -5.359, 5.359, -1.554, -1.103, 9.273, 9.352)
    # separate light back of the screen, visible over the cafe parapet
    for a, b in pairs(seq(-5.482, 5.482, 6)):
        box(white, a + 0.011, b - 0.011, 0.079, 0.215, 6.344, 9.485)
    for x in seq(-5.472, 5.472, 6):
        box(silver, x - 0.016, x + 0.016, 0.205, 0.237, 6.382, 9.478)


with at(my=-1):
    box(whiteB, -5.662, 5.662, -0.575, 0.326, 1.536, 6.399)
    box(white, -5.602, 5.602, -0.622, -0.399, 1.677, 3.011)
    box(concrete, -5.617, 5.617, -0.668, -0.394, 1.544, 1.727)
    screen()
    for s in sides:
        with at(mx=s):
            # door portals and a curved wing containing the return stairs
            box(white, 5.654, 6.342, -0.761, 0.274, 1.565, 6.334)
            box(white, 8.754, 14.097, -0.739, 0.325, 1.558, 6.341)
            box(white, 6.329, 8.768, -0.765, 0.297, 4.423, 6.341)
            box(whiteB, 5.616, 14.235, -0.821, 0.346, 6.231, 6.421)
            box(whiteB, 8.722, 14.065, -0.811, 0.075, 1.557, 1.728)
            box(concrete, 8.763, 13.871, -0.75, -0.527, 4.575, 4.615)
            stage_door(7.553)
            acoustic_field(11.949)
            # chamfered white end flanks
            prism(
                white,
                [
                    (13.221, -0.759),
                    (13.364, -1.432),
                    (13.839, -1.978),
                    (15.121, -1.947),
                    (15.526, -1.56),
                    (15.658, 0.44),
                    (14.242, 0.949),
                    (13.226, 0.406),
                ],
                1.55,
                6.466,
            )
            prism(
                whiteB,
                [
                    (13.177, -0.769),
                    (13.288, -1.476),
                    (13.807, -2.044),
                    (15.162, -2.018),
                    (15.59, -1.602),
                    (15.714, 0.453),
                    (14.242, 0.961),
                    (13.191, 0.419),
                ],
                1.55,
                1.747,
            )
            box(whiteB, 13.345, 15.549, -1.35, 0.662, 6.266, 6.638)
            # stairwell clerestory
            box(white, 12.181, 14.423, -0.293, 2.34, 6.382, 7.726)
            box(whiteB, 12.127, 14.474, -0.364, 2.409, 7.724, 7.871)
            for y, f in [(-0.304, 1), (2.355, -1)]:
                with at(0, y, my=f):
                    box(glass, 12.364, 14.219, -0.032, 0.148, 6.542, 7.538)
                    for x in seq(12.352, 14.236, 3):
                        box(whiteB, x - 0.032, x + 0.032, -0.094, 0.083, 6.478, 7.582)
                    box(pearl, 12.318, 14.267, -0.127, 0.069, 7.015, 7.084)

# A small section of the roof terrace above the stage wall is guarded.
for s in sides:
    with at(mx=s):
        for x in seq(5.674, 12.138, 6):
            col(silver, x, -0.074, 6.412, 7.436, 0.029, 7)
        for z in [6.665, 6.913, 7.161, 7.431]:
            rod(white, (5.617, -0.074, z), (12.207, -0.074, z), 0.028 if z < 7.4 else 0.047)

# ARCH SHELL
# u is longitude along the span. theta rotates each arch about the common
# spring line. The bearings are shared. A clipped skin leaves both fans open.
RA = 18.71
RB = 14.102
spring = 0.586
thetaMax = math.asin(9.421 / RB)
U = 13 * pi / 34
thetaList = seq(-thetaMax, thetaMax, 6)
uList = seq(-U, U, 13)


def shell(u, t, offset=0):
    s, c = sin(u), cos(u)
    r = hypot(s / RA, c / RB)
    return (
        (RA + offset / (RA * r)) * s,
        (RB + offset / (RB * r)) * c * sin(t),
        spring + (RB + offset / (RB * r)) * c * cos(t),
    )


def ceiling(x, y, offset=0):
    return spring + sqrt(max(0, ((RB + offset) ** 2) * (1 - (x / (RA + offset)) ** 2) - y * y))


def line_u(t, a, b, offset=0, N=68):
    return [shell(u, t, offset) for u in seq(a, b, N)]


def line_t(u, a, b, offset=0, N=36):
    return [shell(u, t, offset) for t in seq(a, b, N)]


group("06   Reinforced concrete shoes • steel hinge assemblies")
for s in sides:
    with at(mx=s):
        frustum(
            concrete,
            RA,
            0,
            [(0, 1.276, 1.549), (0.264, 1.276, 1.549), (0.367, 1.153, 1.431), (0.437, 1.153, 1.431)],
        )
        block(steel, RA, 0, 0.477, 1.054, 1.335, 0.089)
        block(bronze, RA, 0, 0.551, 0.881, 1.119, 0.092)
        for f in sides:
            x = RA + 0.428 * f
            for y in [-0.494, -0.154, 0.154, 0.494]:
                spindle(
                    silver,
                    x,
                    y,
                    [(0.51, 0.047), (0.543, 0.047), (0.554, 0.034), (0.587, 0.034)],
                    6,
                    smooth=False,
                )
            x = RA + 0.302 * f
            box(steel, x - 0.064, x + 0.067, -0.409, 0.409, 0.557, 0.899)
            rod(copper, (x - 0.067, 0, 0.887), (x + 0.069, 0, 0.887), 0.394, 16)
        rod(steel, (RA - 0.44, 0, 0.877), (RA + 0.44, 0, 0.877), 0.197, 14)
        rod(silver, (RA - 0.474, 0, 0.877), (RA + 0.468, 0, 0.877), 0.117, 8)

group("07   Curved envelope • folded roof and light inner lining")


# A finite watertight shell with a different finish on its interior. The
# outside is divided subtly at the transverse purlins like the photos at dusk.
def envelope():
    nu, nt = 13 * 5, 6 * 5
    A = (nu + 1) * (nt + 1)
    us = seq(-U, U, nu)
    ts = seq(-thetaMax, thetaMax, nt)
    pos = [shell(u, t, d) for d in [-0.076, -0.188] for t in ts for u in us]
    fs = []
    m = []
    idx = lambda i, j: i + (nu + 1) * j
    for i in range(nu):
        for j in range(nt):
            k = idx(i, j)
            f = (k, k + 1, k + nu + 2, k + nu + 1)
            fs.extend([f, tuple(a + A for a in f[::-1])])
            a = i // 5
            b = j // 5
            m.extend(
                [
                    (skin, skinB, skin, skin, skinB, skin, skin)[(a * 2 + b) % 7],
                    panel if (a + b) % 4 else panelB,
                ]
            )
    outer = (
        [idx(i, 0) for i in range(nu)]
        + [idx(nu, j) for j in range(nt)]
        + [idx(i, nt) for i in range(nu, 0, -1)]
        + [idx(0, j) for j in range(nt, 0, -1)]
    )
    k = len(fs)
    fs.extend((b, a, a + A, b + A) for a, b in cyclepairs(outer))
    m.extend([archB] * len(outer))
    batch = add_solid(skin, pos, fs, range(k))
    batch.m[-len(fs) :] = [batch.slot.setdefault(tint, len(batch.slot)) for tint in m]


envelope()
# The transverse framing is proud of the membrane on both surfaces.
for i, u in enumerate(uList):
    side = i == 0 or i == len(uList) - 1
    p = line_t(u, -thetaMax, thetaMax, 0.006, 24)
    bar(archB, p, 0.315 if side else 0.29, 0.2, up=(sin(u), 0, cos(u)))
    p = line_t(u, -thetaMax, thetaMax, -0.251, 24)
    bar(steel, p, 0.229 if side else 0.157, 0.167, up=(sin(u), 0, cos(u)))
    p = line_t(u, -thetaMax, thetaMax, -0.344, 24)
    bar(silver if side else truss, p, 0.147 if side else 0.098, 0.042, up=(sin(u), 0, cos(u)))

group("08   Seven radial bows • main chords, soffit rails, open end fans")
for i, t in enumerate(thetaList):
    outer = i in [0, len(thetaList) - 1]
    primary = i == 3 or outer
    # A bronzed bearing transitions to the carmine steel arch at the membrane.
    for s in sides:
        with at(mx=s):
            p = line_u(t, U - 0.014, half, -0.014, 16)
            pipe(copper if t < 0 else archB, p, 0.169 if primary else 0.141, 10)
            pipe(
                bronze if t < 0 else archred,
                line_u(t, U + 0.008, U + 0.072, -0.017, 4),
                0.182 if primary else 0.154,
                10,
            )
            pipe(steel, line_u(t, half - 0.043, half, -0.014, 3), 0.179 if primary else 0.157, 10)
    pipe(
        archred if primary else archC,
        line_u(t, -U - 0.024, U + 0.024, 0.034, 78),
        0.163 if primary else 0.131,
        10,
    )
    pipe(archA, line_u(t, -U, U, 0.169 if primary else 0.136, 78), 0.064 if primary else 0.049, 7)
    pipe(
        silver if primary else steel,
        line_u(t, -U - 0.014, U + 0.014, -0.231, 65),
        0.139 if primary else 0.116,
        9,
    )
    if outer:
        # Exposed dark inner lip outlines the wide opening.
        pipe(steel, line_u(t, -U, U, -0.354, 65), 0.056, 7)
    for u in uList:
        a, b = shell(u, t, -0.304), shell(u, t, 0.062)
        rod(steel, a, b, 0.081, 6)

group("09   Horizontal roof louvres • six graduated flights")


# Thin folded red slats fan closer together toward each springing. Their
# width and separation scale with the local radius so there is no overlap.
def lath(t, delta, material):
    us = seq(-U, U, 13 * 4)
    # sections traverse theta then outward, so theta cross normal follows u
    sections = []
    for u in us:
        d = min(0.061, (0.031 + 0.029 * cos(u)))
        sections.append(
            [
                shell(u, t - delta, 0.007),
                shell(u, t + delta, 0.007),
                shell(u, t + delta, d),
                shell(u, t - delta, d),
            ]
        )
    loft(material, sections, smooth=True)


for j, (a, b) in enumerate(pairs(thetaList)):
    step = (b - a) / 12
    for k in range(1, 12):
        lath(a + k * step, step * 0.231, [archC, archred, archC, archD, archC, archC][(k + 2 * j) % 6])

# Integrated service trusses. The hanging clevises follow the actual ceiling,
# not a flat plane, so that both end stays and central suspension meet the ribs.
group("10   Stage roof • triangulated service trusses and hangers")


def box_truss(y, z, w, n):
    h = 0.219
    for f in sides:
        for s in sides:
            rod(truss, (-w / 2, y + f * h, z + s * h), (w / 2, y + f * h, z + s * h), 0.039, 7)
    xs = seq(-w / 2, w / 2, n)
    for i, x in enumerate(xs):
        for f in sides:
            rod(steel, (x, y + f * h, z - h), (x, y + f * h, z + h), 0.023, 6)
            rod(steel, (x, y - h, z + f * h), (x, y + h, z + f * h), 0.022, 6)
    for i, (a, b) in enumerate(pairs(xs)):
        g = 1 if i % 2 else -1
        for f in sides:
            rod(truss, (a, y + f * h, z - g * h), (b, y + f * h, z + g * h), 0.021, 6)
        rod(truss, (a, y - h * g, z - h - 0.005), (b, y + h * g, z - h - 0.005), 0.021, 6)
    for k in [1, n // 4, n // 2, n - n // 4, n - 1]:
        x = xs[k]
        roof = ceiling(x, y, -0.197)
        if roof < z + h + 0.19:
            continue
        rod(steel, (x, y, z + h), (x, y, roof + 0.035), 0.027, 7)
        col(silver, x, y, z + h, z + h + 0.191, 0.052, 7)
        block(steel, x, y, roof - 0.084, 0.209, 0.266, 0.216)
        for f in sides:
            rod(truss, (x, y, z + h + 0.16), (x, y + f * h, z + h), 0.028, 7)


box_truss(1.689, 10.37, 21.016, 24)
box_truss(5.716, 9.57, 19.664, 22)
for x in [-8.93, -4.45, 0, 4.45, 8.93]:
    for s in sides:
        rod(steel, (x, 1.681, 10.363 + s * 0.217), (x, 5.728, 9.578 + s * 0.217), 0.033, 7)
    for k in range(6):
        t = k / 6
        s = -1 if k % 2 else 1
        rod(
            truss,
            (x, mix(1.69, 5.716, t), mix(10.37, 9.57, t) + s * 0.213),
            (x, mix(1.69, 5.716, t + 1 / 6), mix(10.37, 9.57, t + 1 / 6) - s * 0.213),
            0.017,
            6,
        )

# From the end elevation: the lake basket folds inward and meets the
# upper balustrade. The stage rig has curved line arrays, each carried
# by two shackles over the front service truss.
group("11   Turned canopy returns and flying arrays")
for i, t in enumerate(angles):
    if i == 24 or abs(t) < 0.76 or abs(t) > 1.34:
        continue
    with fin(t):
        bar(
            pearl,
            [(0, -0.106, 7.46)]
            + [(0, 0.574 - 0.68 * cos(a), 7.46 + 0.68 * sin(a)) for a in seq(0, half, 8)[1:]]
            + [(0, 1.23, 8.14)],
            0.081,
            0.126,
            up=(0, 1, 0),
        )
arc_band(pearl, -1.344, -0.741, [(0.473, 8.028), (1.324, 8.03), (1.282, 8.189), (0.465, 8.18)], 32)
arc_band(pearl, 0.741, 1.344, [(0.473, 8.028), (1.324, 8.03), (1.282, 8.189), (0.465, 8.18)], 32)
for s in sides:
    with at(mx=s):
        x = 7.43
        for dx in (-0.29, 0.29):
            rod(steel, (x + dx, 5.503, 9.35), (x + dx, 5.68, 8.936), 0.025)
            rod(steel, (x + dx, 5.931, 9.35), (x + dx, 5.68, 8.936), 0.025)
        block(steel, x, 5.695, 8.93, 0.83, 0.58, 0.093)
        for j in range(5):
            y = 5.69 - 0.019 * j * j
            z = 8.736 - 0.314 * j
            block(black, x, y, z, 0.794, 0.536, 0.316)
            block(rubber, x, y + 0.263, z, 0.734, 0.059, 0.269)
            for dx in [-0.26, 0, 0.26]:
                disk(steel, x + dx, y + 0.292, z, 0.089, 0.018, 12)
                disk(black, x + dx, y + 0.307, z, 0.070, 0.019, 12)
for x in seq(-6.1, 6.1, 6):
    rod(steel, (x, 5.935, 9.355), (x, 5.935, 8.991), 0.032)
    rod(black, (x, 5.741, 8.92), (x, 6.089, 8.777), 0.164, 12)
    rod(gold, (x, 6.077, 8.784), (x, 6.115, 8.766), 0.123, 12)

# Keep the seven rows of the outdoor audience with the pavilion when its
# coarse counterpart is hidden. There are two banks and a central aisle.
group("12   Amphitheatre • divided seating")
for j in range(7):
    R = 20.8 + j * 1.88
    for s in sides:
        for k in range(15):
            a = s * (0.092 + k * 0.069)
            with at(R * sin(a), R * cos(a), rot=-a):
                length = 0.0658 * R
                z = 0.31 + j * 0.012
                block(concrete, 0, 0, z / 2, length - 0.08, 0.544, z)
                block(whiteB, 0, 0, z + 0.049, length, 0.69, 0.098)
                for i in range(3):
                    block(
                        deck2 if (i + j) % 2 == 0 else deck4,
                        0,
                        (i - 1) * 0.204,
                        z + 0.119,
                        length - 0.021,
                        0.191,
                        0.05,
                    )
