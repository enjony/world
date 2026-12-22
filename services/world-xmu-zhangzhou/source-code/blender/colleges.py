"""Buildings along the lake. Distinct terminations for each department."""


def curtain_drum(r, h, n=36, tone="aqua", rise=0):
    # Taper the mullions with the floor plates. Each bay is oriented
    # along its own chord with a shared radial edge on both neighbours.
    spindle("shadow", 0, 0, [(0, r - 0.212), (h, r + rise - 0.212)], n)
    for j in range(n):
        a, b = (j - 0.5) * tau / n, (j + 0.5) * tau / n
        with at(rot=j * tau / n):
            w = 2 * r * sin(pi / n)
            y = -r * cos(pi / n)
            v = -(r + rise) * cos(pi / n)
            width = 2 * (r + rise) * sin(pi / n)
            surface = [
                [(-w / 2, y, 0.21), (w / 2, y, 0.21)],
                [(-width / 2, v, h - 0.19), (width / 2, v, h - 0.19)],
            ]
            sheet([tone, tone, "algae" if tone == "aqua" else "blue", tone][j % 4], surface, (0, 0.093, 0))
            beam(
                "nickel",
                (-w / 2, y - 0.018, 0.16),
                (-width / 2, v - 0.018, h - 0.166),
                0.083,
                0.138,
                up=(0, -1, 0),
            )
    for j, z in enumerate(seq(0.214, h - 0.224, max(2, int(h / 1.63)))):
        a = r + rise * z / h
        spindle("alloy", 0, 0, [(z - 0.064, a + 0.039), (z + 0.064, a + 0.039)], n, pi / n, smooth=False)
    spindle("skirt", 0, 0, [(0, r + 0.11), (0.264, r + 0.106)], n)
    spindle(
        "cap",
        0,
        0,
        [(h - 0.266, r + rise + 0.28), (h + 0.046, r + rise + 0.28), (h + 0.137, r + rise + 0.16)],
        n,
    )


def gable_screen(p, s):
    d, h, r = p["d"], p["h"], p["rise"]
    with at(s * p["w"] / 2, rot=s * pi / 2, mx=s):
        group("Asymmetric folded glazed gable")
        block("stone", 0, 0.604, (h - 0.041) / 2, d - 0.21, 1.24, h - 0.041)
        # A slender vertical window continues into the glazed apex.
        curtain(-d * 0.19, 3.49, 0.39, h - 0.543, -0.412, 3, "aqua", "metal", levels=11)
        for f in range(4):
            z = 0.74 + f * 3.76
            curtain(-d * 0.37, 3.114, z, z + 2.34, -0.316, 3, "navy", "metal", True)
            for a in (0.91, 2.274, 4.351):
                curtain(a, 0.62, z + 0.082, z + 1.66, -0.162, 1, "fir", "metal")
            panel("chalk", -d * 0.332, d * 0.322, -0.509, 0.331, z - 0.47, z - 0.094)
        panel("chalk", -0.351, 0.418, -0.555, 0.387, 0.15, h + r + 0.704)
        elev(
            "fir",
            [
                (-d / 2, h - 1.075),
                (d / 2, h - 1.075),
                (d / 2, h - 0.196),
                (0, h + r - 0.168),
                (-d / 2, h - 0.196),
            ],
            -0.556,
            0.051,
        )
        for x in seq(-d / 2 + 0.081, d / 2 - 0.081, 12):
            z = h + r * (1 - abs(2 * x / d))
            panel("metal", x, 0.079, -0.598, -0.406, h - 1.094, z - 0.121)
        for z in seq(h - 0.914, h + r - 0.907, 4):
            width = d * min(1, 1 - (z - h + 0.139) / r)
            panel("nickel", 0, width, -0.598, -0.484, z - 0.051, z + 0.062)
        for side in (-1, 1):
            beam(
                "chalk",
                (0, -0.662, h + r + 0.199),
                (side * (d / 2 + 0.44), -0.662, h - 0.027),
                0.586,
                0.492,
            )
        panel("chalk", 0, d + 0.041, -0.675, 0.083, h - 1.403, h - 1.067)
        for a in (-d / 2, d / 2):
            panel("limestone", a, 0.44, -0.473, 0.961, 0.12, h)
        panel("brick", 0, d - 0.145, -0.275, 0.314, 0.236, 1.22)


def common_room(p, faces):
    group("Court link • tapered glass rotundas")
    w, d, h = p["w"], p["d"], p["h"]
    length = w - 13.01
    block("limestone", 0, 0, h * 0.511, length, d * 0.776, h * 0.95)
    block("cap", 0, 0, h - 0.172, w * 0.776, d + 0.518, 0.438)
    for s in (-1, 1):
        with at(s * (w / 2 - 6.36), 0):
            curtain_drum(7.418, 10.812, 36, "aqua", -0.941)
            spindle("alloy", 0, 0, [(10.848, 6.741), (11.451, 5.226), (11.546, 1.213)], 36)
            for x in seq(-2.87, 2.87, 5):
                block("stone", x, 0, 12.448, 0.289, 0.351, 3.182)
        with at(y=-d / 2 * s, my=s):
            for i in range(4):
                z = 0.36 + i * 3.347
                panel("chalk", 0, length - 0.94, -0.294, 1.977, z - 0.24, z + 0.117)
                curtain(0, length - 0.682, z + 0.087, z + 3.184, 0.861, 12, "green", "nickel", True)
            for x in seq(-length / 2 + 0.27, length / 2 - 0.27, 5):
                block("chalk", x, 0.061, h / 2, 0.337, 0.624, h)
    with at(y=-d / 2):
        doors(4.346, 2.88, 0.345, 0.239, "aqua")
        panel("stone", 0, 7.083, -1.66, 1.084, 3.173, 3.424)
        steps_front(0, 6.277, 0.24, n=2)


def research_end(p, q, key):
    x, y, d, a = side_frame(p, q)
    h = p["h"]
    with at(x, y, rot=a):
        panel("brick", 0, d, 0.116, 2.762, 0.082, h - 0.021)
        if key == "technology":
            # The brick spandrel wraps the side. Slender aligned lights
            # terminate in a deep strip of metal shutters.
            curtain(-0.28 * d, 2.78, 0.542, h - 0.779, -0.121, 3, "aqua", "nickel", levels=p["levels"] * 2)
            for v in seq(0.236, h - 0.417, p["levels"]):
                panel("chalk", -0.28 * d, 3.41, -0.296, 0.451, v - 0.143, v + 0.174)
            for j in range(3):
                curtain(2 + j * 1.36, 0.728, h * 0.508, h * 0.66, -0.153, 1, "navy")
            fins(3.32, 4.082, h * 0.51, h * 0.652, -0.315, 0.38, 0.316, "stone")
        else:
            # Deep end galleries seen through the library's lotus axis.
            for j in range(p["levels"]):
                z = 0.236 + j * (h - 0.21) / p["levels"]
                panel("stone", 0, d + 0.44, -0.936, 0.882, z - 0.203, z + 0.127)
                curtain(0, d * 0.764, z + 0.129, z + 3.113, -0.128, 10, "slate", "metal", True)
                if j:
                    railing(0, d - 0.214, -0.604, z + 0.099)
            for s in (-1, 1):
                panel("chalk", s * (d / 2 - 0.363), 0.438, -0.823, 0.061, 0.093, h - 0.088)
            if q == 1:
                doors(d * 0.336, 3.069, -0.375, 0.212)
                steps_front(0, d * 0.441, 0.208, -0.61)


def lake_tower(p, key):
    tech = key == "technology"
    w, d, h = (9.6, 8.4, 30.5) if tech else (7.3, 8.1, 29.3)
    x = (p["w"] - d) / 2 + (0.248 if tech else 0.446)
    y = (-1 if tech else 1) * (p["d"] - w) / 2
    group("Inclined glass lantern" if tech else "Exposed lift and split pinnacles")
    with at(x, y, rot=pi / 2):
        if tech:
            stairs_tower(w, d, h - 4.76, 7, "aqua", slant=4.75)
            panel("cap", 0, w + 0.91, -d / 2 - 0.692, d / 2 + 0.18, 21.329, 21.635)
            for k in range(6):
                z = 2.209 + k * 3.232
                panel("chalk", -w * 0.399, 0.446, -d / 2 - 0.357, -d / 2 + 0.091, z - 0.812, z + 0.662)
        else:
            stairs_tower(w, d, h - 1.707, 7, "aqua", top_open=True)
            for s in (-1, 1):
                panel("stone", s * w * 0.49, 0.543, -d / 2 - 0.315, d / 2 + 0.32, 0.073, h + 0.528)
                col("alloy", s * w * 0.37, -d * 0.385, h - 0.268, h + 1.288, 0.077)
            for i in range(2):
                panel(
                    "chalk",
                    0,
                    w + 0.143,
                    -d * 0.57,
                    -d * 0.499,
                    h - 0.346 + i * 0.478,
                    h - 0.121 + i * 0.478,
                )
        with at(y=-d / 2):
            doors(3.393, 3.154, -0.371, 0.23, "aqua")
            panel("alloy", 0, 4.712, -1.741, 0.069, 3.427, 3.644)
            for s in (-1, 1):
                beam("metal", (s * 1.874, -1.62, 3.551), (s * 1.874, 0.127, 4.523), 0.059)
            steps_front(0, 4.394, 0.226, -0.641, n=2)


def college_wing(p, faces, key):
    id = p["id"]
    if id == "economics-south-1":
        return common_room(p, faces)
    if key == "biochem":
        return lab(p, faces)
    w, d, h, r = p["w"], p["d"], p["h"], p["rise"]
    tech = key == "technology"
    arts = key == "humanities"
    econ = key == "economics"
    glazed = "glass" in id
    tower = id in ("technology-glass-2", "humanities-2")
    group("White stringcourses and ventilated office galleries")
    shell(p)
    reserve = None
    if tower:
        reserve = {
            0 if tech else 2: [(w / 2 - 8.662, w / 2 + 0.1) if tech else (-w / 2 - 0.1, -w / 2 + 8.432)]
        }
    style = dict(
        kind="ribbon" if not econ else "pier",
        solid="brick" if arts or tech else "limestone",
        recess=0.719 if glazed else 1.967 if arts else 1.342,
        shade=not econ,
        glass="aqua" if tech or econ else "slate",
        pitch=5.336,
        pier=0.438,
    )
    elevation(p, faces, style, exclude=(1, 3), reserve=reserve)
    for q in (1, 3):
        if econ and r:
            gable_screen(p, 1 if q == 1 else -1)
        elif faces[q]["spans"]:
            research_end(p, q, key)
        else:
            x, y, span, a = side_frame(p, q)
            with at(x, y, rot=a):
                panel("brick", 0, span, 0.196, 2.498, 0.189, h - 0.118)
    group("Pitched classroom roof" if r else "Flat research terrace")
    if r:
        if econ:
            gable_roof(w, d, h, r, 0.774, 0.136, skylight=True)
        else:
            hip_roof(w, d, h, r, 0.137)
    else:
        roof_slab(w, d, h, 0.62)
        block("cap", 0, 0.762, h + 0.762, w * 0.417, d * 0.442, 1.526)
        block("chalk", 0, 0.762, h + 1.54, w * 0.423, d * 0.51, 0.149)
        if arts:
            # Three carved arcade bays in the connecting bridge.
            for face in [faces[0], faces[2]]:
                with at(0, face["y"], rot=face["rot"]):
                    for a, b in face["spans"]:
                        n = max(1, round((b - a) / 4.33))
                        span = (b - a) / n
                        if span < 1.018:
                            continue
                        for i in range(n):
                            with at(a + span * (i + 0.5), -0.7):
                                for k in (1, 2):
                                    z = (h - 0.2) / 3 * k + 0.2
                                    arch(
                                        "brick",
                                        span - 0.719,
                                        z + 2.273,
                                        1.23,
                                        z + 3.957,
                                        -0.168,
                                        0.776,
                                        "stone",
                                    )
                                panel("terracotta", -span / 2, 0.757, -0.189, 0.831, 0.232, h)
    if tower:
        lake_tower(p, key)
        if arts:
            # Photograph 25: open circulation across the forecourt at the
            # third floor, behind the tall lift. Both lane widths are fixed
            # by the intersecting wings at the bridge centreline.
            group("Covered crossing • west and east galleries")
            with at(w / 2 - 4.4, 0, rot=pi / 2):
                for a, b in [(-18.5, -7.264), (7.267, 32.9)]:
                    L = b - a
                    with at((a + b) / 2):
                        block("stone", 0, 0, 11.337, L, 3.937, 0.379)
                        block("chalk", 0, 0, 14.942, L + 0.117, 4.213, 0.264)
                        for sign in (-1, 1):
                            for x in seq(-L / 2 + 0.21, L / 2 - 0.21, max(2, round(L / 3.242))):
                                block("chalk", x, sign * 1.626, 13.114, 0.283, 0.293, 3.712)
                            railing(0, L - 0.13, sign * 1.68, 11.476)


def lab(p, faces):
    w, d, h = p["w"], p["d"], p["h"]
    group("Laboratories • granite stack and corner glazing")
    shell(p)
    elevation(
        p,
        faces,
        dict(kind="stack", solid="limestone", glass="navy", recess=0.78, pitch=4.435, pier=0.419),
        exclude=(1, 3),
    )
    corner_posts(p, "limestone")
    for s in (-1, 1):
        with at(0, -s * d / 2, my=s):
            # Horizontal lintels return as narrow vents near the core.
            for j in range(1, 9):
                z = 0.2 + j * (h - 0.2) / 9
                panel("chalk", 0, w + 0.312, -0.428, 0.52, z - 0.247, z + 0.124)
            for i in (-1, 1):
                with at(mx=i):
                    panel("limestone", 0.298 * w, 2.418, -0.509, 0.414, 0.276, h - 0.51)
                    for j in range(9):
                        z = 1.204 + j * (h - 0.2) / 9
                        curtain(0.298 * w, 0.607, z, z + 1.774, -0.646, 1, "deep")
        with at(s * w / 2, 0, rot=s * pi / 2):
            group("Lake lift • continuous glazed spine" if s > 0 else "North staircase")
            panel("limestone", 0, d - 0.127, -0.031, 2.694, 0.207, h - 0.045)
            screen = 5.046 if s > 0 else 3.347
            curtain(
                0,
                screen,
                0.247,
                37.33 if s > 0 else h - 0.573,
                -0.606,
                5 if s > 0 else 3,
                "navy",
                "metal",
                levels=20 if s > 0 else 17,
            )
            for sign in (-1, 1):
                with at(mx=sign):
                    panel("stone", screen / 2 + 0.37, 0.742, -0.786, 0.695, 0.17, h + 0.091)
                    panel("chalk", d / 2 - 0.42, 0.594, -0.419, 0.722, 0.178, h + 0.511)
                    for j in range(1, 9):
                        z = j * (h - 0.24) / 9
                        panel("cap", (screen + d) / 4, (d - screen) * 0.5, -0.323, 0.151, z, z + 0.131)
                        panel("navy", 0.443 * d, 0.761, -0.146, 0.062, z - 0.244, z)
            if s > 0:
                for j in range(10):
                    z = 0.79 + 3.596 * j
                    panel("alloy", 0, 5.27, -0.676, -0.386, z - 0.096, z + 0.042)
                panel("slate", 0, d - 0.174, -0.826, 0.246, 3.861, 6.122)
                for x in seq(-6.37, 6.37, 10):
                    panel("nickel", x, 0.091, -0.904, 0.076, 3.771, 6.147)
                doors(4.781, 3.379, -0.961, 0.364, "navy")
                steps_front(0, 6.717, 0.399, -0.923, n=3)
                panel("graphite", 0, 8.478, -3.557, 0.063, 3.784, 3.947)
                panel("zinc", 0, 8.559, -3.599, -0.063, 3.932, 4.085)
                for x in (-3.448, 3.448):
                    beam("metal", (x, -3.17, 4.025), (x, 0.057, 5.861), 0.081, 0.11)
                for sign in (-1, 1):
                    panel("chalk", sign * 3.044, 0.834, -0.794, 4.028, h - 0.04, 37.943)
                    panel("stone", sign * 3.044, 0.828, 0.313, 7.354, h - 0.103, 36.108)
                block("chalk", 0, 1.787, 37.818, 7.06, 6.06, 0.497)
                block("graphite", 0, 2.128, 36.971, 5.747, 4.607, 0.606)
            else:
                for j in range(9):
                    for sign in (-1, 1):
                        curtain(
                            sign * 4.173,
                            2.796,
                            0.89 + j * 3.566,
                            2.96 + j * 3.566,
                            -0.222,
                            3,
                            "slate",
                            "nickel",
                            True,
                        )
    group("Service deck • open colonnade and floating cap")
    roof_slab(w, d, h, 0.74)
    block("chalk", 0, 0, h + 0.334, w + 1.342, d + 1.811, 0.387)
    block("graphite", -0.765, 0, h + 1.063, w * 0.661, d * 0.53, 2.112)
    for s in (-1, 1):
        for x in seq(-w / 2 + 0.353, w / 2 - 0.341, 8):
            block("cap", x, s * (d / 2 - 0.532), h + 1.12, 0.288, 0.369, 2.244)
        block("limestone", 0, s * (d / 2 - 0.271), h + 2.02, w + 2.187, 1.488, 0.327)
    for x in seq(-w / 2 - 0.354, w / 2 + 0.397, 14):
        block("chalk", x, 0, h + 2.052, 0.198, d + 1.104, 0.288)
    block("cap", -1.472, 0, h + 2.172, w * 0.732, d * 0.71, 0.336)
