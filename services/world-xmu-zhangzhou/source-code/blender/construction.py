"""Project each neighbouring footprint onto a face before laying out bays.
Coordinates within a face always read x: left→right, y: toward the interior.
"""


def axes(p):
    return (cos(p["yaw"]), sin(p["yaw"]))


def side_frame(p, q):
    x, y, w = (
        (0, -p["d"] / 2, p["w"]),
        (p["w"] / 2, 0, p["d"]),
        (0, p["d"] / 2, p["w"]),
        (-p["w"] / 2, 0, p["d"]),
    )[q]
    return x, y, w, q * pi / 2


def exposure(p, q, others):
    x, y, w, a = side_frame(p, q)
    c, s = axes(p)
    dx, dy = cos(a + p["yaw"]), sin(a + p["yaw"])
    # Probe just outside the finish to catch touching and crossing wings.
    X = p["x"] + x * c - y * s + 0.24 * dy
    Y = -p["z"] + x * s + y * c - 0.24 * dx
    bands = [(-w / 2, w / 2)]
    for other in others:
        if other is p:
            continue
        C, S = axes(other)
        ox, oy = X - other["x"], Y + other["z"]
        u, v = -w / 2, w / 2
        for start, direction, span in [
            (ox * C + oy * S, dx * C + dy * S, other["w"]),
            (-ox * S + oy * C, -dx * S + dy * C, other["d"]),
        ]:
            r = span / 2 + 0.09
            if abs(direction) < 1e-7:
                if abs(start) > r:
                    u = v
            else:
                lo, hi = sorted(((-r - start) / direction, (r - start) / direction))
                u, v = max(lo, u), min(hi, v)
        if v <= u:
            continue
        bands = [
            segment
            for l, h in bands
            for segment in ((l, min(h, u)), (max(l, v), h))
            if segment[1] - segment[0] > 0.25
        ]
    return bands


def touching(a, b):
    # Separating axes of the two oriented footprints, in Blender coordinates.
    dx, dy = a["x"] - b["x"], b["z"] - a["z"]

    def radius(p, u, v):
        c, s = axes(p)
        return 0.5 * (abs(u * c + v * s) * p["w"] + abs(v * c - u * s) * p["d"])

    for part in (a, b):
        c, s = axes(part)
        for u, v in ((c, s), (-s, c)):
            if abs(u * dx + v * dy) > radius(a, u, v) + radius(b, u, v) + 0.125:
                return False
    return True


def layout(site):
    out = {}
    for i, p in enumerate(site["parts"]):
        # Stagger the finish at intersecting floor plates in 8 mm steps.
        # Keep the surveyed wall heights and structural slab levels unchanged.
        neighbours = {a["finish"] for a in site["parts"][:i] if touching(a, p)}
        p["finish"] = next(n for n in range(i + 1) if n not in neighbours)
        faces = []
        for q in range(4):
            x, y, w, rot = side_frame(p, q)
            spans = exposure(p, q, site["parts"])
            assert all(-w / 2 - 0.001 <= l < h <= w / 2 + 0.001 for l, h in spans)
            faces.append(dict(side=q, x=x, y=y, width=w, rot=rot, spans=spans))
        out[p["id"]] = faces
    return out


def palette():
    for k, h in {
        "chalk": "f4efe3",
        "stone": "ded9cb",
        "limestone": "ebe4d5",
        "shade": "ada999",
        "cap": "d4d4ce",
        "sand": "cfb799",
        "skirt": "92887c",
        "graphite": "4f5356",
        "pink": "f0c5ba",
        "peach": "e29577",
        "terracotta": "bc5942",
        "clay": "a34d37",
        "brick": "984438",
        "rust": "873c32",
        "tile": "bf4c2b",
        "clinker": "9d3922",
        "roll": "da6b3a",
        "light roll": "ea8446",
        "teak": "86503c",
        "mortar": "bd765d",
        "belly": "453231",
        "shadow": "25313a",
        "balcony": "c8bca7",
        "rail": "606161",
        "door": "815443",
        "amber": "e8b273",
        "sandstone": "c99164",
        "basalt": "625f60",
        "cream": "fbf4df",
        "lavender": "c3c5ca",
        "marble": "e9e6df",
        "oyster": "d7c7b1",
    }.items():
        mat(k, h)
    for k, h in {
        "slate": "3d5460",
        "blue": "506c79",
        "ocean": "336271",
        "shale": "576775",
        "fir": "387477",
        "glint": "879ba0",
        "aqua": "52848a",
        "algae": "356568",
        "ice": "69979c",
        "smoke": "40525f",
        "warm": "7a6557",
        "navy": "253947",
        "foyer": "8b7964",
        "deep": "35434d",
        "green": "517573",
    }.items():
        mat(k, h, 0.23, 0.04)
    for k, h in {
        "alloy": "b2bec0",
        "bronze": "93613f",
        "brass": "c3985f",
        "iron": "43474b",
        "zinc": "a5aaac",
        "metal": "697177",
        "nickel": "879193",
        "aluminium": "e0e0da",
    }.items():
        mat(k, h, 0.34, 0.29)


def panel(m, x, width, outer, inner, lo, hi):
    box(m, x - width / 2, x + width / 2, outer, inner, lo, hi)


def fins(x, w, z, top, front, depth, spacing=0.46, m="chalk"):
    n = max(2, round((top - z) / spacing))
    for a in seq(z, top, n):
        profile(
            m,
            [(front, a - 0.13), (front + depth, a + 0.034), (front + depth, a + 0.102), (front, a - 0.049)],
            x - w / 2,
            x + w / 2,
        )


def railing(x, w, y, z, h=1.04, pitch=1.28, m="metal", infill=False):
    n = max(1, round(w / pitch))
    for u in seq(x - w / 2, x + w / 2, n):
        block(m, u, y, z + h * 0.49, 0.056, 0.072, h + 0.054)
    for a in [0.12, 0.39, 0.67] if infill else [0.14, 0.36, 0.58, 0.80]:
        block(m, x, y, z + h * a, w, 0.036, 0.034)
    block("alloy", x, y, z + h, w + 0.094, 0.087, 0.076)


def curtain(x, w, z, top, y, n, tone="slate", frame="iron", pivot=False, levels=1):
    """A recessed unit with separate rubber reveal, panes, mullion and transom."""
    assert w > 0.17 and top > z + 0.12
    a, b = x - w / 2, x + w / 2
    sw = w / n
    palette = {
        "slate": ["slate", "smoke", "blue", "slate", "shale"],
        "aqua": ["aqua", "algae", "fir", "aqua", "ice"],
        "navy": ["navy", "deep", "slate", "deep", "navy"],
        "warm": ["foyer", "warm", "slate", "warm", "warm"],
    }.get(tone, [tone])
    for j in range(n):
        tint = palette[(j + int(x * 17 + z * 1.71)) % len(palette)]
        panel(tint, a + (j + 0.5) * sw, sw, y + 0.083, y + 0.193, z, top)
    for u in seq(a, b, n):
        panel(frame, u, 0.072, y, y + 0.164, z - 0.031, top + 0.034)
    for v in seq(z, top, levels):
        panel(frame, x, w + 0.066, y - 0.012, y + 0.181, v - 0.043, v + 0.046)
    if pivot:
        v = top - min(0.59, 0.23 * (top - z))
        panel(frame, x, w, y + 0.014, y + 0.109, v - 0.029, v + 0.032)


def doors(w, h, y, z=0.2, tone="warm"):
    n = max(2, round(w / 1.72) * 2)
    curtain(0, w, z, z + h, y, n, tone, "bronze")
    panel("bronze", 0, w + 0.12, y - 0.08, y + 0.2, z + h - 0.58, z + h - 0.482)
    panel("brass", 0, w + 0.166, y - 0.133, y + 0.18, z + h - 0.524, z + h - 0.458)
    for x in seq(-w / 2, w / 2, n)[1:-1:2]:
        for s in (-1, 1):
            block("brass", x + s * 0.172, y - 0.041, z + 1.14, 0.047, 0.29, 0.72)
    panel("skirt", 0, w + 0.32, y - 0.448, y + 0.18, z - 0.126, z + 0.012)


def arch_curve(r, base, rise, segments=18):
    return [(r * sin(t), base + rise * cos(t)) for t in seq(-pi / 2, pi / 2, segments)]


def arch(m, w, base, rise, top, y, back, rim="chalk", t=0.126, n=16):
    """A real full-depth notch and a raised concentric archivolt."""
    r = w / 2
    inside = arch_curve(r, base, rise, n)
    assert top > base + rise + 0.015
    elev(m, inside + [(r, top), (-r, top)], y, back)
    outer = arch_curve(r + t, base, rise + t, n)
    elev(rim, inside + outer[::-1], y - 0.146, y + 0.035)
    for s in (-1, 1):
        panel(rim, s * (r + t / 2), t + 0.089, y - 0.182, y + 0.076, base - 0.13, base + 0.013)


def steps_front(x, w, z, y=0.0, run=None, n=0):
    n = n or max(1, round(z / 0.16))
    depth = (run or n * 0.32) / n
    for i in range(n):
        level = z * (i + 1) / n
        v = y - depth * (n - i)
        panel("shade", x, w, v, v + depth, 0, level - 0.044)
        panel("stone", x, w + 0.034, v - 0.031, v + depth, level - 0.044, level)
    if n < 4:
        return
    for s in (-1, 1):
        with at(x, y, mx=s):
            profile(
                "cap",
                [(-n * depth - 0.07, 0), (0.04, 0), (0.04, z + 0.25), (-n * depth - 0.07, 0.21)],
                w / 2 - 0.01,
                w / 2 + 0.29,
            )
            a = w / 2 + 0.139
            for t in seq(0, 1, max(2, n // 5)):
                u = n * depth * (t - 1)
                block("metal", a, u, 0.64 + t * z, 0.066, 0.067, 0.94)
            beam("alloy", (a, -n * depth, 1.098), (a, 0, z + 1.098), 0.103, 0.088)


def roof_slab(w, d, h, parapet=0.69, roof="shade"):
    block(roof, 0, 0, h - 0.064, w + 0.354, d + 0.354, 0.134)
    if parapet <= 0:
        return
    for s in (-1, 1):
        block("stone", 0, s * (d / 2 + 0.023), h + parapet / 2, w + 0.323, 0.254, parapet + 0.01)
        block("limestone", s * (w / 2 + 0.023), 0, h + parapet / 2, 0.251, d - 0.195, parapet + 0.01)
        block("chalk", 0, s * (d / 2 + 0.023), h + parapet, w + 0.461, 0.388, 0.089)
        block("chalk", s * (w / 2 + 0.023), 0, h + parapet, 0.387, d - 0.342, 0.089)


def shell(p, base=0.2, margin=2.38, start=0):
    w, d, h, floors = p["w"], p["d"], p["h"], p["levels"]
    z = base + start * (h - base) / floors
    joint = 0.008 * p["finish"]
    block("skirt", 0, 0, (base + joint) / 2, w + 0.057, d + 0.057, base + joint)
    block("shadow", 0, 0, (z + h - 0.18) / 2, w - 2 * margin, d - 2 * margin, h - z - 0.18)
    for i, level in enumerate(seq(base, h, floors)[1:]):
        if i < start:
            continue
        block("shade", 0, 0, level - 0.169, w - 0.021, d - 0.021, 0.32)
        block("stone", 0, 0, level - 0.091 - joint / 2, w + 0.102, d + 0.102, 0.182 - joint)
    for s in (-1, 1):
        for t in (-1, 1):
            block("stone", s * (w / 2 - 0.189), t * (d / 2 - 0.189), (h + base) / 2, 0.44, 0.44, h - base)
