"""An exposed run is split at an entrance before repeated details are placed."""


def elevation(p, faces, style, *, base=0.2, exclude=(), reserve=None, door_side=0):
    for face in faces:
        side = face["side"]
        if side in exclude:
            continue
        with at(face["x"], face["y"], rot=face["rot"]):
            spans = face["spans"]
            if reserve and side in reserve:
                for a, b in reserve[side]:
                    spans = [
                        v for l, h in spans for v in [(l, min(a, h)), (max(b, l), h)] if v[1] - v[0] > 0.08
                    ]
            for l, h in spans:
                run = h - l
                if run < 1.71:
                    panel("stone", (l + h) / 2, run, -0.004, 1.96, base, p["h"] - 0.018)
                    continue
                count = max(1, round(run / style.get("pitch", 4.37)))
                if side == door_side and run > 8 and count % 2 == 0:
                    count += 1
                with at((l + h) / 2):
                    stack(p, run, count, base, style, side == door_side and l < 0 < h and run > 6, side)


def stack(p, width, n, base, style, entry, side):
    top = p["h"]
    floor = (top - base) / p["levels"]
    pitch = width / n
    brick = style.get("solid", "limestone")
    glass = style.get("glass", "slate")
    bay_style = style.get("kind", "pier")
    short = side % 2 == 1
    # Corners are shared by the adjacent faces. Front piers are kept
    # separate from the window-wall system inside the gallery.
    gallery = style.get("recess", 1.34 if not short else 0.51)
    axis = pitch * 0.5 - width * 0.5
    pier = style.get("pier", 0.58)
    for i in range(p["levels"]):
        bottom = base + floor * i
        band = bottom + floor
        ground = i == 0
        ashlar = "sand" if style.get("sand") and ground else brick
        opening = bay_style in ("main-1", "main-4") and (
            ground or (bay_style == "main-4" and i == p["levels"] - 2)
        )
        deep = bay_style in (
            "classroom",
            "pier",
            "residence",
            "main-1",
            "main-4",
            "brickwork",
            "stack",
            "ribbon",
        )
        open_ground = ground and bay_style in ("ribbon", "stack", "pier")
        gallery_y = gallery + (0.34 if open_ground else 0)
        if opening:
            gallery_y = max(1.7, gallery_y)
        panel("cap", 0, width + 0.067, -0.237, 0.831, band - 0.23, band - 0.042)
        panel("chalk", 0, width + 0.029, -0.276, 0.491, band - 0.103, band + 0.029)
        if bay_style == "ribbon" and not short:
            panel("chalk", 0, width, -0.62, 0.96, band - 0.491, band - 0.219)
            panel("stone", 0, width, -0.638, 0.383, band - 0.554, band - 0.448)
        if bay_style == "stack" and not short:
            panel("stone", 0, width, -0.235, 0.62, band - 0.69, band - 0.217)
        for j in range(n):
            x = axis + j * pitch
            door = ground and entry and j == n // 2
            with at(x):
                window_w = min(pitch - 0.317, pitch * (0.825 if not short else 0.625))
                z0 = bottom + (0.66 if not short else 0.81)
                z1 = band - (0.72 if short else 0.63)
                edge = gallery_y + 0.296
                if door:
                    window_w = pitch - 0.547
                    z0 = bottom
                    z1 = band - 0.492
                # No continuous cladding behind a window or across a threshold.
                for s in (-1, 1):
                    panel(
                        ashlar,
                        s * (pitch + window_w) / 4,
                        (pitch - window_w) / 2,
                        gallery_y,
                        edge,
                        bottom,
                        band - 0.182,
                    )
                if door:
                    with at(y=gallery_y):
                        doors(window_w, z1 - z0, 0.06, z0)
                else:
                    panel(ashlar, 0, window_w, gallery_y, edge, bottom, z0)
                    curtain(
                        0,
                        window_w,
                        z0,
                        z1,
                        gallery_y + 0.064,
                        3 if window_w > 2.33 else 2,
                        glass,
                        "iron" if not style.get("brass") else "bronze",
                        True,
                    )
                    panel(
                        "cap", 0, window_w + 0.178, gallery_y - 0.156, edge - 0.081, z0 - 0.072, z0 + 0.016
                    )
                panel(ashlar, 0, window_w, gallery_y, edge, z1, band - 0.181)
                gap = pitch - pier
                if opening:
                    arch(
                        "brick" if ground else "limestone",
                        gap,
                        bottom + floor * 0.612,
                        min(floor * 0.28, gap * 0.421),
                        band - 0.172,
                        -0.103,
                        0.394,
                        "chalk",
                        0.123,
                        12,
                    )
                if deep and not ground and not short:
                    if bay_style in ("main-1", "main-4", "classroom", "residence", "brickwork"):
                        panel(
                            "brick" if bay_style != "classroom" else "stone",
                            0,
                            gap + 0.027,
                            -0.023,
                            0.253,
                            bottom,
                            bottom + 0.744,
                        )
                        panel("shade", 0, gap + 0.063, -0.093, 0.259, bottom + 0.744, bottom + 0.824)
                        block("metal", 0, 0.034, bottom + 1.043, gap + 0.091, 0.062, 0.066)
                    else:
                        railing(0, gap, 0.078, bottom, 0.986, 1.8)
                if not ground and style.get("shade") and not short:
                    fins(0, pitch - 0.199, band - 0.96, band - 0.47, -0.55, 0.65, 0.245, "aluminium")
                if open_ground and not short:
                    panel("shade", 0, gap + 0.06, -0.058, gallery_y + 0.21, band - 0.474, band - 0.116)
        for j, u in enumerate(seq(-width / 2, width / 2, n)):
            w = pier if 0 < j < n else pier * 0.57
            with at(u):
                finish = "chalk"
                if bay_style == "main-4" and 0 < i < p["levels"] - 1:
                    finish = "terracotta"
                if bay_style == "brickwork" or (opening and ground):
                    finish = "brick"
                if bay_style == "residence":
                    finish = "stone"
                if style.get("sand") and ground:
                    finish = "sand"
                if short and style.get("solid") == "brick":
                    finish = "brick"
                if open_ground and 0 < j < n and not short:
                    col("chalk", 0, 0.118, bottom + 0.172, band - 0.105, w * 0.482, 12)
                else:
                    panel(finish, 0, w, -0.106, 0.386, bottom + 0.172, band - 0.159)
                panel("stone", 0, w + 0.081, -0.164, 0.411, bottom, bottom + 0.179)
                if deep and bay_style not in ("stack", "ribbon"):
                    panel("cap", 0, w + 0.133, -0.191, 0.446, band - 0.414, band - 0.219)


def corner_posts(p, trim="stone"):
    for s in (-1, 1):
        for t in (-1, 1):
            block(
                trim,
                s * (p["w"] / 2 - 0.24),
                t * (p["d"] / 2 - 0.24),
                p["h"] / 2 + 0.047,
                0.972,
                0.972,
                p["h"] - 0.096,
            )


def library_wing(p, faces):
    w, d, h = p["w"], p["d"], p["h"]
    group("Masonry and recessed reading bays")
    shell(p)
    west = p["kind"] == "rear"
    elevation(
        p,
        faces,
        dict(kind="stack", pitch=4.9, glass="navy", recess=0.724, pier=0.739),
        exclude=(2,) if west else (),
    )
    corner_posts(p)
    if west:
        group("Lotus elevation • granite piers and light shelves")
        with at(0, d / 2, rot=pi):
            curtain(0, w - 0.31, 0.275, h - 0.286, 0.432, 34, "slate", "graphite", levels=8)
            for s in (-1, 1):
                with at(mx=s):
                    for x in (6.61, 25.42):
                        panel("limestone", x, 7.55, -0.813, 0.746, 4.565, h)
                        panel("chalk", x, 7.83, -1.013, 0.922, h - 0.267, h + 0.139)
                        panel("stone", x, 7.914, -1.08, 0.871, 4.643, 5.144)
                        for v in (x - 3.326, x, x + 3.326):
                            panel("stone", v, 0.762, -0.997, 0.922, 0.168, 4.647)
                            panel("skirt", v, 0.919, -1.039, 1.146, 0, 0.854)
                        for j in range(3):
                            z = 6.18 + j * 3.41
                            curtain(x, 3.71, z, z + 0.732, -0.943, 5, "navy")
                            panel("stone", x, 3.918, -1.149, -0.647, z - 0.169, z - 0.025)
                    for x in seq(1.04, 31.47, 16):
                        panel("stone", x, 0.116, -0.45, 0.654, 0.163, h - 0.11)
            fins(0, 64.63, 5.22, h - 0.56, -0.691, 0.71, 0.532, "cap")
            panel("chalk", 0, w + 0.103, -0.699, 0.44, 4.312, 4.632)
            panel("stone", 0, w + 0.23, -0.609, 0.33, h - 0.461, h - 0.084)
            doors(4.27, 3.947, 0.256, 0.205)
        group("Reading room • double pitched hip and comb")
        hip_roof(w, d, h, 4.56, 0.31)
        block("belly", 0, 0, 20.552, 37.6, 8.084, 3.992)
        for s in (-1, 1):
            with at(my=s):
                curtain(0, 36.775, 21.43, 22.692, -4.184, 21, "deep", "teak")
                for x in seq(-19.084, 19.084, 18):
                    block("teak", x, -4.118, 21.926, 0.257, 0.472, 1.92)
                    block("roll", x, -4.431, 22.487, 0.429, 0.927, 0.272)
        gable_roof(39.3, 8.61, 22.62, 4.28, 0.85, 0.49, oculus=True, tails=True, wall="clinker")
        for x in seq(-17.402, 17.402, 12):
            z = 26.991 + 0.45 * (x / 20) ** 10
            block("chalk", x, 0, z + 0.254, 0.149, 0.225, 0.604)
        bar("chalk", [(x, 0, 27.503 + 0.44 * (x / 20) ** 8) for x in seq(-20.6, 20.6, 30)], 0.397, 0.425)
    else:
        group("Courtyard roof and ventilated dormers")
        gable_roof(w, d, h, p["rise"], 0.429, oculus=True)
        for side in (-1, 1):
            with at(my=side):
                for x in seq(-20, 20, 4):
                    dormer(x, d, h, p["rise"])


def main_portal(p, key):
    """Full-depth vaulted entrance with a tall arched light and a setback vestibule."""
    w, d, h, r = p["w"], p["d"], p["h"], p["rise"]
    y = -d / 2
    large = key == "main-4"
    central = 7.73 if large else 6.214
    spring = 5.287 if large else 6.118
    roofline = spring + central * 0.503 + 1.137
    group("Frontispiece • voussoirs, springers and jambs")
    # This wing has a clear passage on the entrance level. The floor
    # above covers it. Floors set farther back are visible through glazing.
    block("skirt", 0, 0, 0.195, w + 0.07, d + 0.08, 0.39)
    block("stone", 0, 1.92, (h + 0.392) / 2, w - 0.39, d - 3.86, h - 0.427)
    with at(0, y):
        for s in (-1, 1):
            with at(mx=s):
                panel("limestone", (central + w) / 4, (w - central) / 2, -0.145, 4.028, 0.39, h - 0.042)
                for x in [central / 2 + 0.39, w / 2 - 0.596]:
                    panel("stone", x, 0.691, -0.51, 0.054, 0.391, h - 0.62)
                    panel("chalk", x, 0.521, -0.602, -0.343, 1.071, h - 0.98)
                    panel("cap", x, 0.915, -0.671, 0.26, 0.16, 1.068)
                    for j in range(3):
                        panel(
                            "chalk",
                            x,
                            0.925 + 0.115 * j,
                            -0.791 - 0.065 * j,
                            0.028,
                            h - 1.063 + j * 0.184,
                            h - 0.871 + j * 0.184,
                        )
                for z in seq(1.271, roofline - 0.64, 10):
                    panel("cap", w / 2 - 0.383, 0.77, -0.142, 0.252, z, z + 0.026)
                for x in (central / 2 + 0.728,):
                    block("bronze", x, -0.53, spring - 0.351, 0.221, 0.471, 0.108)
                    spindle(
                        "brass",
                        x,
                        -0.756,
                        [
                            (spring - 0.377, 0.19),
                            (spring - 0.217, 0.17),
                            (spring + 0.355, 0.225),
                            (spring + 0.442, 0.103),
                        ],
                        8,
                        smooth=False,
                    )
                    col("cream", x, -0.756, spring - 0.215, spring + 0.262, 0.213, 8)
        arch("limestone", central, spring, central * 0.5, roofline, -0.144, 3.981, "chalk", 0.302, 28)
        for s in (-1, 1):
            panel("chalk", s * (central / 2 + 0.15), 0.303, -0.29, 0.074, 0.394, spring - 0.117)
        for a, b in pairs(seq(-pi / 2, pi / 2, 19)):

            def wedge(t, u):
                return ((central / 2 + u) * sin(t), spring + (central / 2 + u) * cos(t))

            elev(
                "stone" if abs(a + b) > 0.001 else "chalk",
                [
                    wedge(a + 0.006, 0.319),
                    wedge(a + 0.006, 0.548),
                    wedge(b - 0.006, 0.548),
                    wedge(b - 0.006, 0.319),
                ],
                -0.39,
                -0.132,
            )
        # The outer arch remains open for 3m and frames the transom.
        with at(y=3.144):
            doors(central - 0.09, 3.455, 0.11, 0.393, "warm")
            curtain(
                0, central - 0.083, 3.878, spring + central * 0.501, 0.173, 8, "navy", "bronze", levels=4
            )
            disk("bronze", 0, 0.194, spring, 0.186, 0.316, 18)
            for t in seq(-pi / 2, pi / 2, 10):
                beam(
                    "brass",
                    (0, 0.084, spring),
                    ((central / 2 - 0.094) * sin(t), 0.084, spring + (central / 2 - 0.094) * cos(t)),
                    0.074,
                )
            bar(
                "brass",
                [(x, 0.08, z) for x, z in arch_curve(central * 0.287, spring, central * 0.287, 20)],
                0.091,
            )
        steps_front(0, w * 0.74, 0.396, -0.053, n=3)
        panel("stone", 0, w + 0.32, -0.57, 1.01, roofline - 0.245, roofline + 0.131)
        panel("chalk", 0, w + 0.615, -0.705, 0.91, roofline + 0.121, roofline + 0.272)
        panel("stone", 0, central, 0.399, 3.92, roofline, h)
        curtain(
            0,
            central - 0.174,
            roofline + 0.445,
            h - 0.782,
            0.284,
            6,
            "slate",
            "bronze",
            levels=2 if large else 1,
        )
        for x in (-0.223 * central, 0, 0.223 * central):
            panel("chalk", x, 0.336, -0.129, 0.479, roofline + 0.214, h - 0.392)
        panel("chalk", 0, w + 0.645, -0.778, 0.411, h - 0.593, h - 0.329)
        panel("cap", 0, w + 0.28, -0.566, 0.456, h - 0.33, h - 0.011)
    with at(0, d / 2, rot=pi):
        for i in range(3):
            z = 0.6 + i * (h - 0.9) / 3
            curtain(0, w * 0.79, z, z + (h - 0.9) / 3 - 0.68, -0.24, 10, "slate", "metal", True)
            panel("chalk", 0, w * 0.85, -0.428, 0.025, z - 0.241, z - 0.018)
    group("Pediment • rose light and raised ridge")
    with at(rot=pi / 2):
        gable_roof(d, w, h, r, 0.77, 0.37, oculus=False, tails=large)
    with at(0, y):
        z = h + 1.573 if not large else h + 1.819
        disk("graphite", 0, -0.145, z, 1.024, 0.372, 40)
        ring("chalk", 0, -0.318, z, 1.039, 0.162, 40)
        for t in seq(0, tau, 14)[:-1]:
            beam("brass", (0, -0.348, z), (0.928 * cos(t), -0.348, z + 0.928 * sin(t)), 0.078)
        disk("brass", 0, -0.324, z, 0.291, 0.147, 24)


def stairs_tower(w, d, h, count, side="aqua", slant=0, top_open=False):
    # The façade reads as tinted laminated glass. Landings are visible as
    # light strips against the tinted pane, matched to the switchback stairs.
    block("slate", 0, 0, h * 0.494, w - 0.22, d - 0.21, h * 0.988)
    for s in (-1, 1):
        for t in (-1, 1):
            block("chalk", s * (w / 2 - 0.118), t * (d / 2 - 0.118), h / 2 - 0.045, 0.468, 0.463, h - 0.09)
    for k in range(4):
        x, y, span, rot = side_frame({"w": w, "d": d}, k)
        with at(x, y, rot=rot):
            curtain(
                0,
                span - 0.313,
                0.159,
                h - 0.253,
                -0.186,
                max(3, round(span / 1.39)),
                side,
                "metal",
                levels=count * 2,
            )
            if k % 2 == 0:
                for i in range(count):
                    z = 0.17 + i * (h - 0.43) / count
                    step = (h - 0.43) / count / 2
                    for sign in (-1, 1):
                        z0 = z + (0 if sign == 1 else step)
                        beam(
                            "glint",
                            (-sign * span * 0.302, -0.132, z0),
                            (sign * span * 0.302, -0.132, z0 + step),
                            0.072,
                            0.244,
                        )
                        panel(
                            "ice",
                            sign * span * 0.377,
                            span * 0.211,
                            -0.179,
                            -0.043,
                            z0 + step - 0.152,
                            z0 + step + 0.062,
                        )
                    for x in seq(-span * 0.29, span * 0.29, 4):
                        block("nickel", x, -0.204, z + step, 0.049, 0.121, step * 2)
            for z in (0.184, h - 0.36):
                panel("alloy", 0, span + 0.097, -0.261, 0.288, z - 0.108, z + 0.078)
    block("stone", 0, 0, h - 0.161, w + 0.516, d + 0.601, 0.322)
    if slant > 0:
        # A narrow overrun behind the slanted glass fin, as in the lake photo.
        block("cap", 0, d * 0.342, h + slant * 0.446, w * 0.711, d * 0.307, slant * 0.919)
        elev(
            "aqua",
            [(-w * 0.41, h - 0.17), (w * 0.41, h - 0.17), (w * 0.41, h + 0.319), (-w * 0.41, h + slant)],
            -d * 0.34,
            d * 0.244,
        )
        for x in seq(-w * 0.41, w * 0.41, 5):
            height = mix(slant, 0.319, (x / w + 0.41) / 0.82)
            panel("metal", x, 0.096, -d * 0.36, -d * 0.326, h, h + height)
        beam(
            "chalk",
            (-w * 0.441, -d * 0.34, h + slant + 0.083),
            (w * 0.445, -d * 0.34, h + 0.258),
            0.412,
            0.351,
        )
    elif top_open:
        for s in (-1, 1):
            for t in (-1, 1):
                block("chalk", s * (w / 2 - 0.427), t * (d / 2 - 0.502), h + 0.752, 0.478, 0.49, 1.557)
        block("stone", 0, 0, h + 1.526, w + 0.665, d + 0.721, 0.235)
    else:
        block("chalk", 0, 0, h + 0.102, w + 0.891, d + 0.814, 0.209)


def teaching(p, faces, key):
    w, d, h, r = p["w"], p["d"], p["h"], p["rise"]
    if p["kind"] == "entry":
        return main_portal(p, key)
    group("Classroom block • floor plates and screened veranda")
    shell(p)
    if p["kind"] == "utility":
        elevation(p, faces, dict(kind="brickwork", solid="brick", glass="slate", pitch=4.1), exclude=(2,))
        roof_slab(w, d, h)
        with at(0, d / 2 - 0.011, rot=pi):
            for s in (-1, 1):
                panel("brick", s * w * 0.355, w * 0.30, -0.208, 2.09, 0.20, h)
                for z in seq(0.22, h, p["levels"]):
                    panel("stone", s * w * 0.355, w * 0.322, -0.305, 0.271, z - 0.154, z + 0.074)
            with at(0, 0.759):
                stairs_tower(w * 0.431, 4.2, h + 0.568, p["levels"], "slate", top_open=True)
                hip_roof(w * 0.535, 5.419, h + 2.228, 1.453)
        return
    public = key == "public"
    style = dict(
        kind="classroom" if public else key,
        solid="limestone" if public else "brick",
        pier=0.671 if key == "main-1" else 0.553,
        recess=1.753 if not public else 1.143,
        pitch=4.28 if public else 4.014,
        glass="slate",
        brass=public,
        sand=public,
    )
    elevation(p, faces, style, exclude=(1, 3))
    group("Gable ends • stair windows and cheeks")
    for q in (1, 3):
        face = faces[q]
        with at(face["x"], face["y"], rot=face["rot"]):
            if not face["spans"]:
                continue
            for s in (-1, 1):
                panel(
                    "limestone" if public else "terracotta",
                    s * d * 0.344,
                    d * 0.32,
                    -0.044,
                    2.064,
                    0.2,
                    h - 0.055,
                )
                panel("chalk", s * d * 0.209, 0.516, -0.45, 0.51, 0.195, h - 0.095)
                if not public:
                    # Recessed, narrow lights framed by arch rings on the end walls.
                    with at(x=s * d * 0.353):
                        curtain(
                            0,
                            1.652,
                            h * 0.248,
                            h - 0.83,
                            -0.233,
                            2,
                            "navy",
                            "bronze",
                            levels=p["levels"] - 1,
                        )
                        arch("terracotta", 1.68, h - 1.861, 0.844, h - 0.227, -0.264, 0.051)
                for z in seq(0.21, h, p["levels"]):
                    panel("chalk", s * d * 0.35, d * 0.312, -0.266, 0.088, z - 0.117, z + 0.086)
            if public:
                curtain(0, d * 0.385, 0.23, h - 0.591, 0.217, 5, "slate", "bronze", levels=p["levels"] * 2)
                for x in seq(-d * 0.189, d * 0.189, 5):
                    panel("sandstone", x, 0.099, -0.006, 0.38, 0.29, h - 0.277)
                panel("stone", 0, d * 0.461, -2.076, 0.431, 3.34, 3.617)
                doors(d * 0.337, 2.955, 0.064, 0.19)
                steps_front(0, d * 0.44, 0.205)
            else:
                for f in range(p["levels"]):
                    z = 0.2 + f * (h - 0.2) / p["levels"]
                    panel("stone", 0, d * 0.397, 0.112, 1.929, z, z + 0.758)
                    curtain(
                        0,
                        d * 0.39,
                        z + 0.752,
                        z + (h - 0.2) / p["levels"] - 0.425,
                        0.185,
                        5,
                        "slate",
                        "iron",
                        True,
                    )
                    panel(
                        "chalk",
                        0,
                        d * 0.39,
                        0.023,
                        1.668,
                        z + (h - 0.2) / p["levels"] - 0.504,
                        z + (h - 0.2) / p["levels"] - 0.071,
                    )
                    for s in (-1, 1):
                        panel(
                            "limestone",
                            s * d * 0.102,
                            0.267,
                            -0.027,
                            0.388,
                            z,
                            z + (h - 0.2) / p["levels"] - 0.131,
                        )
    corner_posts(p)
    if not public:
        group("Arcade • internal transverse barrel ribs")
        for s in (-1, 1):
            with at(0, -s * d / 2, my=s):
                for x in seq(-w / 2 + 2.24, w / 2 - 2.24, round(w / 4.07)):
                    with at(x, 1.023, rot=pi / 2):
                        arch("stone", 1.231, 2.974, 0.431, 3.692, -0.111, 0.116, "roll", 0.123, 10)
                        for sign in (-1, 1):
                            panel("stone", sign * 0.667, 0.154, -0.116, 0.134, 0.2, 2.988)
    group("Tile courses, monitors and kicked verges")
    if r:
        gable_roof(w, d, h, r, 0.622, 0.246, oculus=True, skylight=public, tails=key == "main-4")
        if not public:
            for s in (-1, 1):
                with at(my=s):
                    for x in seq(-w * 0.394, w * 0.394, 5 if key == "main-4" else 3):
                        dormer(x, d, h, r, 3.126)
    else:
        roof_slab(w, d, h)
        with at(0, -d * 0.31):
            curtain(0, w * 0.669, h + 0.121, h + 1.447, -0.13, 15, "fir", "bronze")
            block("cap", 0, 0.93, h + 1.526, w * 0.68, 2.76, 0.241)
            block("stone", 0, 1.344, h + 0.736, w * 0.667, 1.992, 1.47)
