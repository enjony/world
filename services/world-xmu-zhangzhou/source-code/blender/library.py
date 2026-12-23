"""The main library. Elevation measured from the shared front and rear photographs.
Roof heights include the pierced crest. The side courts are built separately.
"""

views = {
    "front": ((0, -102, 8), (0, 6, 25.4), 52, 900, 760),
    "rear": ((63, 111, 45), (0, 9.75, 24), 52, 900, 754),
    "side": ((92, -14, 24), (0, 9, 23), 49, 800, 800),
    "edge": ((62, -65, 9), (0, 6, 24), 43, 900, 780),
    "top": ((38, -49, 64), (2, 9, 38), 56, 900, 570),
    "entry": ((8, -20, 5), (0, 0, 6), 38, 900, 660),
    "detail": ((24, -25, 28), (14, 1, 26), 42, 900, 710),
    "ridge": ((39, -12, 48), (10, 8, 42), 45, 900, 700),
    "ortho": ((0, -85, 25.8), (0, 9.75, 25.8), -72, 900, 752),
    "plan": ((0, 9, 103), (0, 9.75, 0), -75, 900, 450),
}
# Off-white granite, flamed stone, dark aluminium and warm hardwood.
wall = mat("Porcelain granite", "ede9e0")
wallB = mat("Limestone return", "dfdcd5")
wallC = mat("Ashlar", "e8e5dd")
cream = mat("Cream band", "f4ecdf")
reveal = mat("Recessed mortar", "bdb9b1")
soffit = mat("Recessed plaster", "aca8a0")
stone = mat("Basalt trim", "9499a0")
grey = mat("Pale granite", "bbb9b1")
paver = mat("Salt and pepper stone", "b3aba0")
flamed = mat("Flamed blocks", "c7bcb0")
charcoal = mat("Honed base", "55565a")
shadow = mat("Deep shadow", "22242a")
window = mat("Glazing • blue grey", "4a5f6a", 0.29)
windowB = mat("Glazing • slate", "394e5b", 0.26)
windowC = mat("Glazing • veiled", "68787a", 0.31)
windowD = mat("Glazing • tinted", "263440", 0.28)
frameM = mat("Graphite frame", "252d35", 0.42, 0.18)
pewter = mat("Pewter mullion", "849198", 0.39, 0.21)
inox = mat("Silver edge", "bdc5c4", 0.4, 0.25)
bronze = mat("Bronze relief", "967141", 0.49, 0.37)
gold = mat("Brushed brass edge", "d9b374", 0.44, 0.4)
iron = mat("Bronzed grille", "4e3b31")
warm = mat("Vestibule glass", "705941", 0.34)
red = mat("Ochre aperture", "c84b26")
redDark = mat("Vermilion beams", "854033")
redWood = mat("Gilded cedar", "a2614a")
pink = mat("Painted rafters", "c28c77")
bistre = mat("Deep eaves", "49282a")
tile = mat("Terracotta tiles", "c95731")
tileA = mat("Fired clay rolls", "d9693b")
tileB = mat("Weathered clay rolls", "bd4c2a")
tileC = mat("Sunlit clay rims", "e68652")
tileD = mat("Tile bed", "8d3926")
ridge = mat("Pale verge boards", "ecdfce")
slate = mat("Crest stone", "777577")
D = 19.5
M = D / 2
sides = (-1, 1)
# X center, width, façade setback, end of return, crown datum, plinth cap
towers = [
    (7.80, 8.10, 0.0, 3.92, 36.00, 6.93),
    (19.73, 5.94, 0.63, 4.04, 32.84, 6.03),
    (28.07, 5.82, 1.37, 5.30, 27.08, 5.88),
]


def fronts():
    return [(0, 1), (D, -1)]


def frontbox(m, x, w, front, depth, z, h):
    box(m, x - w / 2, x + w / 2, front, front + depth, z, z + h)


def surround(m, x0, x1, z0, z1, y, d, t=0.07):
    box(m, x0 - t, x0, y, y + d, z0 - t, z1 + t)
    box(m, x1, x1 + t, y, y + d, z0 - t, z1 + t)
    box(m, x0, x1, y, y + d, z0 - t, z0)
    box(m, x0, x1, y, y + d, z1, z1 + t)


def pane(x0, x1, z0, z1, y, n, transoms=(), metal=frameM, glasses=None, t=0.073, depth=0.11):
    # Individual panes lie behind extruded glazing beads.
    glasses = glasses or (windowB, window, windowB, windowC, window, windowB)
    xs = seq(x0, x1, n)
    for i, (a, b) in enumerate(pairs(xs)):
        box(glasses[i % len(glasses)], a, b, y + 0.031, y + 0.139, z0, z1)
    for i, x in enumerate(xs):
        box(metal, x - t / 2, x + t / 2, y - depth * 0.55, y + 0.084, z0 - 0.016, z1 + 0.016)
    for z in [z0, *transoms, z1]:
        box(metal, x0 - t * 0.51, x1 + t * 0.51, y - depth * 0.70, y + 0.056, z - t / 2, z + t / 2)


def metal_rail(x0, x1, y, z, spacing=1.48, h=0.96, thin=False):
    n = max(1, round((x1 - x0) / spacing))
    for x in seq(x0 + 0.038, x1 - 0.038, n):
        box(pewter, x - 0.025, x + 0.025, y - 0.024, y + 0.024, z - 0.03, z + h)
    for k in [0.24, 0.56] if thin else [0.17, 0.35, 0.53, 0.71]:
        box(pewter, x0, x1, y - 0.019, y + 0.019, z + h * k - 0.014, z + h * k + 0.014)
    rod(inox, (x0 - 0.018, y, z + h), (x1 + 0.018, y, z + h), 0.039, 8)


def pair_door(x, y, z, w, h):
    # paired bronze-clad doors, deep jamb and threshold
    box(shadow, x - w * 0.5 - 0.1, x + w * 0.5 + 0.1, y + 0.11, y + 0.31, z, z + h + 0.15)
    for s in sides:
        with at(x, y, z, mx=s):
            box(warm, 0.066, w * 0.5 - 0.065, 0.025, 0.108, 0.27, h - 0.20)
            box(iron, 0.016, w * 0.5 - 0.026, -0.024, 0.102, 0, 0.27)
            box(iron, 0.014, w * 0.5 - 0.028, -0.024, 0.101, h - 0.20, h)
            for a in [0.06, w * 0.5 - 0.07]:
                box(iron, a - 0.054, a + 0.054, -0.061, 0.07, 0.032, h - 0.055)
            for a in [0.33, h - 0.27, 1.15]:
                box(bronze, 0.06, w * 0.5 - 0.078, -0.041, 0.049, a - 0.018, a + 0.018)
            rod(gold, (0.187, -0.147, 0.91), (0.187, -0.147, 1.62), 0.023)
            for ht in [1.0, 1.54]:
                rod(bronze, (0.187, -0.14, ht), (0.187, 0.04, ht), 0.019)
    surround(iron, x - w / 2, x + w / 2, z - 0.035, z + h, y - 0.042, 0.27, 0.082)
    box(bronze, x - w / 2 - 0.06, x + w / 2 + 0.06, y - 0.29, y + 0.09, z - 0.03, z + 0.013)


# Stone foundation and projecting entrance stairs.
group("01   Granite socle • terraces and stair flights")
box(charcoal, -30.74, 30.74, 1.152, D - 1.152, -1.72, 0.40)
box(paver, -30.83, 30.83, 0.99, D - 0.99, 0.40, 1.12)
box(grey, -30.91, 30.91, 0.88, D - 0.88, 1.12, 1.24)
box(flamed, -30.95, 30.95, 0.80, D - 0.80, 1.24, 1.34)


def flight(x, w, start, run, rise, n, add_rails=False):
    # The extended upper landing is separate from the nosing.
    for i in range(n):
        a = start - run + i * run / n
        b = start - run + (i + 1) * run / n
        h = (i + 1) * rise / n
        box(paver, x - w / 2, x + w / 2, a, b, 0, h - 0.039)
        box(flamed, x - w / 2 - 0.008, x + w / 2 + 0.008, a - 0.032, b, h - 0.039, h)
    for s in sides:
        with at(x, start, mx=s):
            xa = w / 2 + 0.015
            profile(
                stone,
                [(-run - 0.10, 0), (0.08, 0), (0.08, rise + 0.17), (-run - 0.10, 0.23)],
                xa,
                xa + 0.32,
            )
            beam(grey, (xa + 0.16, -run - 0.13, 0.275), (xa + 0.16, 0.12, rise + 0.235), 0.37, 0.11)
            if add_rails:
                for t in seq(0, 1, 3):
                    h = 0.29 + (rise - 0.04) * t
                    col(inox, xa + 0.16, -run * (1 - t), h, h + 0.84, 0.032, 8)
                for dh, r in [(0.71, 0.019), (1.13, 0.038)]:
                    rod(inox, (xa + 0.16, -run - 0.09, dh - 0.03), (xa + 0.16, 0.09, rise + dh - 0.01), r)


for y, f in fronts():
    if f == 1:
        continue
    with at(0, y, my=f):
        box(charcoal, -22.47, 22.47, -0.46, 1.31, -1.72, 0.06)
        box(stone, -22.78, 22.78, -0.533, 1.152, 0, 0.46)
        box(paver, -22.82, 22.82, -0.61, 1.13, 0.46, 1.11)
        box(grey, -22.91, 22.91, -0.68, 1.1, 1.11, 1.23)
        box(flamed, -22.94, 22.94, -0.74, 0.8, 1.23, 1.34)
        box(charcoal, -11.872, 11.872, -1.42, -0.533, 0, 0.37)
        box(grey, -12.08, 12.08, -1.48, -0.60, 0.37, 1.19)
        box(flamed, -12.12, 12.12, -1.55, -0.74, 1.19, 1.34)
        with at(z=-1.72):
            flight(0, 7.65, -1.55, 5.72, 3.06, 18, True)
        for s in sides:
            with at(mx=s):
                with at(z=-1.72):
                    flight(14.33, 4.22, -0.74, 5.26, 3.06, 18)
                metal_rail(4.23, 11.52, -1.41, 1.34)
                metal_rail(17.14, 22.42, -0.56, 1.34)
# Projecting plinth, eighteen broad treads and the fan-shaped parterre.
# Keep each top exactly at the walking altitude used by survey.ts.
with at(z=-1.72):
    box(paver, -33, 33, -15.10, 0.80, 0, 3.021)
    box(flamed, -33, 33, -15.10, 0.80, 3.021, 3.06)
    for k in range(18):
        y = -25.9 + 0.6 * k
        z = (k + 1) * 0.17
        width = min(78, 63 + 1.4 * (-y - 0.3 - 15))
        box(grey, -width / 2, width / 2, y, y + 0.618, 0, z - 0.047)
        box(
            flamed if k % 2 else paver,
            -width / 2 - 0.019,
            width / 2 + 0.019,
            y - 0.029,
            y + 0.60,
            z - 0.059,
            z,
        )
    for sign in sides:
        with at(mx=sign):
            box(grey, 33, 38.51, -15.1, -1.14, 0, 2.74)
            box(wallB, 33, 38.63, -15.19, -1.04, 2.74, 2.88)
            for x in (16, 20.75, 25.5, 30.25):
                box(stone, x - 1.63, x + 1.63, -21.48, -14.98, 0, 3.025)
                box(wall, x - 1.68, x + 1.68, -21.52, -15.04, 3.025, 3.175)
                box(
                    mat("Clipped evergreen", "556d39"), x - 1.504, x + 1.504, -21.326, -15.271, 3.175, 3.626
                )
            for i in range(6):
                x = 5.04 + i * 4.70
                box(grey, x - 0.053, x + 0.053, -15.10, 0.42, 3.06, 3.071)
# Opaque occupied volume behind the deep returns
box(soffit, -28.65, 28.65, 4.27, D - 4.27, 1.333, 25.85)
box(soffit, -25.75, 25.75, 4.31, D - 4.31, 25.85, 28.80)
box(shadow, -19.9, 19.9, 4.44, D - 4.44, 28.80, 32.35)
box(shadow, -11.1, 11.1, 4.53, D - 4.53, 32.35, 36.70)


# A square fired clay grille with a deeply cut quatrefoil.
def quatrefoil(z):
    n = 64
    outer = []
    inner = []
    for t in seq(0, tau, n)[:-1]:
        # four circular arcs, radial transition at each diagonal
        a, b = cos(t), sin(t)
        q = max(abs(a), abs(b))
        edge = 0.955 / q
        r = 0.356 * q + sqrt(0.412**2 - 0.356**2 * (1 - q * q))
        outer.append((a * edge, z + b * edge * 0.78))
        inner.append((a * r, z + b * r * 0.8))
    for i, j in cyclepairs(list(range(n))):
        elev(red, [outer[i], outer[j], inner[j], inner[i]], -0.126, 0.093)
    box(shadow, -0.951, 0.951, 0.032, 0.19, z - 0.743, z + 0.743)
    pipe(cream, [(x, -0.139, h) for x, h in inner], 0.033, 7, True, (0, 1, 0))
    surround(redDark, -0.96, 0.96, z - 0.75, z + 0.75, -0.142, 0.241, 0.085)
    surround(cream, -1.05, 1.05, z - 0.84, z + 0.84, -0.098, 0.214, 0.078)
    # bronze lattice is recessed behind the stone lip
    for k in range(-2, 3):
        q = k * 0.19
        l = 0.41 if k else 0.61
        box(iron, q - 0.013, q + 0.013, -0.012, 0.055, z - l * 0.8, z + l * 0.8)
        box(iron, -l, l, -0.016, 0.057, z + q * 0.8 - 0.012, z + q * 0.8 + 0.012)


def tower_foot(i, w, d, base, front):
    # Granite plinth, coursed joints and separate columns at the sides of the recess.
    a = w / 2
    center = 2.13 if i == 0 else 1.94
    cap = base - 0.95
    box(charcoal, -a + 0.12, a - 0.12, 0.55, d + 0.23, 1.31, cap + 0.09)
    # Granite blocks turn the corners around all exposed lower returns.
    for sign in sides:
        with at(mx=sign):
            box(paver, a - 0.245, a - 0.017, 1.06, d + 0.043, 1.342, cap + 0.012)
            for k, (l, h) in enumerate(pairs(seq(1.366, cap, 10))):
                box(flamed if k % 2 else grey, a - 0.11, a + 0.014, 1.072, d + 0.033, l + 0.012, h - 0.012)
    box(shadow, -a + 0.10, a - 0.10, 0.46, 0.72, 1.35, cap)
    box(soffit, -center + 0.01, center - 0.01, 0.08, 0.74, 1.34, cap)
    count = 11 if i == 0 else 9
    zs = seq(1.35, cap, count)
    for j, (l, h) in enumerate(pairs(zs)):
        u = -0.012 if j % 3 == 1 else 0.0
        if i == 0 and h > 2.28 and l < 4.20:
            for s in sides:
                with at(mx=s):
                    box(flamed if j % 2 == 0 else grey, 1.09, center, u, 0.39, l + 0.015, h - 0.015)
        else:
            box(flamed if j % 2 == 0 else grey, -center, center, u, 0.39, l + 0.015, h - 0.015)
    if i == 0:
        box(grey, -1.10, 1.10, 0.056, 0.281, 2.165, 4.63)
        quatrefoil(3.25)
    for s in sides:
        x = a - 0.62
        ww = 0.92 if i == 0 else 0.88
        frustum(
            wallB,
            x * s,
            0.44,
            [
                (1.32, ww + 0.14, 1.3),
                (1.63, ww + 0.14, 1.3),
                (1.72, ww, 1.13),
                (cap - 0.23, ww, 1.13),
                (cap - 0.11, ww + 0.13, 1.26),
                (cap + 0.04, ww + 0.13, 1.26),
            ],
        )
        for k in range(-2, 3):
            box(
                reveal,
                x * s + k * 0.128 - 0.011,
                x * s + k * 0.128 + 0.011,
                -0.138,
                -0.082,
                1.77,
                cap - 0.35,
            )
    box(stone, -a - 0.048, a + 0.048, -0.18, d + 0.12, cap, base - 0.30)
    box(grey, -a - 0.09, a + 0.09, -0.216, d + 0.15, cap + 0.08, base - 0.33)
    frustum(
        stone,
        0,
        d / 2 - 0.04,
        [
            (base - 0.30, w + 0.22, d + 0.43),
            (base - 0.18, w + 0.50, d + 0.70),
            (base - 0.085, w + 0.50, d + 0.70),
        ],
    )
    box(grey, -a - 0.19, a + 0.19, -0.294, d + 0.255, base - 0.085, base + 0.017)
    box(reveal, -a - 0.01, a + 0.01, -0.04, d, base + 0.017, base + 0.128)


def tower_slot(size, z):
    # Deep slit in the stone skin, continuous inner glass and narrow metal sill.
    if size == "twin":
        a = 0.82
        lo = z - 0.79
        hi = z + 0.79
        box(shadow, -a, a, 0.258, 0.381, lo - 0.017, hi + 0.017)
        for s in sides:
            with at(mx=s):
                box(windowD, 0.057, 0.773, 0.202, 0.313, lo + 0.045, hi - 0.045)
                box(frameM, 0.693, 0.772, 0.16, 0.259, lo + 0.025, hi - 0.025)
        box(wallB, -0.082, 0.082, 0.016, 0.287, lo - 0.011, hi + 0.012)
        box(stone, -a - 0.085, a + 0.085, -0.092, 0.254, lo - 0.05, lo + 0.05)
        surround(wallC, -a, a, lo + 0.009, hi - 0.009, -0.027, 0.19, 0.056)
        return a, lo, hi
    a = 1.86
    lo = z - 0.36
    hi = z + 0.36
    box(shadow, -a, a, 0.22, 0.361, lo, hi)
    pane(
        -a + 0.047,
        a - 0.047,
        lo + 0.047,
        hi - 0.047,
        0.152,
        5,
        metal=frameM,
        glasses=(windowD, windowB, windowD),
        t=0.046,
        depth=0.06,
    )
    for x in [-a + 0.62, a - 0.62]:
        box(wallB, x - 0.052, x + 0.052, 0.036, 0.23, lo, hi)
    box(stone, -a - 0.076, a + 0.076, -0.058, 0.225, lo - 0.052, lo + 0.026)
    box(wallC, -a - 0.071, a + 0.071, -0.081, 0.147, lo - 0.101, lo - 0.052)
    return a, lo, hi


def ashlar(x0, x1, z0, z1, y=0, ty=0, joints=True):
    # Each course steps back slightly at the mortar seam.
    if z1 - z0 < 0.005:
        return
    if joints and x1 - x0 > 4.0:
        mid = (x0 + x1) * 0.5
        spans = [(x0, mid - 0.01), (mid + 0.01, x1)]
    else:
        spans = [(x0, x1)]
    for xa, xb in spans:
        box((wall, wall, wallC, wall, wall, wall)[ty % 6], xa, xb, y, y + 0.343, z0, z1)


def tower(i):
    x, w, F, E, T, B = towers[i]
    d = E - F
    a = w / 2
    with at(x, F):
        tower_foot(i, w, d, B, F)
        # Offset inner solid closes all joints. A lower depth permits real corner lights.
        box(reveal, -a + 0.31, a - 0.31, 0.323, d + 0.35, B + 0.10, T - 0.48)
        smallz = [14.14, 17.39, 20.64, 23.89, 27.14, 30.39]
        twin = [33.57, 30.51, 24.68][i]
        openings = []
        if i == 0:
            for z in smallz:
                openings.append(tower_slot("slot", z))
        openings.append(tower_slot("twin", twin))
        cuts = []
        for j in range(13):
            z = 13.29 + 1.625 * j
            if z < T - 0.53:
                cuts.append(z)
        levels = sorted([B + 0.11, *cuts, T - 0.37])
        for j, (lo, hi) in enumerate(pairs(levels)):
            zl = lo + 0.018 if j else lo
            zh = hi - 0.018
            part = [(zl, zh)]
            for b, sl, sh in openings:
                if sl >= zh or sh <= zl:
                    continue
                # cut the opening within this course
                part = [(zl, min(zh, sl)), (max(zl, sh), zh)]
                for s in sides:
                    with at(mx=s):
                        ashlar(b, a, max(zl, sl), min(zh, sh), ty=j, joints=False)
            for l, h in part:
                ashlar(-a, a, l, h, ty=j)
        # side walls in the returns. The final two storeys have wide corner lights.
        for s in sides:
            with at(s * a, 0, rot=s * pi / 2, mx=s):
                edge = 0.343
                end = d + 0.135
                box(reveal, edge, end - 0.029, 0.222, 0.338, B + 0.11, T - 0.358)
                lights = [(twin - 0.79, twin + 0.79)]
                if i == 0:
                    lights.append((30.39 - 0.81, 30.39 + 0.81))
                if i == 2:
                    lights = [(24.68 - 0.79, 24.68 + 0.79)]
                for j, (lo, hi) in enumerate(pairs(levels)):
                    zl = lo + 0.017
                    zh = hi - 0.017
                    chunks = [(zl, zh)]
                    for sl, sh in lights:
                        if sl >= zh or sh <= zl:
                            continue
                        chunks = [(zl, min(zh, sl)), (max(zl, sh), zh)]
                        box(wall, edge, 1.21, 0, 0.245, max(zl, sl), min(zh, sh))
                        if i == 2:
                            box(wall, end - 0.52, end, 0, 0.245, max(zl, sl), min(zh, sh))
                    for l, h in chunks:
                        if h > l + 0.005:
                            box(wall if j % 6 != 2 else wallC, edge, end, 0, 0.245, l, h)
                for sl, sh in lights:
                    b = end - (0.54 if i == 2 else 0.015)
                    # deep return glass and painted stone mullion
                    pane(
                        1.24,
                        b,
                        sl + 0.031,
                        sh - 0.031,
                        0.092,
                        2,
                        metal=frameM,
                        glasses=(windowD, windowB),
                        t=0.05,
                        depth=0.055,
                    )
                    box(stone, 1.16, b + 0.04, -0.044, 0.219, sl - 0.048, sl + 0.029)
        box(stone, -a - 0.045, a + 0.045, -0.046, d + 0.176, T - 0.39, T - 0.231)
        box(grey, -a - 0.124, a + 0.124, -0.136, d + 0.226, T - 0.231, T - 0.049)
        box(cream, -a - 0.13, a + 0.13, -0.147, d + 0.23, T - 0.049, T + 0.016)
        box(soffit, -a + 0.16, a - 0.16, 0.154, d - 0.04, T + 0.016, T + 0.0175)
        # roof perimeter, recessed flat gutter
        for dx in [-a + 0.074, a - 0.074]:
            box(wallB, dx - 0.075, dx + 0.075, 0.122, d, T + 0.016, T + 0.235)
        for yy in [0.05, d + 0.071]:
            box(wallB, -a - 0.01, a + 0.01, yy - 0.071, yy + 0.071, T + 0.016, T + 0.235)
        for yy in [0.051, d + 0.073]:
            box(grey, -a - 0.058, a + 0.058, yy - 0.109, yy + 0.109, T + 0.235, T + 0.277)
        for dx in [-a + 0.074, a - 0.074]:
            box(grey, dx - 0.109, dx + 0.109, 0.151, d - 0.029, T + 0.221, T + 0.277)


for y, f in fronts():
    group("02   " + ("Gate" if f == 1 else "Courtyard") + " • masonry towers and pierced bases")
    with at(0, y, my=f):
        for s in sides:
            with at(mx=s):
                for i in range(3):
                    tower(i)


# Projecting granite portico with cast bronze rondel (no lettering).
def relief():
    z = 10.66
    box(stone, -1.51, 1.51, 1.14, 1.75, z - 1.52, z + 1.51)
    box(cream, -1.399, 1.399, 1.025, 1.39, z - 1.389, z + 1.433)
    disk(iron, 0, 0.945, z, 1.105, 0.17, 64)
    disk(bronze, 0, 0.82, z, 1.022, 0.104, 64)
    disk(iron, 0, 0.761, z, 0.877, 0.049, 64)
    ring(gold, 0, 0.741, z, 0.925, 0.027, 64)
    ring(bronze, 0, 0.709, z, 0.75, 0.042, 64)
    # Abstract relief modelled after the barely legible round mark in the photographs.
    for s in sides:
        with at(mx=s):
            elev(
                bronze,
                [(0.023, z - 0.40), (0.5, z - 0.23), (0.53, z + 0.19), (0.035, z - 0.018)],
                0.657,
                0.772,
            )
            for h in [-0.125, -0.219, -0.31]:
                rod(gold, (0.05, 0.646, z + h), (0.451, 0.646, z + h + 0.156), 0.014, 6)
            for i in range(8):
                t = i * 0.29 + 0.54
                x = 0.585 * sin(t)
                zz = z + 0.59 * cos(t)
                elev(
                    gold,
                    [
                        (x - 0.031, zz - 0.065),
                        (x + 0.048, zz + 0.031),
                        (x + 0.038, zz + 0.106),
                        (x - 0.043, zz + 0.018),
                    ],
                    0.641,
                    0.755,
                )
    for y, h, w in [(0.62, 0.048, 0.052), (0.637, 0.31, 0.14)]:
        elev(gold, [(-w, z + h), (0, z + h - 0.188), (w, z + h), (0, z + h + 0.162)], y, 0.75)
    for i, t in enumerate(seq(0.13, tau + 0.13, 24)[:-1]):
        x = 0.83 * cos(t)
        zz = z + 0.83 * sin(t)
        disk(bronze, x, 0.725, zz, 0.025, 0.046, 6)


def portico(w, primary=True, front=True):
    a = w / 2
    # recessed doors, divided transom and entrance canopy
    box(shadow, -a - 0.06, a + 0.06, 3.697, 4.48, 1.31, 7.79)
    n = 3 if primary else 2
    pitch = (w - 0.55) / n
    for j in range(n):
        pair_door(-a + 0.275 + (j + 0.5) * pitch, 3.47, 1.34, pitch - 0.11, 2.57)
    box(iron, -a, a, 3.22, 3.67, 3.99, 4.35)
    box(bronze, -a, a, 3.185, 3.48, 4.23, 4.27)
    pane(
        -a + 0.072,
        a - 0.072,
        4.39,
        7.31,
        3.513,
        n * 3,
        [5.76, 6.87],
        frameM,
        (windowD, windowB, windowD),
        0.085,
    )
    for s in sides:
        with at(mx=s):
            box(stone, a - 0.24, a + 0.052, 0.817, 3.62, 1.34, 7.62)
            box(charcoal, a - 0.27, a + 0.078, 0.72, 3.70, 1.32, 1.74)
            box(cream, a - 0.21, a + 0.034, 0.697, 0.955, 1.745, 7.46)
            for z in [1.90, 2.45, 3.04, 3.63, 4.22, 4.81, 5.40, 5.99, 6.58, 7.17]:
                box(reveal, a - 0.218, a + 0.046, 0.676, 3.457, z - 0.018, z + 0.018)
    box(soffit, -a - 0.036, a + 0.036, 1.04, 4.62, 7.39, 8.64)
    # broad metal fascia with a rolled lip
    nose = -0.28 if primary and front else 0.72
    box(stone, -a + 0.027, a - 0.027, nose, 2.19, 7.62, 8.28)
    box(grey, -a + 0.012, a - 0.012, nose - 0.068, 1.744, 8.28, 8.44)
    box(pewter, -a + 0.019, a - 0.019, nose - 0.099, 1.36, 7.99, 8.104)
    profile(
        inox,
        [
            (nose - 0.079, 7.94),
            (nose - 0.144, 7.91),
            (nose - 0.16, 7.76),
            (nose - 0.093, 7.65),
            (nose + 0.03, 7.62),
            (nose + 0.03, 7.94),
        ],
        -a + 0.064,
        a - 0.064,
    )
    for x in seq(-a + 0.4, a - 0.4, 8 if primary else 6):
        box(stone, x - 0.058, x + 0.058, nose + 0.16, 3.134, 7.318, 7.65)
        box(cream, x - 0.024, x + 0.024, nose + 0.269, 2.17, 7.309, 7.395)
    if primary:
        box(wall, -a - 0.02, a + 0.02, 1.51, 3.817, 8.443, 12.43)
        box(wallB, -a - 0.018, a + 0.018, 1.34, 3.803, 12.338, 13.104)
        box(grey, -a, a, 1.208, 2.913, 12.993, 13.202)
        box(cream, -a, a, 1.27, 1.716, 8.655, 9.142)
        for s in sides:
            with at(mx=s):
                box(wall, 1.58, a, 1.265, 1.756, 9.24, 12.10)
                box(wallC, 1.58, a, 1.328, 1.807, 12.145, 12.38)
        if front:
            relief()
        else:
            box(wallB, -1.536, 1.536, 1.4, 1.841, 9.22, 12.10)
            for x in seq(-1.26, 1.26, 6):
                box(cream, x - 0.052, x + 0.052, 1.317, 1.54, 9.38, 11.93)


def arch():
    # Spring line and crown measured against the topmost of the six slits.
    a = 3.80
    h0 = 29.54
    r = 6.32

    def h(x):
        return h0 + sqrt(r * r - x * x) - sqrt(r * r - a * a)

    samples = seq(-a, a, 32)
    loft(
        wall,
        [[(x, 0.768, h(x)), (x, 3.653, h(x)), (x, 3.653, 32.206), (x, 0.768, 32.206)] for x in samples],
    )
    for y, w, ht, m in [
        (0.735, 0.19, 0.147, cream),
        (0.804, 0.26, 0.093, stone),
        (1.257, 0.14, 0.114, grey),
        (2.291, 0.135, 0.087, grey),
        (3.117, 0.156, 0.097, grey),
    ]:
        bar(m, [(x, y, h(x) + (0.02 if y < 0.76 else -0.068)) for x in samples], w, ht)
    elev(
        stone, [(-0.155, h(0) - 0.07), (0.155, h(0) - 0.07), (0.265, 32.26), (-0.265, 32.26)], 0.558, 1.043
    )
    box(stone, -a, a, 0.579, 3.95, 32.157, 32.309)
    box(wallB, -a, a, 0.46, 3.89, 32.309, 32.507)
    box(grey, -a, a, 0.424, 3.99, 32.507, 32.637)
    metal_rail(-a, a, 0.73, 32.637, h=0.66, thin=True)


def central_glazing():
    box(shadow, -3.78, 3.78, 3.501, 4.635, 12.35, 36.67)
    pane(
        -3.73,
        3.73,
        13.20,
        16.356,
        3.09,
        10,
        [14.21, 15.71],
        frameM,
        (windowB, windowB, window, windowD),
        0.095,
    )
    for j in range(5):
        lo = 16.37 + 3.25 * j
        hi = lo + 3.25
        pane(
            -3.743,
            3.743,
            lo + (0.32 if j < 4 else -0.173),
            hi - 0.184,
            3.161,
            8,
            [lo + 0.958, hi - 0.677],
            frameM,
            (windowB, window, windowC, window, windowB, windowC),
            0.067,
        )
        if j < 4:
            box(stone, -3.76, 3.76, 1.97, 3.902, lo - 0.251, lo + 0.407)
            box(wallB, -3.767, 3.767, 1.868, 3.646, lo - 0.206, lo + 0.395)
            box(cream, -3.77, 3.77, 1.81, 3.64, lo + 0.36, lo + 0.48)
        else:
            box(pewter, -3.76, 3.76, 2.921, 3.664, lo - 0.122, lo + 0.086)
        if j < 3:
            # Exposed silver V trusses in front of the glass. Keep the space behind open.
            for s in sides:
                with at(mx=s):
                    anchor = (2.715, 1.82, lo + 0.427)
                    peak = (0, 1.82, hi - 0.121)
                    beam(inox, anchor, peak, 0.142, 0.123)
                    beam(inox, (1.828, 1.839, lo + 0.484), (1.828, 1.839, lo + 1.37), 0.078, 0.082)
                    beam(pewter, (0.92, 1.82, lo + 0.47), (1.83, 1.82, lo + 1.334), 0.094, 0.079)
                    disk(pewter, 2.703, 1.781, lo + 0.473, 0.148, 0.21, 12)
                    disk(inox, 2.703, 1.666, lo + 0.473, 0.085, 0.045, 12)
            box(inox, -0.064, 0.064, 1.681, 1.862, lo + 0.46, hi - 0.1)
            disk(pewter, 0, 1.767, hi - 0.163, 0.138, 0.188, 12)
        elif j == 3:
            metal_rail(-3.71, 3.71, 2.054, lo + 0.477, h=0.93)
    pane(-3.76, 3.76, 32.72, 36.641, 3.112, 6, [33.39, 34.91, 36.17], frameM, (windowD, windowB), 0.109)
    arch()

    # Segmented fanlight from the sheet, fitted to the photographed shallow opening.
    def head(x):
        return 29.54 + sqrt(6.32**2 - x * x) - sqrt(6.32**2 - 3.8**2)

    bar(pewter, [(x, 2.89, head(x) - 0.067) for x in seq(-3.71, 3.71, 22)], 0.093, 0.084)
    block(pewter, 0, 2.91, 29.499, 7.49, 0.109, 0.086)
    for x in seq(-3.23, 3.23, 6):
        beam(pewter, (0.54 * x, 2.909, 29.49), (x, 2.909, head(x) - 0.048), 0.069, 0.062)
    for x in (-3.615, 3.615):
        beam(pewter, (x, 2.905, 29.48), (x, 3.201, 29.48), 0.107)


def blades(x0, x1, z, y, count, dy=0.418, ret=0.0):
    # folded horizontal sun breakers, with returns until they meet the facade
    for j in range(count):
        h = z + j * dy
        profile(
            wallB, [(y, h - 0.073), (y + 0.67, h - 0.063), (y + 0.67, h + 0.019), (y, h + 0.102)], x0, x1
        )
        box(cream, x0 - 0.009, x1 + 0.009, y - 0.028, y + 0.025, h - 0.073, h + 0.033)
        if ret:
            for xx in [x0 + 0.081, x1 - 0.081]:
                box(wallC, xx - 0.073, xx + 0.073, y + 0.63, y + ret, h - 0.079, h + 0.048)
    for x in [x0 + 0.18, x1 - 0.18]:
        box(pewter, x - 0.031, x + 0.031, y + 0.392, y + 0.47, z - 0.13, z + (count - 1) * dy + 0.22)


def gallery(a, b, outer=False):
    mid = (a + b) / 2
    if not outer:
        with at(mid, 0):
            portico(b - a, False)
    else:
        box(shadow, a - 0.04, b + 0.04, 3.65, 4.721, 1.32, 8.63)
        pane(a + 0.03, b - 0.03, 1.46, 7.39, 3.39, 3, [3.67, 5.52], frameM, (windowD, windowB), 0.071)
        box(soffit, a, b, 2.09, 4.242, 7.41, 8.47)
        box(grey, a, b, 1.64, 2.62, 7.67, 8.41)
        box(stone, a - 0.02, b + 0.02, 1.54, 2.247, 7.975, 8.21)
        box(cream, a, b, 1.82, 4.03, 8.438, 8.74)
        box(wallB, mid - 0.162, mid + 0.162, 2.238, 3.717, 1.32, 25.68)
        box(grey, mid - 0.238, mid + 0.238, 2.16, 3.862, 1.32, 1.71)
    Y = 3.252 if outer else 3.149
    behind = 26.65 if outer else 32.474
    box(shadow, a - 0.04, b + 0.04, Y + 0.21, 4.700, 8.394, behind)
    pane(
        a + 0.037,
        b - 0.037,
        8.61,
        11.76,
        Y,
        4 if outer else 6,
        [10.52],
        frameM,
        (windowD, windowB, windowB),
        0.073,
    )
    box(wallB, a, b, 2.42, 4.343, 11.77, 12.998)
    box(cream, a - 0.01, b + 0.01, 2.296, 4.251, 12.978, 13.142)
    pane(
        a + 0.032,
        b - 0.032,
        13.143,
        16.356,
        Y,
        4 if outer else 6,
        [14.063, 15.84],
        frameM,
        (windowB, window, windowB, windowC),
        0.074,
    )
    for j in range(4 if outer else 5):
        lo = 16.37 + 3.25 * j
        hi = lo + 3.25
        pane(
            a + 0.024,
            b - 0.024,
            lo + 0.32,
            hi - 0.126,
            Y,
            4 if outer else 6,
            [lo + 1.11, hi - 0.72],
            frameM,
            (window, windowC, window, windowB, windowB, windowC),
            0.072,
        )
        box(grey, a, b, 2.521, 4.23, lo - 0.217, lo + 0.37)
        box(wallC, a, b, 2.274, 4.15, lo - 0.162, lo + 0.18)
        if j < 4:
            blades(a - 0.024, b + 0.024, lo - 0.671, 2.083 if outer else 1.79, 4, 0.481, 1.15)
        if j == 3 and not outer:
            box(stone, a - 0.025, b + 0.025, 1.902, 4.575, 28.344, 28.626)
            box(wallB, a - 0.041, b + 0.041, 1.59, 4.36, 28.626, 29.242)
            box(grey, a - 0.045, b + 0.045, 1.435, 4.489, 29.242, 29.411)
            metal_rail(a, b, 1.69, 29.41, h=0.83)
    if outer:
        box(grey, a, b, 1.997, 4.42, 25.90, 26.43)
        box(wallC, a, b, 1.762, 4.38, 26.43, 26.79)
        box(stone, a - 0.02, b + 0.02, 1.667, 4.22, 26.79, 26.954)
        metal_rail(a, b, 1.941, 26.955, h=0.82, thin=True)
    else:
        box(grey, a, b, 1.663, 4.21, 31.68, 32.259)
        box(wallB, a - 0.035, b + 0.04, 1.39, 4.42, 32.238, 32.511)
        box(stone, a - 0.039, b + 0.057, 1.317, 4.31, 32.48, 32.63)
        metal_rail(a, b, 1.531, 32.63, h=0.87)
        # painted round columns on the balcony above the sun breakers
        for xx in [a + 0.39, mid, b - 0.34]:
            col(redWood, xx, 2.381, 29.32, 31.86, 0.195, 10)
            col(pink, xx, 2.381, 29.372, 29.582, 0.232, 10)
            col(pink, xx, 2.381, 31.53, 31.74, 0.245, 10)
    if outer:
        # The narrow light court between two piers has a vertical stone spine.
        box(wall, mid - 0.122, mid + 0.122, 1.835, 2.33, 8.67, 26.03)
        for h in [8.68, 12.846, 16.34, 19.59, 22.84, 25.87]:
            box(cream, mid - 0.177, mid + 0.177, 1.787, 2.291, h - 0.089, h + 0.094)


for y, f in fronts():
    group(
        "03   " + ("East vestibule" if f == 1 else "West vestibule") + " • curtains, trusses and galleries"
    )
    with at(0, y, my=f):
        portico(7.52, True, f == 1)
        central_glazing()
        for s in sides:
            with at(mx=s):
                gallery(11.824, 16.793)
                gallery(22.657, 25.179, True)

# Returns are folded between the end piers. Inferred from the angled map and
# the small side elevation visible above the long courtyard galleries.
group("04   Perimeter returns and stairwell lights")
for s in sides:
    with at(mx=s):
        box(wallB, 25.6, 29.138, 4.28, D - 4.28, 1.32, 26.81)
        with at(29.79, M, rot=pi / 2):
            a = 4.44
            box(shadow, -a + 0.073, a - 0.073, 0.43, 1.51, 1.33, 26.83)
            pane(
                -a + 0.082,
                a - 0.082,
                1.49,
                7.39,
                0.25,
                10,
                [3.93, 5.72, 6.84],
                frameM,
                (windowD, windowB),
                0.094,
            )
            for x in [-4.246, -1.413, 1.413, 4.246]:
                box(wallC, x - 0.178, x + 0.178, -0.351, 0.73, 1.31, 25.99)
                box(stone, x - 0.247, x + 0.247, -0.433, 0.66, 1.31, 1.81)
                box(grey, x - 0.228, x + 0.228, -0.409, 0.68, 7.31, 7.66)
            box(stone, -a, a, -0.518, 0.72, 7.42, 7.86)
            box(grey, -a - 0.012, a + 0.012, -0.469, 0.65, 7.86, 8.41)
            for j, (lo, hi) in enumerate(pairs([8.41, 12.54, 16.37, 19.62, 22.87, 26.12])):
                pane(
                    -a + 0.05,
                    a - 0.05,
                    lo + 0.06,
                    hi - 0.34,
                    0.229,
                    12,
                    [lo + 0.78, hi - 0.93],
                    frameM,
                    (window, windowC, windowB, windowB, windowC),
                    0.065,
                )
                box(grey, -a + 0.022, a - 0.022, -0.095, 0.767, hi - 0.397, hi + 0.091)
                box(cream, -a - 0.013, a + 0.013, -0.191, 0.665, hi - 0.264, hi - 0.124)
                if j > 0:
                    blades(-a, a, hi - 1.09, -0.613, 4, 0.39, 0.95)
            box(wallB, -a - 0.037, a + 0.037, -0.374, 0.82, 26.09, 26.91)
            box(stone, -a - 0.072, a + 0.072, -0.526, 0.88, 26.81, 27.021)
            metal_rail(-a, a, -0.007, 27.021, h=0.82)
        # End stair penthouse with a stone framed louvered slit.
        box(wallB, 27.3, 29.84, 8.11, 11.39, 26.80, 29.88)
        box(grey, 27.19, 29.94, 8.008, 11.49, 29.88, 30.12)
        box(stone, 27.13, 30.011, 7.947, 11.553, 30.12, 30.23)
        box(soffit, 27.21, 29.93, 8.02, 11.48, 30.23, 30.254)
        with at(29.86, M, rot=pi / 2):
            box(frameM, -0.96, 0.96, -0.04, 0.23, 27.55, 29.28)
            for z in seq(27.63, 29.20, 9):
                profile(
                    pewter,
                    [(-0.123, z - 0.068), (0.04, z + 0.036), (0.04, z + 0.112), (-0.123, z + 0.01)],
                    -0.956,
                    0.956,
                )
            surround(cream, -0.98, 0.98, 27.51, 29.32, -0.185, 0.249, 0.14)
        # A series of progressively narrower terraces anchors the three roof tiers.
        box(soffit, 20.053, 29.15, 4.576, D - 4.576, 25.897, 26.92)
        box(grey, 20.1, 29.31, 4.56, D - 4.56, 26.92, 27.038)
        for y, f in fronts():
            with at(0, y, my=f):
                for x in [23.23, 26.076, 27.544]:
                    col(redWood, x, 3.424, 26.78, 28.74, 0.221, 12)
                    col(grey, x, 3.424, 26.865, 27.09, 0.293, 12)
                box(shadow, 22.07, 26.85, 4.01, 4.814, 26.88, 28.74)
                pane(22.13, 26.804, 26.928, 28.70, 3.861, 5, [28.23], frameM, (windowD, windowB), 0.088)
        box(stone, 19.78, 28.63, 2.659, D - 2.659, 28.376, 28.587)
        box(wallB, 19.9, 28.44, 2.87, D - 2.87, 28.04, 28.381)
        box(wallC, 19.796, 28.67, 2.645, D - 2.645, 28.587, 29.017)
        box(grey, 19.762, 28.753, 2.561, D - 2.561, 29.017, 29.199)
        box(soffit, 20.7, 28.481, 2.791, D - 2.791, 29.199, 29.223)
        with at(28.477, M, rot=pi / 2):
            metal_rail(-6.909, -1.682, 0, 29.21, h=0.78)
            metal_rail(1.682, 6.909, 0, 29.21, h=0.78)
        for y, f in fronts():
            with at(0, y, my=f):
                metal_rail(22.63, 28.471, 2.864, 29.214, h=0.782)
        # clerestory behind the outer timber portico
        box(redDark, 19.64, 26.348, 4.745, D - 4.745, 29.175, 32.86)
        with at(26.502, M, rot=pi / 2):
            pane(-4.86, 4.86, 29.43, 32.242, 0.011, 9, [30.21, 31.72], frameM, (windowD, windowB), 0.097)
            blades(-4.18, 4.18, 29.91, -0.28, 6, 0.426, 0.83)
        for y, f in fronts():
            with at(0, y, my=f):
                pane(22.22, 26.37, 29.26, 32.43, 4.62, 5, [30.06, 31.71], frameM, (windowD, windowB), 0.084)
        box(redDark, 11.18, 21.557, 4.617, D - 4.617, 32.174, 35.72)
        box(stone, 11.24, 22.3, 2.568, D - 2.568, 32.158, 32.659)
        box(soffit, 11.31, 22.194, 2.727, D - 2.727, 32.659, 32.75)
        with at(21.726, M, rot=pi / 2):
            pane(-5.24, 5.24, 32.78, 35.54, 0.025, 10, [33.54, 35.11], frameM, (windowB, windowD), 0.097)
            metal_rail(-5.921, 5.921, -0.338, 32.747, h=0.8)
        for y, f in fronts():
            with at(0, y, my=f):
                pane(
                    11.397,
                    21.631,
                    32.781,
                    35.571,
                    4.476,
                    10,
                    [33.54, 35.10],
                    frameM,
                    (windowD, windowB),
                    0.083,
                )
                box(shadow, 10.05, 17.33, 3.279, 4.779, 32.306, 36.51)
                pane(
                    10.065,
                    17.347,
                    32.615,
                    36.218,
                    3.153,
                    7,
                    [33.527, 35.03],
                    frameM,
                    (windowD, windowB),
                    0.093,
                )
                box(redDark, 10.217, 17.428, 2.863, 4.49, 33.976, 34.429)
                col(redWood, 13.82, 2.951, 32.576, 36.937, 0.235)
        # Main tower attic and sill behind the stone parapet
        box(bistre, 0, 11.385, 3.741, D - 3.741, 35.70, 38.627)
        with at(11.58, M, rot=pi / 2):
            pane(-5.927, 5.927, 35.842, 38.44, 0.017, 12, [36.41, 37.65], frameM, (windowD, windowB), 0.095)
        for y, f in fronts():
            with at(0, y, my=f):
                pane(
                    0.005,
                    11.462,
                    35.693,
                    38.47,
                    3.45,
                    10,
                    [36.454, 37.66],
                    frameM,
                    (windowB, windowD),
                    0.074,
                )
                box(redDark, 0, 11.65, 2.63, 3.532, 35.584, 35.998)


# The projecting roof frames use repeated bearing blocks and cantilever rafters.
def eave_frame(x0, x1, y, h, count, support, wallpost=True):
    p = (x1 - x0) / count
    xs = [x0 + (i + 0.5) * p for i in range(count)]
    box(bistre, x0, x1, y + 0.802, y + 1.85, h - 2.32, h - 0.31)
    box(redDark, x0 - 0.035, x1 + 0.035, y + 0.553, y + 1.296, h - 2.48, h - 2.039)
    box(redWood, x0 - 0.083, x1 + 0.083, y + 0.398, y + 0.973, h - 2.063, h - 1.761)
    box(pink, x0 - 0.063, x1 + 0.063, y + 0.337, y + 0.773, h - 1.961, h - 1.751)
    box(redDark, x0 - 0.05, x1 + 0.05, y + 0.326, y + 0.765, h - 0.524, h - 0.243)
    for j, x in enumerate(xs):
        box(redWood, x - 0.129, x + 0.129, y + 0.306, y + 1.62, h - 1.794, h - 0.297)
        # Short projecting tail, corbel and exposed pale end grain.
        box(redWood, x - 0.133, x + 0.133, y + 0.038, y + 1.311, h - 2.409, h - 2.054)
        box(pink, x - 0.141, x + 0.141, y + 0.004, y + 0.23, h - 2.397, h - 2.068)
        box(pink, x - 0.231, x + 0.231, y + 0.294, y + 0.883, h - 2.062, h - 1.921)
        box(redWood, x - 0.167, x + 0.167, y + 0.294, y + 0.836, h - 1.744, h - 1.591)
        beam(redDark, (x, y + 0.35, h - 0.572), (x, y + 1.94, h + 0.33), 0.182, 0.222)
        if wallpost and (j in [0, count - 1] or (j + 1) % 3 == 0):
            if h - 2.45 > support + 0.06:
                box(redDark, x - 0.211, x + 0.211, y + 0.895, y + 1.387, support, h - 2.17)
                box(redWood, x - 0.245, x + 0.245, y + 0.853, y + 1.417, h - 2.692, h - 2.413)
                box(pink, x - 0.301, x + 0.301, y + 0.799, y + 1.481, h - 2.543, h - 2.414)
                box(stone, x - 0.29, x + 0.29, y + 0.818, y + 1.46, support - 0.029, support + 0.185)


group("05   Mortised timber balconies • bracketing and purlins")
for y, f in fronts():
    with at(0, y, my=f):
        # vertical posts frame the high central glazing
        for sx in sides:
            with at(mx=sx):
                for x in [1.084, 3.396, 6.153, 9.169]:
                    start = 32.627 if x < 3.7 else 35.79
                    box(redDark, x - 0.209, x + 0.209, 1.972, 2.448, start, 37.057)
                    box(redWood, x - 0.275, x + 0.275, 1.886, 2.52, start + 0.12, start + 0.277)
                    box(redWood, x - 0.333, x + 0.333, 1.818, 2.587, 36.15, 36.435)
                box(redWood, 0, 11.697, 1.933, 2.449, 33.997, 34.435)
        eave_frame(-13.072, 13.072, 0.136, 38.90, 16, 36.183, False)
        for s in sides:
            with at(mx=s):
                eave_frame(16.686, 21.674, 1.449, 36.051, 3, 32.995)
                eave_frame(22.433, 27.321, 2.584, 33.046, 3, 29.211)
                # back wall closes the floor between the smaller eaves
                box(bistre, 21.44, 22.488, 4.441, 6.694, 32.362, 34.788)
                # A shallow secondary roof over the gallery, in the gap below the bridge.
                box(redDark, 12.20, 17.49, 3.173, 6.513, 35.635, 36.397)
                box(redWood, 12.15, 17.53, 2.82, 3.39, 35.817, 36.096)
                for x in seq(12.47, 17.236, 5):
                    box(redWood, x - 0.111, x + 0.111, 2.68, 3.78, 35.567, 36.423)
for s in sides:
    with at(mx=s):
        with at(13.346, M, rot=pi / 2):
            eave_frame(-7.82, 7.82, 0, 38.808, 10, 35.743)
        # side return above the stepped shoulders
        # Bearing posts at the outer return below the triangular louvre.
        for yy in [M - 4.509, M - 2.277, M + 2.277, M + 4.509]:
            box(redDark, 26.872, 27.283, yy - 0.224, yy + 0.224, 29.206, 31.578)
            box(redWood, 26.768, 27.429, yy - 0.307, yy + 0.305, 30.468, 30.754)
            box(grey, 26.788, 27.346, yy - 0.286, yy + 0.286, 29.197, 29.469)
        for xx, za, hh, span in [(20.79, 32.676, 36.061, 6.912), (26.421, 29.204, 33.043, 5.91)]:
            with at(xx, M, rot=pi / 2):
                box(redDark, -span, span, 0.019, 0.432, hh - 2.231, hh - 1.801)
                box(pink, -span - 0.039, span + 0.042, -0.057, 0.39, hh - 2.027, hh - 1.774)
                for x in seq(-span + 0.161, span - 0.161, 4):
                    box(redWood, x - 0.193, x + 0.193, -0.045, 0.513, za, hh + 0.073)
                    box(pink, x - 0.329, x + 0.329, -0.124, 0.558, hh - 2.406, hh - 2.139)
                    box(stone, x - 0.276, x + 0.276, -0.095, 0.586, za - 0.031, za + 0.147)


# PARAMETRIC TILED ROOFS
# A roof patch runs along the eave in u, and toward the ridge in t. The eave
# thickness, clay rolls, vent slots, and ivory rake boards are independent solids.
def roll(m, path, r=0.047):
    section(
        m,
        path,
        [(-r, -0.018), (r, -0.018), (r, 0.006), (0.54 * r, 0.83 * r), (-0.54 * r, 0.83 * r), (-r, 0.006)],
        smooth={1, 2, 3, 4, 5},
    )


def patch(P, width, segments=6, vent=False, lip=True, rolls=True, step=0.219, thick=0.173, base=tile):
    n = max(2, int(round(width / step)))
    ts = seq(0.0, 1.0, segments)
    # Keep the lower run straight across the hip, but sample the higher return.
    us = seq(0, 1, max(2, round(width * 0.46)))

    def path(u, a, b):
        return [P(u, t) for t in [a, *[v for v in ts if a + 0.019 < v < b - 0.019], b]]

    def cross(t, a=0, b=1):
        return [P(u, t) for u in seq(a, b, max(2, round(width * 0.46)))]

    sheet(base, [[P(u, t) for u in us] for t in ts], (0, 0, -thick), smooth=True)
    if lip:
        for finish, off, dz, w, h, extend in [
            (tileD, 0.09, -0.107, 0.221, 0.219, -0.036),
            (ridge, 0.028, -0.18, 0.195, 0.127, 0.014),
            (tileC, -0.01, -0.028, 0.161, 0.074, 0.032),
        ]:
            pts = [(x, y + off, z + dz) for x, y, z in cross(0)]
            for i, direction in [(0, -1), (-1, 1)]:
                x, y, z = pts[i]
                pts[i] = (x + direction * extend, y, z)
            bar(finish, pts, w, h)
    if vent:
        # Narrow shaded break between two courses of tiles. Raised ridge line
        # conceals the upper edge of the black ventilation slot.
        a, b = 0.137, 0.862
        pl = []
        for t in [0.309, 0.353]:
            pl.append([(x, y, z + 0.038) for x, y, z in cross(t, a, b)])
        sheet(bistre, pl, (0, 0, -0.041))
        bar(tileA, [(x, y, z + 0.101) for x, y, z in cross(0.362, a - 0.011, b + 0.011)], 0.144, 0.089)
        for u in seq(a, b, max(1, round(width / 3.084)))[1:-1]:
            bar(tileC, [(x, y, z + 0.061) for x, y, z in path(u, 0.274, 0.387)], 0.081, 0.058)
    if rolls:
        for k in range(n):
            u = (k + 0.5) / n
            m = (tileA, tileC, tileA, tileB, tileA, tileA, tileB)[k % 7]
            for a, b in [(0, 0.299), (0.364, 1)] if vent and 0.131 < u < 0.868 else [(0, 1)]:
                roll(m, path(u, a, b), min(0.054, 0.259 * step))


def full_slope(x0, x1, y0, y1, z0, z1, bow=0.17, flare=0.0):
    def P(u, t):
        x = mix(x0, x1, u)
        edge = (abs(u - 0.5) * 2) ** 5
        h = mix(z0, z1, (1 - bow) * t + bow * t * t) + flare * edge * (0.3 + 0.7 * t**4)
        return x, mix(y0, y1, t), h

    return P


def board(P, u, depth=0.26, width=0.202, segment=8, m=ridge):
    pts = [P(u, t) for t in seq(0, 1, segment)]
    bar(m, [(x, y, z - depth * 0.56) for x, y, z in pts], width, depth)
    bar(tileA, [(x, y, z + 0.021) for x, y, z in pts], width * 0.81, 0.074)


group("06   Hip skirt • ventilated clay roof and exposed tails")
outer = 14.237
inner = 9.967
y0 = -0.157
y1 = 3.861


def hip(side=False):
    a, b = (M - y0, M - y1) if side else (outer, inner)

    def P(u, t):
        width = mix(a, b, t)
        y = (outer - inner) * t if side else mix(y0, y1, t)
        return (
            (2 * u - 1) * width,
            y,
            38.90 + 3.055 * (0.747 * t + 0.253 * t * t) + 0.117 * (2 * u - 1) ** 6 * (1 - t),
        )

    patch(P, a * 2, 4, True, True, rolls=False)
    # Rolls are parallel. Short ones near the ends terminate at the diagonal hip.
    n = round(2 * a / 0.232)
    for k in range(n):
        x = ((k + 0.5) / n * 2 - 1) * a
        end = min(1, (a - abs(x)) / (a - b))

        def p(t):
            return P((x / mix(a, b, t) + 1) * 0.5, t)

        if end < 0.011:
            continue
        spans = [(0, end)]
        if end > 0.299 and abs(x) / mix(a, b, 0.328) < 0.74:
            spans = [(0, 0.298), (0.364, end)]
        for l, r in spans:
            if r < l + 0.012:
                continue
            roll(
                [tileA, tileB, tileC, tileA, tileA, tileB][k % 6],
                [p(t) for t in seq(l, r, max(1, round((r - l) * 4)))],
                0.056,
            )
    if not side:
        for u in [0, 1]:
            pts = [P(u, t) for t in seq(0, 1, 6)]
            bar(tileA, [(x, y, z + 0.026) for x, y, z in pts], 0.264, 0.154)
            pipe(tileC, [(x, y, z + 0.088) for x, y, z in pts], 0.062, 7)
    # underside rafter tips and fascia
    for x in seq(-a + 0.461, a - 0.461, round(a * 2 / 0.822)):
        beam(
            redWood,
            (x, 0.159 + (0 if side else y0), 38.69),
            (x, 1.693 + (0 if side else y0), 39.626),
            0.133,
            0.156,
        )


for y, f in fronts():
    with at(0, y, my=f):
        hip()
for s in sides:
    with at(s * outer, M, mx=s, rot=pi / 2 if s == 1 else -pi / 2):
        hip(True)
# A dark attic plenum shows below the raised upper roof. Keep the shoulder
# voids through to the sky, as visible to both forecourt and courtyard.
frustum(bistre, 0, M, [(38.27, 23.58, 16.23), (39.34, 23.56, 16.05), (41.797, 19.68, 11.65)])
box(bistre, -9.53, 9.53, 4.088, D - 4.088, 41.708, 42.299)
for y, f in fronts():
    with at(0, y, my=f):
        box(redDark, -9.393, 9.393, 3.901, 4.433, 41.86, 42.206)
        for x in seq(-9.064, 9.064, 6):
            box(redWood, x - 0.145, x + 0.145, 3.613, 4.72, 41.77, 42.371)
            box(pink, x - 0.13, x + 0.13, 3.605, 3.786, 41.91, 42.288)

group("07   Pierced saddle and raised swallow-tail crest")


def crest_z(x):
    return 50.463 + 1.387 * (x / 11.17) ** 2 + 0.185 * (x / 11.17) ** 8


def big_z(t):
    return 42.412 + 6.22 * (0.794 * t + 0.206 * t * t)


def big_y(t):
    return mix(3.515, M, t)


# Lower part is continuous. A slot cut down from the ridge continues the two
# white crest posts. The outer finials rise above a lower intervening comb.
cut = 0.32
for y, f in fronts():
    with at(0, y, my=f):

        def base_cap(u, t):
            return (u * 2 - 1) * 9.634, big_y(cut * t), big_z(cut * t)

        patch(base_cap, 19.268, 2, rolls=False)
        for k in range(11):
            x = (k - 5) * 0.202
            roll(
                [tileA, tileC, tileA, tileB][k % 4],
                [(x, big_y(t), big_z(t)) for t in seq(0, cut, 2)],
                0.051,
            )
        for s in sides:
            with at(mx=s):

                def wing(u, t):
                    x = mix(1.119, 9.634, u)
                    u0 = mix(cut, 1, t)
                    # The upper section is separated, so the step has a true end.
                    return x, big_y(u0), big_z(u0)

                patch(wing, 8.515, 4, False, False, rolls=False)
                for k in range(42):
                    x = mix(1.119, 9.634, (k + 0.5) / 42)
                    end = 0.676 if 6.39 < x < 9.18 else 1
                    ts = [t for t in [0, 0.16, 0.32, 0.49, 0.66, 0.83, 1] if t <= end]
                    roll(
                        [tileA, tileB, tileA, tileC, tileA, tileA, tileB][k % 7],
                        [(x, big_y(t), big_z(t)) for t in ts],
                        0.052,
                    )
                board(wing, 0, 0.186, 0.113, 4, ridge)

                def cheek(u, t):
                    x = mix(6.392, 9.179, u)
                    h = mix(big_z(0.662), crest_z(x) - 0.189, 0.49 * t + 0.51 * t**1.56)
                    return x, mix(big_y(0.662), M, t), h

                patch(cheek, 2.787, 6, False, False, step=0.207)
                board(cheek, 1, 0.297, 0.151, 6, tileC)
                board(cheek, 0, 0.257, 0.134, 6, tileA)
                # White drip extending down from the stone ridge ornament
                bar(
                    ridge,
                    [(x, y, z + 0.069) for x, y, z in [cheek(0.584, t) for t in seq(0.176, 1, 7)]],
                    0.132,
                    0.113,
                )
                X, Y, H = cheek(0.584, 0.179)
                box(ridge, X - 0.087, X + 0.087, Y - 0.036, Y + 0.08, H - 0.164, H + 0.117)

                # Raised verge at the full gable end
                def edge(t):
                    return (9.631, big_y(t), big_z(t) + 0.535 * t**7)

                pts = [edge(t) for t in seq(0, 1, 11)]
                bar(ridge, [(x, y, z - 0.143) for x, y, z in pts], 0.175, 0.338)
                bar(tileC, [(x, y, z + 0.021) for x, y, z in pts], 0.171, 0.058)
                # short white crest teeth project just beyond the tiled shoulder
                for x in [2.099, 3.193, 4.274, 5.347]:
                    beam(
                        ridge, (x, big_y(0.827), big_z(0.827) + 0.056), (x, M - 0.046, 49.242), 0.139, 0.145
                    )
                    box(ridge, x - 0.11, x + 0.11, M - 0.53, M - 0.236, 48.607, 49.082)
                # Decorative king posts and braces framing the central void
                x = 1.081
                beam(
                    ridge,
                    (x, big_y(0.161), big_z(0.161) + 0.058),
                    (x, big_y(cut), big_z(cut) + 0.097),
                    0.196,
                    0.169,
                )
                beam(ridge, (x, big_y(cut), big_z(cut) + 0.097), (x, M, crest_z(x) - 0.211), 0.205, 0.221)

                def brace_h(t):
                    return mix(big_z(cut) + 0.097, crest_z(1.081) - 0.211, (t - cut) / (1 - cut))

                beam(
                    ridge, (x, big_y(0.393), brace_h(0.393)), (0, big_y(0.511), brace_h(0.511)), 0.142, 0.16
                )
                beam(cream, (x, big_y(0.562), brace_h(0.562)), (x, M, 47.732), 0.13, 0.145)
                for x in [1.61, 6.754, 9.012]:
                    beam(redDark, (x, 3.948, 41.937), (x, M, 48.012), 0.19, 0.234)
        for t in [0.511, 0.673]:
            h = mix(big_z(cut) + 0.097, crest_z(1.081) - 0.211, (t - cut) / (1 - cut))
            box(ridge, -1.085, 1.085, big_y(t) - 0.106, big_y(t) + 0.108, h - 0.083, h + 0.083)
box(bistre, -9.36, 9.36, M - 0.106, M + 0.106, 48.52, 49.05)
box(ridge, -6.52, 6.52, M - 0.178, M + 0.178, 49.037, 49.209)
# Long white and charcoal crest follows a shallow catenary, lifted at both tips.
xs = seq(-11.27, 11.27, 38)
loft(
    slate,
    [
        [
            (x, M - 0.17, crest_z(x) - 0.49),
            (x, M + 0.17, crest_z(x) - 0.49),
            (x, M + 0.283, crest_z(x) - 0.129),
            (x, M - 0.283, crest_z(x) - 0.129),
        ]
        for x in xs
    ],
    smooth={0, 1, 2, 3},
)
bar(ridge, [(x, M, crest_z(x) - 0.409) for x in xs], 0.388, 0.135)
bar(charcoal, [(x, M, crest_z(x) - 0.07) for x in xs], 0.652, 0.145)
for s in sides:
    with at(mx=s):
        bar(
            slate,
            [(10.72, M, crest_z(10.72) - 0.139), (11.207, M, crest_z(11.207) - 0.021), (11.574, M, 52.226)],
            0.536,
            0.193,
        )
        for x in [6.67, 7.927, 8.988]:
            box(redDark, x - 0.08, x + 0.08, M - 0.249, M + 0.249, 48.548, crest_z(x) - 0.259)
        # Wind brace between the upper fin and the gable, under the extended ridge.
        beam(ridge, (9.041, M, 48.12), (9.521, M, crest_z(9.52) - 0.36), 0.166, 0.208)

# Secondary saddle roofs. A high bridge runs between the inner and outer
# gables, leaving the square apertures visible from the main axis.
group("08   Stepped side roofs • ridge bridges and raised end tablets")


def small_crest(a, b, z):
    def h(x):
        return z + 0.27 * max(0, (x - (b - 2.24)) / 2.24) ** 2

    pts = [(x, M, h(x)) for x in [a, b - 2.34, b - 1.597, b - 1.031, b - 0.528, b]]
    bar(tileD, [(x - 0.021 if x == a else x, y, h) for x, y, h in pts], 0.391, 0.197)
    bar(tileA, [(x + 0.026 if x == a else x, y, z + 0.096) for x, y, z in pts], 0.315, 0.106)
    # Light stone finial set above the last slope.
    center = b - 1.055
    finish = z + 1.577
    for x in [center - 1.013, center + 0.996]:
        box(
            ridge,
            x - 0.107,
            x + 0.107,
            M - 0.131,
            M + 0.131,
            z - 0.126,
            finish + 0.49 + (x - center) * 0.162,
        )
    box(grey, center - 1.015, center + 1.016, M - 0.102, M + 0.102, z + 0.217, finish + 0.052)
    for y, f in [(M, 1), (M, -1)]:
        with at(0, y, my=f):
            for zz in [z + 0.407, finish - 0.124]:
                box(ridge, center - 0.955, center + 0.959, -0.137, -0.086, zz - 0.072, zz + 0.072)
            for x in seq(center - 0.794, center + 0.794, 4):
                box(ridge, x - 0.034, x + 0.034, -0.136, -0.037, z + 0.424, finish - 0.124)
            for x in seq(center - 0.792, center + 0.391, 3):
                beam(ridge, (x, -0.154, z + 0.562), (x + 0.358, -0.154, finish - 0.244), 0.071, 0.077)
                beam(ridge, (x, -0.163, finish - 0.244), (x + 0.358, -0.163, z + 0.562), 0.064, 0.073)
    boardxs = seq(center - 1.682, center + 1.702, 8)
    bar(
        slate,
        [(x, M, finish + 0.548 + 0.209 * (x - center) + 0.081 * (x - center) ** 2) for x in boardxs],
        0.46,
        0.245,
    )
    bar(
        charcoal,
        [(x, M, finish + 0.667 + 0.209 * (x - center) + 0.081 * (x - center) ** 2) for x in boardxs],
        0.536,
        0.094,
    )
    box(ridge, center - 0.094, center + 0.094, M - 0.134, M + 0.132, finish + 0.022, finish + 0.552)


def side_roof(a, b, eave, lo, high, inset):
    for y, f in fronts():
        with at(0, y, my=f):
            base = full_slope(a, b, eave, M, lo, high, 0.247)

            def P(u, t):
                x, y, z = base(u, t)
                return x, y, z + 0.327 * u**4 * t**6 + 0.072 * (2 * u - 1) ** 6 * (1 - t) ** 5

            patch(P, b - a, 8, True, True, True, 0.207)
            board(P, 1, 0.36, 0.242, 8)
            board(P, 0, 0.187, 0.178, 8, tileD)
            bar(
                ridge,
                [(x, y, z + 0.068) for x, y, z in [P(0.846, t) for t in seq(0.782, 1, 5)]],
                0.118,
                0.094,
            )
            # bridge slope follows exactly the last section of the neighbouring roof
            if inset:
                start = inset[1]

                def Q(u, t):
                    _, y, z = base(0, mix(start, 1, t))
                    return mix(inset[0], a, u), y, z

                patch(Q, a - inset[0], 4, False, True, True, 0.223)
                bar(
                    bistre,
                    [
                        (inset[0] - 0.058, Q(0, 0)[1] + 0.21, Q(0, 0)[2] - 0.292),
                        (a + 0.429, Q(0, 0)[1] + 0.21, Q(0, 0)[2] - 0.292),
                    ],
                    0.291,
                    0.334,
                )
                for x in seq(inset[0] + 0.3, a - 0.125, 4):
                    beam(
                        redWood,
                        (x, Q(0, 0)[1] + 0.159, Q(0, 0)[2] - 0.366),
                        (x, M, high - 0.278),
                        0.165,
                        0.144,
                    )
            for u in seq(0.06, 0.94, 5):
                bar(
                    redDark,
                    [(x, y, z - 0.224) for x, y, z in [P(u, t) for t in seq(0.042, 1, 5)]],
                    0.148,
                    0.151,
                )
    small_crest(inset[0] if inset else a, b, high + 0.06)


for s in sides:
    with at(mx=s):
        side_roof(16.417, 22.029, 1.344, 36.09, 44.773, (9.071, 0.807))
        side_roof(22.183, 27.806, 2.386, 33.019, 39.676, (19.966, 0.476))
        for y, f in fronts():
            with at(0, y, my=f):
                P = full_slope(12.531, 17.394, 2.633, 4.998, 36.397, 38.027, 0.134)
                patch(P, 4.863, 3, False, True, True, 0.202)
                Q = full_slope(20.927, 23.428, 3.136, 5.05, 32.893, 34.346, 0.122)
                patch(Q, 2.501, 3, False, True, True, 0.19)


def gable(x, eave, low, high, seat, rank):
    # End frame seen in partial profile in the angled lake photographs. Side
    # braces are full trusses and the louver field is set back behind them.
    a = M - eave
    w = a * 0.825
    z0 = low - 0.45

    def H(t):
        return mix(low, high, (0.773 * t + 0.227 * t * t))

    with at(x, M, rot=pi / 2):
        # Central flue screens, wooden lath and pegs below the pitched bargeboards.
        if rank != 2:
            elev(
                bistre,
                [(-w, z0 + 0.085), (w, z0 + 0.085), (0.041, high - 1.189), (-0.041, high - 1.189)],
                1.094,
                1.362,
            )
        else:
            elev(
                redDark,
                [(-w, z0 + 0.076), (w, z0 + 0.076), (0.041, high - 0.979), (-0.041, high - 0.979)],
                0.934,
                1.17,
            )
        for j in range(1, 9):
            z = z0 + (high - z0 - 1.253) * j / 10
            q = w * (1 - j / 10)
            box(redDark if rank == 2 else redWood, -q, q, 0.801, 1.213, z - 0.057, z + 0.05)
        box(redDark, -w - 0.007, w + 0.009, 0.478, 0.971, seat - 0.276, z0 + 0.104)
        box(redWood, -w - 0.383, w + 0.383, 0.362, 1.118, z0 - 0.297, z0 + 0.147)
        box(pink, -w - 0.367, w + 0.369, 0.305, 0.687, z0 - 0.067, z0 + 0.101)
        box(
            redWood,
            -w * 0.591,
            w * 0.591,
            0.355,
            0.91,
            mix(low, high, 0.382) - 0.14,
            mix(low, high, 0.382) + 0.169,
        )
        box(
            pink,
            -w * 0.591,
            w * 0.591,
            0.319,
            0.671,
            mix(low, high, 0.382) - 0.01,
            mix(low, high, 0.382) + 0.147,
        )
        for k in [-0.948, -0.478, 0, 0.478, 0.948]:
            u = abs(k) * w / a
            h = H(1 - u) - 0.265
            if h > seat:
                box(redWood, k * w - 0.123, k * w + 0.123, 0.254, 0.732, seat - 0.053, h)
                box(pink, k * w - 0.168, k * w + 0.168, 0.198, 0.724, z0 - 0.345, z0 - 0.116)
        for sign in sides:
            with at(mx=sign):
                pts = [(a * (1 - t), 0.144, H(t) - 0.479) for t in seq(0.034, 1, 7)]
                bar(redWood, pts, 0.344, 0.202)
                bar(pink, [(x, 0.094, h + 0.138) for x, y, h in pts], 0.284, 0.117)
                beam(ridge, (0, 0.032, high - 0.99), (0.548 * a, 0.032, H(0.462) - 0.574), 0.187, 0.194)
                if rank == 2:
                    beam(
                        redWood, (0.376, 0.302, low + 0.079), (0.39 * a, 0.302, high - 3.012), 0.132, 0.167
                    )
        box(ridge, -0.125, 0.125, -0.014, 0.371, high - 2.117, high - 0.141)
        box(ridge, -0.186, 0.186, -0.026, 0.408, high - 2.171, high - 2.039)
        if rank == 0:
            # The outer gable frames a smaller inset hood over a ventilated wall.
            for sign in sides:
                with at(mx=sign):
                    beam(ridge, (0.086, -0.103, high - 2.231), (3.812, -0.103, low - 0.54), 0.183, 0.216)
                    beam(tileA, (0.103, 0.101, high - 2.036), (3.819, 0.101, low - 0.34), 0.453, 0.21)
            box(frameM, -2.65, 2.65, 0.252, 0.731, seat + 0.014, low + 0.357)
            for h in seq(seat + 0.173, low + 0.419, 10):
                box(inox, -2.669, 2.669, 0.08, 0.401, h - 0.062, h + 0.075)
            for x in [-2.75, 2.75]:
                box(redWood, x - 0.147, x + 0.147, 0.029, 0.644, seat - 0.087, low + 0.672)


for s in sides:
    with at(mx=s):
        gable(9.453, 3.515, 42.412, 48.959, 41.82, 2)
        gable(21.822, 1.344, 36.09, 44.81, 34.207, 1)
        gable(27.611, 2.386, 33.019, 39.68, 30.815, 0)

# Inner court barrel light, read from the roof plan. Curved cover rests
# on two continuous girders spanning between the reading-room galleries.
group("09   Winter garden • steel ribs and laminated vault")
with at(0, 46.5, -1.72):

    def light_arc(t):
        return (16 * sin(t), 0.8 + 16 * cos(t))

    for s in sides:
        with at(mx=s):
            box(wallB, 15.56, 16.32, -10.52, 10.52, 12.78, 14.327)
            box(
                steel_girder := mat("Vault steel", "b3b6aa", 0.35, 0.22),
                15.44,
                16.39,
                -10.59,
                10.59,
                14.26,
                14.477,
            )
    grid = [[(x, *light_arc(t)) for x in [-16.071, 16.071]] for t in seq(-0.559, 0.559, 24)]
    sheet(mat("Roof lights", "63838a", 0.22), grid, (0, 0, -0.12), smooth=True)
    for x in seq(-15.79, 15.79, 12):
        bar(steel_girder, [(x, *light_arc(t)) for t in seq(-0.559, 0.559, 24)], 0.159, 0.206, up=(0, 0, 1))
    for t in seq(-0.559, 0.559, 12):
        y, z = light_arc(t)
        block(cream, 0, y, z + 0.058, 32.155, 0.104, 0.116)
    for s in sides:
        y, z = light_arc(0.559 * s)
        block(steel_girder, 0, y, z - 0.103, 32.147, 0.347, 0.323)
        for x in (-9.0, 0.0, 9.0):
            col(wallB, x, y, 0, z - 0.176, 0.178)
