"""Render the original input guide for the revised Gate of the East plate.

The east and west views are deliberately different. For the actual model
projections use plates.ts. This schematic encodes estimated profiles, not a
construction document. It does not call an image provider.
"""

from itertools import pairwise
import math
from pathlib import Path
import sys

from PIL import Image, ImageDraw

# Preserve the exact guide sent to Seedream. Its original guessed
# crown and opening are superseded by the measured model in orient.json.
ORIGINAL = {
    "opening": [
        [46, 33.1],
        [55, 33.1],
        [70, 33.0],
        [90, 32.4],
        [105, 31.2],
        [120, 30.3],
        [135, 29.4],
        [150, 28.0],
        [165, 25.8],
        [180, 23.3],
        [190, 21.5],
        [200, 19.3],
        [210, 16.7],
        [220, 13.5],
        [227, 11.1],
        [230, 9.8],
        [234, 7.2],
        [236, 4.9],
        [237, 3.65],
        [238, 1.7],
        [238.3, 0],
    ],
    "seam": [
        [46, 36],
        [100, 36],
        [150, 34.8],
        [180, 33.1],
        [205, 30.6],
        [230, 27.0],
        [250, 23.6],
        [270, 18.7],
        [281.1, 14.6],
        [291, 10.6],
        [297, 8.8],
        [301.8, 8.1],
    ],
}


def interpolate(curve, h):
    for (x, a), (y, b) in pairwise(curve):
        if h <= y:
            return a + (b - a) * max(0, (h - x) / (y - x))
    return curve[-1][1]


def wave(u, depth=0):
    s = abs(u)
    return (
        46.25
        + 5.0 * math.exp(-(((s - 40) / 27) ** 2))
        - 3.25 * math.exp(-((s / 22) ** 2))
        - 18.5 * math.exp(-(((s - 113) / 37) ** 2))
        + 3.85 * math.sin(depth * math.pi)
    )


def guide(config):
    white = "#fdfdfc"
    ink = "#19374a"
    silver = "#c4d5dc"
    trim = "#798e98"
    pale = "#e8f0f3"
    frame = "#405c6b"
    teal = "#437c88"
    glass = "#7e9ba9"
    warm = "#baab96"
    brown = "#655c58"
    S = 2
    w, h = 2688, 1152
    im = Image.new("RGB", (S * w, S * h), white)
    d = ImageDraw.Draw(im)

    def line(q, col=ink, wd=1):
        d.line(
            [(int(x * S), int(y * S)) for x, y in q],
            col,
            width=max(1, round(S * wd)),
            joint="curve",
        )

    def shade(a, b, r):
        return tuple(int(i + r * (j - i)) for i, j in zip(a, b))

    def col(v):
        return shade((72, 105, 121), (173, 202, 216), min(1, max(0, (v - 20) / 230)))

    def draw(cx, sgn):
        # East looks toward -X, so local south is on the left. West looks toward +X.
        scale = 3.04

        def xy(a, y):
            return (cx + sgn * scale * a, 1025 - scale * y)

        def poly(pts, c, edge=None, weight=0.7):
            q = [xy(*p) for p in pts]
            d.polygon([(x * S, y * S) for x, y in q], fill=c)
            if edge:
                line(q + [q[0]], edge, weight)

        def box(a, y, b, t, c, edge=None, weight=0.7):
            poly([(a, y), (a, t), (b, t), (b, y)], c, edge, weight)

        def ln(q, c=ink, weight=0.7):
            line([xy(*p) for p in q], c, weight)

        side = sgn == 0
        if side:
            # Facing north, mall (west) is on the left. Separate low building behind gate,
            # with a clearly visible street between it and the mall.
            sgn = -1
            cx += 73 * scale
            box(92, 0, 208, 34, glass, frame)
            for y in range(1, 34, 5):
                box(92, y, 208, y + 1.4, silver)
                for v in range(94, 209, 6):
                    ln([(v, y), (v, y + 5)], frame, 0.56)
            poly(
                [
                    (92, 34),
                    (92, 45),
                    (130, 50),
                    (164, 51.2),
                    (184, 48),
                    (203, 43),
                    (209, 29),
                    (208, 21),
                    (195, 33),
                ],
                "#99b8bc",
                frame,
            )
            ln(
                [(92, 45.4), (130, 50.5), (164, 51.6), (184, 48.5), (203, 43.5), (209, 29.5)],
                teal,
                2.4,
            )
            for v in (104, 128, 173, 189):
                ln([(v, 34), (v, 48)], silver, 2.3)

            # end profile of the two glazed leaves with rounded canopy
            def cross(y):
                return 22.8 * math.sqrt(max(0, 1 - (max(0, y - 281.1) / 20.7) ** 2))

            def segment(h):
                return (-25.45 - cross(h), -25.45 + cross(h))

            ys = [46.5 + 4.04 * i for i in range(59)] + [
                281.1 + 20.7 * math.sin(i * math.pi / 26) for i in range(1, 14)
            ]
            for y, z in pairwise(ys):
                left, r = segment(y)
                a, b = segment(z)
                poly([(left, y), (a, z), (b, z), (r, y)], col(y * 0.68), frame)
                ln([(left - 0.34, y), (r + 0.34, y)], silver, 2.0)
                for j in range(1, 9):
                    ln([(left + (r - left) * j / 9, y), (a + (b - a) * j / 9, z)], frame, 0.55)
            for y in (54, 115, 174, 235):
                box(-48.3, y, -2.65, y + 4.6, warm, brown)
            box(-49, 0, 50, 44, "#5d7781", frame)
            for j in range(7):
                y = 1 + j * 6.15
                box(-49, y, 50, y + 2, "#9eafa9")
                for k in range(-48, 50, 5):
                    ln([(k, y + 2), (k, y + 6)], frame, 0.8)
            for k in range(4):
                a = -48 + k * 12
                box(a, 8, a + 10, 24, pale, frame)
            vault = [(-2 + 44 * i / 24, 45.5 + 5.1 * math.sin(i * math.pi / 24)) for i in range(25)]
            poly(vault + [(42, 42), (-2, 42)], trim, frame)
            for j in range(4):
                ln([(-2, 43 + j * 1.2), (42, 43 + j * 1.2)], silver)
            ln(vault, silver, 2.5)
            box(-55, 6.2, -47.7, 7.25, silver, frame)
            return
        # Backdrop through arch. Do not copy foreground west wave into east facade.
        if sgn < 0:
            box(-82, 0, 82, 28, "#aec3ca", trim)
            for y in (5, 10, 15, 20):
                box(-80, y, 80, y + 1.1, pale)
            for k in range(-29, 31, 6):
                ln([(k, 0), (k, 25)], trim, 1.0)

        def gap(y):
            return interpolate(config["opening"], y)

        def seam(y):
            return interpolate(config["seam"], y)

        for s in (-1, 1):
            levels = (
                [46.4]
                + [50 + 4 * i for i in range(48)]
                + [238.3]
                + [242 + 4 * i for i in range(11)]
                + [285, 289, 293, 296.2, 299, 300.7, 301.8]
            )
            for j, (y, y1) in enumerate(pairwise(levels)):
                a, b = gap(y), gap(y1)
                c, f = seam(y), seam(y1)
                edge = 78.8
                poly(
                    [(s * a, y), (s * c, y), (s * f, y1), (s * b, y1)],
                    ("#90877b" if y < 281 else "#a7a194"),
                    frame,
                )
                poly([(s * c, y), (s * edge, y), (s * edge, y1), (s * f, y1)], col(y), trim)
                ln([(s * a, y), (s * c, y)], "#e8d7b8", 2.5)
                ln([(s * c, y), (s * edge, y)], silver, 1.35)
                for i in range(1, 35):
                    v = edge - i * 2.0
                    if v > max(f, c):
                        ln([(s * v, y), (s * v, y1)], frame, 0.5)
                if j in [2, 17, 32, 47]:
                    for i in range(10):
                        p = s * (c + i * (edge - c) / 10)
                        q = s * (c + (i + 1) * (edge - c) / 10)
                        ln([(p, y + (i % 2) * 4), (q, y + (1 - i % 2) * 4)], pale, 1.5)
                ln([(s * c, y), (s * f, y1)], frame, 1.8)
                if y < 238.3:
                    ln([(s * a, y), (s * b, y1)], brown, 1.45)
            end = 91 if s < 0 else 97
            if sgn > 0 and s > 0:
                end = 78.8
            box(s * 29, 0, s * end, 46.4, "#3a5965", frame)
            for j in range(7):
                y = j * 6.3
                box(s * 29, y, s * end, y + 1.95, "#95a8ab", frame)
                for i in range(30, int(end), 4):
                    ln([(s * i, y + 2), (s * i, y + 6.3)], silver, 0.8)
            if sgn > 0:
                box(s * 29, 0, s * end, 25, frame, ink)
                for k in range(3):
                    a = 33 + k * (end - 35) / 3
                    box(s * a, 7, s * (a + (end - 36) / 3 - 3.5), 21.9, "#9bb4c8", trim)
                box(s * 29, 37, s * end, 46.5, "#849398", frame)
            else:
                box(s * 29, 6.8, s * end, 7.6, pale, frame)
                for i in [31.1, 78.4]:
                    ln([(s * i, 0), (s * i, 46.4)], silver, 2.5)
        box(-29, 24, 29, 43.4, "#486373", frame)
        for j in range(14):
            x = -29 + j * 58 / 14
            ln([(x, 24.6), (x + 58 / 14, 31.2), (x + 58 / 14, 24.6)], silver, 1.0)
            ln([(x, 32), (x, 42)], trim, 1.1)
        for y in [24, 31, 35.5, 39.5, 42.4]:
            ln([(-29, y), (29, y)], silver, 1.9)
        if sgn > 0:
            # Suzhou Centre: distant west elevation only
            for s in (-1, 1):
                box(s * 19, 0, s * 132, 22, "#3e626b", ink)
                for x in range(20, 132, 4):
                    ln([(x * s, 1), (x * s, 22)], trim, 0.65)
                for y in (5, 11, 17):
                    ln([(s * 19, y), (s * 132, y)], silver, 1.3)
                edge = [(u * s, wave(u) - 9) for u in range(19, 133, 2)]
                poly(edge + [(132 * s, 12), (19 * s, 12)], "#a9bdbd", trim)
                for u in range(20, 131, 4):
                    ln([(u * s, 12), (u * s, wave(u) - 9)], frame, 1.0)
            xs = list(range(-132, 133, 2))
            for a, b, c in (
                (0, 2.4, "#6e989c"),
                (2.4, 6.0, "#85bcc1"),
                (6.0, 8.0, "#457884"),
                (8.0, 9.5, silver),
            ):
                poly(
                    [(u, wave(u) - a) for u in xs] + [(u, wave(u) - b) for u in xs[::-1]], c, frame
                )
            for u in range(-132, 133, 4):
                ln([(u, wave(u)), (u, wave(u) - 9.5)], trim, 0.62)
            box(-19, 0, 19, 11, "#65858f", trim)
            for y in [11, 17, 23, 29]:
                box(-19.4, y, 19.4, y + 3.8, "#9d8e7e", frame)

    for x, s in ((440, -1), (1344, 1), (2248, 0)):
        draw(x, s)
    for x in (892, 1796):
        line([(x, 72), (x, 1075)], "#d4dbdc", 1)
    return im.resize((w, h), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3.13 gate_guide.py NEW_GUIDE.png")
    image = guide(ORIGINAL)
    with Path(sys.argv[1]).open("xb") as dest:
        image.save(dest, format="PNG")
