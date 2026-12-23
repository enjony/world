"""Roof caps from an axial section. The eaves, clay rolls and verges
share an analytical profile, including the upstand at either end.
"""


def gable_roof(
    w,
    d,
    h,
    r,
    over=0.59,
    discharge=0.17,
    rolls=True,
    oculus=False,
    skylight=False,
    trim="chalk",
    colour="tile",
    wall="stone",
    tails=False,
):
    L = w / 2 + over
    span = d / 2 + over

    def height(x, t):
        return h + 0.19 + (r - 0.28) * (0.82 * t + 0.18 * t * t) + discharge * (abs(x) / L) ** 9

    # A closed gable occupies the space under the two tile planes. Leave
    # the deep overhang open, with a fascia and a repeated bearing course.
    end = [(q * span, height(0, 1 - abs(q)) - 0.096) for q in seq(-d / (2 * span), d / (2 * span), 12)]
    profile(wall, [(-d / 2, h - 0.08), (d / 2, h - 0.08)] + end[::-1], -w / 2, w / 2)
    for s in (-1, 1):
        with at(my=s):
            grid = [[(x, span * (t - 1), height(x, t)) for x in seq(-L, L, 18)] for t in seq(0, 1, 5)]
            sheet(colour, grid, (0, 0, -0.141), smooth=True)
            for y, dh, m, a, b in [
                (-span + 0.192, -0.194, "belly", 0.34, 0.183),
                (-span + 0.07, -0.112, trim, 0.201, 0.136),
                (-span + 0.051, -0.01, "roll", 0.18, 0.084),
            ]:
                bar(m, [(x, y, height(x, 0) + dh) for x in seq(-L, L, 24)], a, b)
            if rolls:
                for j, x in enumerate(seq(-L + 0.13, L - 0.13, max(7, round(2 * L / 0.309)))):
                    bar(
                        ("roll", "roll", "clinker", "light roll", "roll", "roll")[j % 6],
                        [(x, span * (t - 1), height(x, t) + 0.013) for t in seq(0, 1, 3)],
                        0.083,
                        0.063,
                    )
                for t in seq(0.03, 0.95, max(4, round(span / 0.64))):
                    bar(
                        "clinker",
                        [(x, span * (t - 1), height(x, t) + 0.014) for x in seq(-L, L, 10)],
                        0.034,
                        0.045,
                    )
            for x in seq(-w / 2 + 0.37, w / 2 - 0.37, max(3, round(w / 1.82))):
                beam(
                    "teak",
                    (x, -span + 0.17, height(x, 0) - 0.15),
                    (x, -d / 2 + 0.54, h - 0.05),
                    0.176,
                    0.16,
                )
                block(trim, x, -d / 2 - 0.069, h - 0.194, 0.239, 0.311, 0.252)
            for sign in (-1, 1):
                x = sign * (L - 0.053)
                path = [(x, span * (t - 1), height(x, t) + 0.061) for t in seq(0, 1, 8)]
                bar(trim, path, 0.172, 0.244)
                bar("clinker", [(a, b, z + 0.118) for a, b, z in path], 0.122, 0.068)
            if skylight and 2 * L > 19:
                # A continuous glazed monitor with copper seams, cut back at the ends.
                x0 = -L * 0.57
                x1 = L * 0.57
                y0, y1 = -span * 0.42, -span * 0.16
                z0, z1 = height(0, 0.58) + 0.065, height(0, 0.84) + 0.233
                profile("graphite", [(y0, z0 - 0.25), (y1, z1 - 0.213), (y1, z1), (y0, z0)], x0, x1)
                profile(
                    "aqua",
                    [(y0, z0 - 0.041), (y1, z1 - 0.041), (y1, z1 + 0.069), (y0, z0 + 0.069)],
                    x0 + 0.12,
                    x1 - 0.12,
                )
                for x in seq(x0 + 0.116, x1 - 0.116, max(2, round((x1 - x0) / 1.53))):
                    beam("bronze", (x, y0, z0 + 0.043), (x, y1, z1 + 0.043), 0.086, 0.115)
    for dx, dh, wd, ht, m in [(0, 0.037, 0.49, 0.293, "clinker"), (0.081, 0.21, 0.375, 0.144, trim)]:
        bar(m, [(x, 0, height(x, 1) + dh) for x in seq(-L - dx, L + dx, 26)], wd, ht)
    for s in (-1, 1):
        with at(s * w / 2, 0, rot=s * pi / 2):
            if oculus and r > 1.25:
                disk("belly", 0, -0.024, h + r * 0.47, r * 0.144, 0.222, 24)
                ring(trim, 0, -0.129, h + r * 0.47, r * 0.14, 0.068, 24)
            if tails:
                for sign in (-1, 1):
                    with at(mx=sign):
                        path = [
                            (0.01 + 2.25 * t, -over + 0.08, height(L, 1) + 0.18 - 0.68 * t + 0.59 * t**4)
                            for t in seq(0, 1, 8)
                        ]
                        bar(trim, path, 0.18, 0.198)
                        block(trim, 0.098, -over + 0.08, height(L, 1) + 0.27, 0.307, 0.28, 0.70)


def hip_roof(w, d, h, r, bow=0.19, tiles=True):
    L = w / 2 + 0.68
    D = d / 2 + 0.68
    top = max(0.68, L - D * 0.82)
    frustum(
        "belly",
        0,
        0,
        [
            (h - 0.109, w + 0.05, d + 0.05),
            (h + 0.084, 2 * L - 0.36, 2 * D - 0.36),
            (h + r - 0.23, 2 * top, 0.24),
        ],
    )
    for s in (-1, 1):
        with at(my=s):

            def front(u, v):
                return (
                    u * mix(L, top, v),
                    -D * (1 - v) - 0.027 * v,
                    h + 0.173 + (r - 0.19) * (0.88 * v + 0.12 * v * v) + bow * u**6 * (1 - v),
                )

            sheet("tile", [[front(u, v) for u in seq(-1, 1, 20)] for v in seq(0, 1, 5)], (0, 0, -0.164))
            bar(
                "chalk",
                [(x, y, z - 0.103) for x, y, z in [front(u, 0) for u in seq(-1, 1, 20)]],
                0.256,
                0.205,
            )
            if tiles:
                for j, u in enumerate(seq(-1, 1, round(2 * L / 0.34))):
                    bar("roll" if j % 4 else "clinker", [front(u, t) for t in seq(0, 1, 3)], 0.083, 0.067)
        with at(rot=s * pi / 2):

            def end(u, v):
                return (
                    u * mix(D, 0.03, v),
                    -mix(L, top, v),
                    h + 0.173 + (r - 0.19) * (0.88 * v + 0.12 * v * v) + bow * u**6 * (1 - v),
                )

            sheet("tile", [[end(u, v) for u in seq(-1, 1, 10)] for v in seq(0, 1, 4)], (0, 0, -0.161))
            bar(
                "chalk",
                [(x, y, z - 0.103) for x, y, z in [end(u, 0) for u in seq(-1, 1, 14)]],
                0.253,
                0.202,
            )
            for u in (-1, 1):
                bar("roll", [end(u, t) for t in seq(0, 1, 7)], 0.225, 0.24)
            for u in seq(-0.965, 0.965, round(2 * D / 0.38)):
                bar("roll", [end(u, t) for t in seq(0, 0.948, 3)], 0.073, 0.061)
    bar(
        "chalk",
        [(x, 0, h + r + 0.107 + 0.29 * (x / top) ** 8) for x in seq(-top - 0.04, top + 0.04, 22)],
        0.39,
        0.249,
    )
    block("clinker", 0, 0, h + r - 0.049, 2 * top + 0.06, 0.36, 0.242)


def dormer(x, d, h, r, w=2.37):
    with at(x, -d * 0.315):
        sill = h + r * 0.43
        block("limestone", 0, 0, sill + 0.33, w, 1.84, 1.21)
        curtain(0, w - 0.31, sill - 0.098, sill + 0.813, -1.015, 3, "navy", "teak")
        panel("chalk", 0, w + 0.11, -1.095, -0.67, sill - 0.183, sill - 0.088)
        profile(
            "clinker",
            [(-1.19, sill + 0.85), (1.64, sill + 1.37), (1.64, sill + 1.56), (-1.19, sill + 1.046)],
            -w / 2 - 0.21,
            w / 2 + 0.21,
        )
        for a in seq(-w / 2 - 0.16, w / 2 + 0.16, 11):
            beam("roll", (a, -1.19, sill + 1.045), (a, 1.64, sill + 1.56), 0.081, 0.063)
