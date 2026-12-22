"""Lakeside halls whose envelopes are curved or carried on open trusses."""


def curved_edge(xy, w=1):
    a, b = xy
    u, v = b[0] - a[0], b[1] - a[1]
    return at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, rot=atan2(v, u)), hypot(u, v)


def grid_truss(a, b, thickness=0.15, height=1.093, step=2.023):
    n = max(1, round(math.dist(a, b) / step))
    for z in (0, height):
        beam(
            "chalk" if z else "alloy",
            (a[0], a[1], a[2] + z),
            (b[0], b[1], b[2] + z),
            thickness * 1.14,
            thickness * 1.22,
        )

    def loc(i, high):
        t = i / n
        return (mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t) + high * height)

    for i in range(n):
        beam("aluminium", loc(i, i % 2), loc(i + 1, 1 - i % 2), thickness * 0.761)
    for i in range(n + 1):
        beam("nickel", loc(i, 0), loc(i, 1), thickness * 0.67)


def activity_hall(p):
    # Match the game's surveyed circular lobby, fan of offices and bearings
    # at (633.7,-427) and (642.8,-469). The oblique envelope is an anchor.
    group("Fan of offices • terracotta cladding and deep top rail")
    with at(rot=-p["yaw"]), at(620 - p["x"], 447 + p["z"]):
        for i, (a, b) in enumerate(pairs(seq(-2.94, -0.2, 28))):
            path = lambda r: [(r * sin(t), -r * cos(t)) for t in (a, b)]
            prism("brick", path(25.477) + path(14.75)[::-1], 0.174, 14.49)
            prism("skirt", path(25.622) + path(14.57)[::-1], 0, 0.73)
            prism("chalk", path(25.881) + path(14.36)[::-1], 14.424, 14.973)
            for s, r in ((1, 25.56), (-1, 14.64)):
                frame, span = curved_edge(path(r))
                with frame, at(my=s):
                    panel("cap", 0, span + 0.032, -0.18, 0.16, 14.964, 15.536)
                    for k in range(4):
                        z = k * 3.545 + 0.41
                        panel("stone", 0, span + 0.141, -0.272, 0.436, z - 0.208, z + 0.168)
                        curtain(
                            0,
                            span - 0.173,
                            z + 0.495,
                            z + 2.998,
                            -0.072,
                            2 if s == 1 else 1,
                            "slate",
                            "iron",
                            True,
                        )
                        if i % 2 == 0:
                            panel("chalk", span * 0.414, 0.222, -0.286, 0.384, z + 0.16, z + 3.414)
                    if s == 1 and i in (2, 10, 18, 26):
                        panel("chalk", 0, 0.213, -1.01, 0.186, 0.269, 16.497)
                        panel("brick", 0, 0.327, -1.029, -0.496, 1.137, 4.799)
                        beam("chalk", (0, -1.81, 0), (0, -0.671, 16.453), 0.284, 0.236)
        group("Rotunda • blue glass, auditorium and entry canopy")
        with at(1.7, 1.04, rot=pi / 2):
            curtain_drum(12.918, 11.58, 56, "slate")
            for z in (3.644, 7.266, 10.904):
                spindle("metal", 0, 0, [(z - 0.247, 13.098), (z + 0.047, 13.084)], 56)
                spindle("alloy", 0, 0, [(z + 0.014, 13.239), (z + 0.17, 13.249)], 56)
            spindle("graphite", 0, 0, [(11.472, 13.39), (11.922, 13.28), (13.998, 3.304)], 56)
            for a in seq(0, tau, 28)[:-1]:
                beam(
                    "metal",
                    (13.329 * cos(a), 13.329 * sin(a), 11.861),
                    (3.081 * cos(a), 3.081 * sin(a), 14.083),
                    0.112,
                )
            spindle("alloy", 0, 0, [(13.947, 3.449), (14.119, 3.449)], 44)
            spindle("ice", 0, 0, [(14.076, 3.121), (14.342, 2.429)], 44)
            # Slender entrance stanchions support a crescent eyebrow.
            angles = seq(-0.724, 0.724, 32)

            def arc(t, r, z):
                return (r * sin(t), -r * cos(t), z)

            canopy = [[arc(t, r, 4.037 + 0.262 * cos(t * 2)) for t in angles] for r in (16.166, 12.82)]
            sheet("alloy", canopy, (0, 0, -0.273))
            for r in (13.172, 14.648, 16.156):
                bar("chalk", [arc(t, r, 3.91 + 0.262 * cos(t * 2)) for t in angles], 0.137, 0.413)
            for t in (-0.68, -0.395, 0.395, 0.68):
                x, y, z = arc(t, 14.614, 4.029)
                col("alloy", x, y, 0, z, 0.154)
                col("graphite", x, y, 0, 0.521, 0.211)
                for s in (-1, 1):
                    beam("alloy", (x, y, 2.926), arc(t + 0.061 * s, 14.65, 4.066), 0.096)
            with at(y=-12.928):
                doors(7.76, 3.227, -0.112, 0.383, "navy")
                panel("marble", 0, 10.711, -1.512, 1.065, 0, 0.379)
                steps_front(0, 10.7, 0.379, -1.514, n=3)
        group("Twin forked pylons and spires")
        for x, y in ((13.7, -20), (22.8, 22)):
            with at(x, y, rot=pi / 2):
                block("slate", 0, 0, 10.838, 5.504, 4.188, 21.676)
                for s in (-1, 1):
                    with at(my=s):
                        curtain(0, 5.026, 0.255, 20.558, -2.341, 5, "navy", "iron", levels=11)
                        for z in seq(0.352, 21.188, 6):
                            panel("stone", 0, 5.014, -2.584, -1.903, z - 0.257, z + 0.144)
                    panel("chalk", s * 2.564, 1.137, -2.907, 2.883, 0.015, 23.899)
                    beam("chalk", (s * 2.581, -1.633, 12.418), (s * 3.56, -1.643, 23.641), 0.452, 0.554)
                for z in (21.109, 21.998, 22.845):
                    block("cap", 0, 0, z, 5.091, 1.261, 0.279)
                col("alloy", 0, 0, 20.822, 28.647, 0.153, 12)
                col("chalk", 0, 0, 20.763, 26.168, 0.25, 12)
        group("Lantern grid • diagonal chords and open oculus")
        # A real hole in both sets of trusses. The opening is bounded by
        # two steel compression rings with interleaved diagonal webbing.
        X, Y, R = 6.051, 1.0, 5.33

        def height(x, y):
            return 16.369 + 0.059 * x + 0.041 * y

        def strip(x0, y0, x1, y1):
            dx, dy = x1 - x0, y1 - y0
            r2 = dx * dx + dy * dy
            t = ((X - x0) * dx + (Y - y0) * dy) / r2
            q = R * R - (x0 + t * dx - X) ** 2 - (y0 + t * dy - Y) ** 2
            runs = [(0, 1)]
            if q > 0:
                s = sqrt(q / r2)
                runs = [(0, min(1, t - s)), (max(0, t + s), 1)]
            for a, b in runs:
                if b - a < 0.009:
                    continue
                u, v = x0 + a * dx, y0 + a * dy
                w, k = x0 + b * dx, y0 + b * dy
                grid_truss((u, v, height(u, v)), (w, k, height(w, k)), 0.131, 1.096, 2.051)

        for u in seq(0, 1, 13):
            y = -20 + 42 * u
            strip(mix(1.471, -16.13, u), y, mix(16.005, 24.894, u), y)
        for u in seq(0, 1, 12):
            strip(mix(1.471, 16.005, u), -20, mix(-16.13, 24.894, u), 22)
        pts = [(X + R * cos(t), Y + R * sin(t)) for t in seq(0, tau, 64)[:-1]]
        for dz in (0, 1.096):
            bar("chalk", [(x, y, height(x, y) + dz) for x, y in pts], 0.301, 0.282, closed=True)
        for i, ((x, y), (u, v)) in enumerate(cyclepairs(pts)):
            beam(
                "alloy",
                (x, y, height(x, y) + (i % 2) * 1.096),
                (u, v, height(u, v) + (1 - i % 2) * 1.096),
                0.098,
            )
        for a, b in [((1.471, -20), (4.04, -20)), ((-16.13, 22), (-16.13, 24.8))]:
            x, y = a
            beam("chalk", (x, y, height(x, y) + 0.01), (b[0], b[1], 13.47), 0.382)


def office(p, faces):
    group("Studios • brick wrapping and paired sunbreaks")
    shell(p)
    elevation(p, faces, dict(kind="pier", solid="brick", glass="slate", pitch=4.28, pier=0.46))
    # The two oblique office wings overlap in plan. Give the second wing
    # a higher waterproof course instead of coplanar exposed roof plates.
    roof_slab(p["w"], p["d"], p["h"] + (0.09 if p["id"] == "activity-2" else 0), 0)
    for edge in faces:
        with at(edge["x"], edge["y"], rot=edge["rot"]):
            for a, b in edge["spans"]:
                panel("stone", (a + b) / 2, b - a, -0.154, 0.122, p["h"], p["h"] + 0.602)
                panel("chalk", (a + b) / 2, b - a + 0.04, -0.21, 0.156, p["h"] + 0.572, p["h"] + 0.672)
    for s in (-1, 1):
        with at(my=s, y=-s * p["d"] / 2):
            for x in [-p["w"] * 0.408, p["w"] * 0.408]:
                panel("brick", x, 5.171, -0.598, 1.91, 3.468, p["h"] - 0.287)
                curtain(x, 0.781, 4.237, p["h"] - 0.553, -0.738, 1, "navy", levels=6)
                for z in seq(3.489, p["h"] - 0.397, 3):
                    panel("stone", x, 5.456, -0.742, 1.527, z - 0.126, z + 0.183)


def gym(p):
    W, D = p["w"], p["d"]
    A, B = W / 2, D / 2
    group("Hall • continuous slab and red masonry abutments")
    block("skirt", 0, 0, 0.38, W, D, 0.76)
    block("graphite", 0, 0, 6.87, W - 3.85, D - 4.153, 12.52)
    for s in (-1, 1):
        with at(my=s, y=-B * s):
            curtain(0, W - 0.137, 0.46, 13.263, 1.782, 55, "slate", "metal", levels=6)
            for x in seq(-A + 1.068, A - 1.068, 12):
                panel("graphite", x, 0.254, 0.691, 2.082, 0.24, 13.826)
            for t in (-1, 1):
                panel("terracotta", t * (A - 7.026), 14.033, -0.07, 3.169, 0.01, 5.421)
                for x in seq(1.49, 12.621, 4):
                    curtain(t * (A - x), 1.318, 2.185, 4.081, -0.193, 2, "navy")
                for z in (0.362, 2.008, 4.33):
                    panel("stone", t * (A - 7.027), 14.079, -0.186, 0.255, z - 0.14, z + 0.12)
            for z in (5.429, 8.712, 12.325):
                panel("chalk", 0, W + 0.182, -0.738, 2.203, z - 0.212, z + 0.229)
            for i, (a, b) in enumerate(pairs(seq(-A, A, 12))):
                x = (a + b) / 2
                fins(x, b - a - 0.047, 5.977, 11.826, -0.817, 0.754, 0.582, "cream")
                panel("cap", a, 0.153, -0.463, 0.118, 5.216, 12.67)
                panel("stone", b - 0.226, 0.274, -0.381, 0.953, 5.372, 12.481)
            curtain(0, 21.34, 0.318, 5.229, -0.34, 14, "navy", "metal", levels=3)
            doors(7.421, 3.391, -0.56, 0.277, "slate")
            panel("chalk", 0, 22.041, -2.973, 1.862, 4.809, 5.353)
            steps_front(0, 19.659, 0.306, -0.684, n=2)
            for x in (-9.466, 9.466):
                col("chalk", x, -2.431, 0, 5.008, 0.248)
            panel("stone", 0, 24.12, -1.026, 1.872, 0, 0.201)
            for x in (-21.256, 21.256):
                panel("terracotta", x, 10.185, -0.176, 2.136, 0.068, 5.236)
                curtain(x, 7.811, 2.117, 3.637, -0.322, 6, "navy")
    group("Steps • landing and return stair")
    for s in (-1, 1):
        with at(s * A, 0, rot=s * pi / 2):
            panel("terracotta", 0, D, -0.011, 2.36, 0.12, 6.193)
            panel("limestone", 0, D - 0.647, 0.175, 3.133, 6.192, 13.421)
            curtain(0, 17.164, 0.321, 4.812, -0.185, 13, "navy", "metal", levels=2)
            doors(7.829, 3.071, -0.246, 0.212, "slate")
            panel("terracotta", 0, 19.597, -3.913, 0.921, 5.786, 6.946)
            panel("chalk", 0, 19.788, -4.057, 0.457, 6.91, 7.151)
            curtain(0, 17.923, 6.971, 12.382, 0.017, 13, "slate", "metal", levels=3)
            for x in (-8.93, 8.93):
                panel("stone", x, 0.712, -3.78, 0.31, 0.076, 12.685)
            for sign in (-1, 1):
                with at(mx=sign):
                    for z in (1.066, 4.92, 8.92, 12.337):
                        panel("chalk", 17.669, 16.424, -0.573, 1.59, z - 0.122, z + 0.178)
                    panel("brick", 18.363, 12.387, -0.132, 0.619, 5.118, 13.551)
                    for x in seq(14.217, 22.753, 4):
                        curtain(x, 0.735, 6.416, 12.32, -0.288, 1, "navy", levels=3)
                    # The double run tracks the short face, outside the central door.
                    with at(9.527, -2.347, rot=pi / 2):
                        panel("stone", 0, 3.693, -1.887, 0.42, 0, 6.215)
                        panel("brick", 0, 3.75, -8.775, -7.264, 0, 3.119)
                        steps_front(0, 3.218, 3.119, -8.789, run=5.43, n=18)
                        with at(0, -1.872, 3.115):
                            steps_front(0, 3.217, 3.1, run=5.427, n=18)
                        panel("brick", -1.787, 0.284, -7.356, -1.629, 0, 3.275)
                        panel("stone", 0, 3.654, -7.399, -1.647, 2.876, 3.154)
    group("Flying eaves • curved deck and round-column bearings")
    L = A + 3.52
    R = B + 5.711

    def z(x, y):
        return 16.201 + 1.457 * sin(0.0687 * x) + 0.74 * x / L + 0.517 * (1 - (y / R) ** 2)

    xs = seq(-L, L, 42)
    ys = seq(-R, R, 18)

    def wave(height):
        return [[(x, y, z(x, y) + height) for x in xs] for y in ys]

    sheet("tile", wave(0.216), (0, 0, -0.354), smooth=True)
    sheet("oyster", wave(-0.109), (0, 0, -0.274), smooth=True)
    for x in seq(-L, L, 103):
        bar("roll", [(x, y, z(x, y) + 0.224) for y in ys], 0.101, 0.093)
    for sign in (-1, 1):
        end = sign * L
        bar("chalk", [(end, y, z(end, y) - 0.257) for y in ys], 0.412, 1.273)
        bar("alloy", [(end, y, z(end, y) + 0.448) for y in ys], 0.469, 0.184)
        v = sign * R
        bar("chalk", [(x, v, z(x, v) - 0.248) for x in xs], 0.378, 1.214)
        bar("alloy", [(x, v, z(x, v) + 0.396) for x in xs], 0.437, 0.136)
        for v in (sign * (B + 1.76), sign * (B + 4.171)):
            bar("cap", [(x, v, z(x, v) - 0.501) for x in xs], 0.319, 0.427)
        y = sign * (B + 1.763)
        for x in seq(-A + 0.38, A - 0.38, 12):
            top = z(x, y)
            spindle(
                "chalk",
                x,
                y,
                [(0, 0.58), (0.301, 0.58), (0.441, 0.439), (top - 2.32, 0.376), (top - 0.399, 0.886)],
                16,
            )
            for side in (-1, 1):
                beam(
                    "chalk",
                    (x, y, top - 2.561),
                    (x + side * 1.246, y, z(x + side * 1.246, y) - 0.581),
                    0.276,
                    0.319,
                )
            beam("cap", (x, y, top - 0.787), (x, y - sign * 3.01, top - 0.733), 0.273, 0.697)
            beam("chalk", (x, y, top - 3.617), (x, y - sign * 2.351, top - 0.737), 0.154, 0.176)
            beam("metal", (x, y, 12.185), (x, y - sign * 2.718, 12.185), 0.162, 0.152)
    for x in seq(-A, A, 12):
        grid_truss(
            (x, -B - 1.781, z(x, -B - 1.781) - 1.824),
            (x, B + 1.781, z(x, B + 1.781) - 1.824),
            0.121,
            1.391,
            2.817,
        )


def dining(p, faces):
    if p["kind"] != "hall":
        group("Refectory services • kitchen and deliveries")
        shell(p)
        elevation(p, faces, dict(kind="stack", solid="terracotta", glass="slate", pier=0.428, pitch=4.237))
        # The two kitchen wings meet at a right angle.
        roof_slab(p["w"], p["d"], p["h"] + (0.071 if p["id"] == "north-dining-rear-2" else 0))
        for x in seq(-p["w"] * 0.281, p["w"] * 0.281, 4):
            block("nickel", x, 0, p["h"] + 0.533, 2.438, 3.071, 1.079)
            spindle("graphite", x, 0, [(p["h"] + 1.066, 0.994), (p["h"] + 1.207, 0.996)], 20)
            for t in seq(0, tau, 8)[:-1]:
                beam(
                    "metal",
                    (x, 0, p["h"] + 1.196),
                    (x + 0.93 * cos(t), 0.93 * sin(t), p["h"] + 1.196),
                    0.047,
                )
        return
    group("Refectory • brick spine and return galleries")
    block("brick", -20, 2.491, 8.36, 36, 31.78, 16.72)
    block("stone", -20, 2.487, 16.843, 36.47, 32.247, 0.397)
    block("rust", 12.586, 1.241, 7.746, 32.118, 20.848, 15.492)
    for side in (-1, 1):
        with at(-20, 2.491 - side * 15.89, my=side):
            for j in range(4):
                z = 0.251 + j * 4.108
                curtain(0, 34.756, z + 0.626, z + 3.589, -0.146, 23, "slate", "metal", True)
                panel("chalk", 0, 36.331, -0.556, 0.161, z - 0.159, z + 0.177)
            for x in seq(-17.85, 17.85, 10):
                panel("terracotta", x, 0.478, -0.394, 0.049, 0.156, 16.642)
    with at(-38, 2.49, rot=-pi / 2):
        for j in range(4):
            z = 0.224 + j * 4.116
            curtain(0, 24.318, z + 0.734, z + 3.311, -0.148, 14, "navy", "bronze", True)
            panel("stone", 0, 31.864, -0.208, 0.32, z - 0.134, z + 0.326)
        doors(5.234, 3.262, -0.329, 0.219)
        for x in seq(-12.253, 12.253, 8):
            panel("terracotta", x, 0.435, -0.386, 0.211, 0.187, 16.746)
    with at(13.392, 11.665, rot=pi):
        for j in range(4):
            z = 0.309 + j * 3.816
            curtain(0, 29.621, z + 0.582, z + 3.288, -0.155, 19, "slate", "metal", True)
            panel("stone", 0, 30.813, -0.496, 0.318, z - 0.204, z + 0.295)
        for x in seq(-14.27, 14.27, 8):
            panel("stone", x, 0.447, -0.383, 0.673, 0.171, 15.51)
    group("Crescent dining room • curved ribbons")
    # Each row follows the full-depth cambered façade instead of laying
    # a single flat sheet of windows across the dining hall.
    trace = [
        (-36, -12.901),
        (-16, -14.7),
        (-9, -16.89),
        (-1, -18.26),
        (6, -18.78),
        (14, -17.83),
        (20, -16.24),
        (26, -12.86),
        (30, -9.46),
        (34, -6.24),
        (36, -4.78),
    ]
    prism("shadow", trace + [(35, 3), (-35, 4.82)], 0.078, 15.476)
    for a, b in pairs(trace):
        fr, span = curved_edge((a, b))
        with fr:
            for j in range(4):
                z = 0.104 + j * 3.855
                panel("brick", 0, span + 0.072, -0.404, 0.436, z, z + 1.046)
                curtain(
                    0, span, z + 1.011, z + 3.758, -0.171, max(3, round(span / 1.417)), "warm", "iron", True
                )
                panel("chalk", 0, span + 0.218, -0.661, 0.157, z + 3.561, z + 3.879)
            for x in seq(-span / 2, span / 2, max(1, round(span / 4.169)))[:-1]:
                panel("stone", x, 0.461, -0.721, 0.537, 0.151, 15.593)
                panel("skirt", x, 0.623, -0.792, 0.612, 0, 0.639)
            panel("brick", 0, span + 0.124, -0.189, 0.611, 15.398, 16.878)
    group("Brick gate • portal medallion, colonnade and projecting rafters")
    with at(39.927, 1.65, rot=pi / 2):
        block("terracotta", 0, 5.441, 8.336, 14.821, 10.991, 16.672)
        curtain(0, 13.59, 0.179, 15.562, -0.244, 10, "navy", "bronze", levels=8)
        doors(5.383, 3.625, -0.481, 0.358, "warm")
        for side in (-1, 1):
            with at(mx=side):
                panel("terracotta", 5.209, 3.966, -0.903, 2.729, 0.264, 17.058)
                curtain(5.207, 1.805, 0.573, 7.621, -1.045, 2, "aqua", "metal", levels=3)
                curtain(5.207, 1.001, 9.137, 12.04, -1.041, 2, "navy")
                for z in (3.17, 7.259, 11.431, 15.615):
                    panel("limestone", 5.207, 4.163, -1.214, 0.024, z - 0.232, z + 0.207)
                col("chalk", 2.515, -1.742, 0.201, 6.417, 0.34)
                panel("chalk", 2.872, 0.511, -1.416, -0.128, 6.211, 19.692)
                block("stone", 2.831, 1.511, 17.869, 0.478, 6.584, 0.498)
                block("chalk", 2.831, 1.603, 19.936, 0.592, 9.835, 0.686)
                panel("stone", 2.762, 0.613, -1.632, -0.321, 8.915, 9.443)
        panel("brick", 0, 5.21, -1.026, 0.424, 9.302, 17.713)
        panel("stone", 0, 5.112, -1.251, -0.011, 9.17, 9.576)
        panel("limestone", 0, 5.692, -1.288, 0.145, 17.452, 17.795)
        disk("chalk", 0, -1.162, 14.082, 0.901, 0.292, 36)
        disk("brick", 0, -1.327, 14.082, 0.737, 0.09, 36)
        ring("chalk", 0, -1.364, 14.082, 0.53, 0.073, 28)
        for i in range(8):
            a = tau * i / 8
            beam("chalk", (0, -1.368, 14.082), (0.508 * cos(a), -1.368, 14.082 + 0.508 * sin(a)), 0.085)
        panel("chalk", 0, 8.125, -4.083, 0.077, 5.997, 6.373)
        panel("chalk", 0, 8.217, -4.307, -3.869, 6.114, 7.196)
        panel("stone", 0, 8.334, -4.411, -3.794, 7.134, 7.285)
        for x in seq(-3.526, 3.526, 8):
            panel("nickel", x, 0.083, -3.798, 0.036, 5.73, 6.171)
        panel("cap", 0, 8.889, -4.139, 0.319, 0, 0.347)
        steps_front(0, 8.877, 0.36, -4.143, n=2)
        for y in seq(-4.169, 7.935, 7):
            block("chalk", 0, y, 20.302, 8.521, 0.342, 0.499)
        for x in (-2.871, 2.871):
            block("chalk", x, 1.882, 20.214, 0.541, 12.433, 0.479)
    group("Arced roof and the glazed longitudinal monitor")
    # The rear roof stops short of the service corner.
    leading = [
        (-42, -13.496),
        (-34, -14.629),
        (-15, -16.283),
        (6, -20.366),
        (22, -17.072),
        (32, -11.067),
        (41, -3.871),
    ]
    for sign, run in [
        (-1, leading),
        (1, [(-1.95, 13.234), (18.912, 12.722), (29.318, 10.635), (39.222, 6.487)]),
    ]:
        folds = [
            (mix(x, u, t), mix(y, v, t))
            for (x, y), (u, v) in pairs(run)
            for t in seq(0, 1, max(2, round((u - x) / 0.349)))[:-1]
        ] + [run[-1]]
        arr = [(x, y, 16.912) for x, y in folds]
        spine = [(x, 1.648 + sign * 1.47, 19.902) for x, y in folds]
        sheet("tile", [arr, spine] if sign == -1 else [spine, arr], (0, 0, -0.324))
        bar("chalk", arr, 0.381, 0.451)
        bar("alloy", spine, 0.381, 0.311)
        for i, ((x, y, z), (_, v, u)) in enumerate(zip(arr, spine)):
            beam("roll" if i % 5 else "clinker", (x, y, z + 0.014), (x, v, u + 0.016), 0.094, 0.101)
    block("slate", -0.5, 1.648, 19.879, 83, 3.088, 0.247)
    for sign in (-1, 1):
        block("limestone", -0.5, 1.648 + sign * 1.506, 19.918, 83.411, 0.285, 0.571)
    for x in seq(-41.88, 40.87, 43):
        block("chalk", x, 1.648, 20.065, 0.197, 3.414, 0.202)
    for x in seq(-34.626, 29.718, 10):
        block("stone", x, 1.648, 17.379, 0.418, 2.839, 5.173)
