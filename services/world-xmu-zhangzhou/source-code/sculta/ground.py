"""Rebuild a classified metre grid from the lower-level reference cache.
Only integer land use codes are retained. No map image is needed in the client.
"""

import argparse
from pathlib import Path
import json
import math
import subprocess
from survey_cache import assets, root, read_survey
from cover import survey
from runs import encode
from waterfront import waterfront
import cv2
import numpy as np

cli = argparse.ArgumentParser()
cli.add_argument("cache", type=Path)
args = cli.parse_args()
atlas = read_survey(args.cache)

# Transform from local metres into the measured orthographic chart.
W, H = 4096, 2048
m = 0.75


def pt(x, z):
    return round((x + 1536) / m), round((z + 1152) / m)


to_scan = np.array(
    [[math.sqrt(2), math.sqrt(2), 2554.5], [-math.sqrt(2 / 3), math.sqrt(2 / 3), 2574.5]]
) @ np.array([[m, 0, -1536 + m / 2], [0, m, -1152 + m / 2], [0, 0, 1]])
rect = cv2.warpAffine(
    atlas,
    to_scan,
    (W, H),
    flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP,
    borderValue=(219, 229, 234),
)
b, g, r = cv2.split(cv2.GaussianBlur(rect, (3, 3), 0.7).astype(np.int16))
xx = np.arange(W, dtype=np.float32)[None, :] * m - 1536
zz = np.arange(H, dtype=np.float32)[:, None] * m - 1152


def area(x0, x1, z0, z1):
    return (xx >= x0) & (xx < x1) & (zz >= z0) & (zz < z1)


def big(mask, radius, min_area, open_first=False):
    data = mask.astype("uint8")
    if radius:
        ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (radius * 2 + 1,) * 2)
        data = cv2.morphologyEx(data, cv2.MORPH_OPEN if open_first else cv2.MORPH_CLOSE, ker)
    _, idx, stats, _ = cv2.connectedComponentsWithStats(data)
    good = stats[:, 4] >= min_area
    good[0] = False
    return good[idx]


def box(a, c, d, e, kind):
    cv2.rectangle(land, pt(a, d), pt(c, e), kind, -1)


def path(points, width, kind):
    cv2.polylines(
        land, [np.array([pt(*p) for p in points], np.int32)], False, kind, max(1, round(width / m))
    )


water = big((b > g - 12) & (g > r + 17) & (b > 93) & (g > 82) & (b < 208) & (zz < 120), 1, 330)
water &= area(-340, 940, -720, 124)
# Isolate the classroom plan before repairing the terrain underneath.
land = np.ones((H, W), np.uint8)
forest = big((g > r + 6) & (g > b + 4) & (g < 179), 1, 100)
land[forest & ((zz < -385) | area(-1220, -300, -610, -130))] = 12
land[big((r > 132) & (g > 124) & (b > 109) & (g > r - 37), 1, 12)] = 2
land[big((b > r + 3) & (b > g + 1) & (g < 155) & (r < 125) & (g > 45) & (b > 63), 1, 26)] = 3
land[big((r > 140) & (g < r - 21) & (g > 86) & (b > g - 43), 1, 25)] = 13
land[big((r > 103) & (r > g + 14) & (g > b + 10), 1, 20) & (zz < -302)] = 7
# Diagram-only windows, roof highlights and shadows do not make separate roads.
for code, min_size in ((2, 110), (3, 170), (7, 95), (13, 95)):
    parts = land == code
    kept = big(parts, 1, min_size, open_first=True)
    land[parts & ~kept] = 1
    land[kept] = code
# The two lakes share a continuous bed beneath the central bridge.
water = cv2.morphologyEx(
    water.astype("uint8"), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
)
water = cv2.GaussianBlur(water.astype("float32"), (11, 11), 2) > 0.49
land[water] = 4
land[area(-1300, -1080, -220, 100) & (r > 190) & (g > 145) & (b < 180)] = 11
outside = (r > 214) & (g > 211) & (b > 201) & (g < r + 1) & (g >= r - 10) & (r - b < 22)
outside = big(outside, 2, 200000)
land[outside] = 0
# The measured raster contains façades in front of paths. Remove their
# projected extents as well as the footprints from the surface classifier.
footprints, spans = json.loads(
    subprocess.check_output(
        [
            "bun",
            "-e",
            'import {wings} from "./source-code/frontend-web-ux/src/survey"; import {crossings} from "./source-code/frontend-web-ux/src/crossings"; console.log(JSON.stringify([wings,crossings]))',
        ],
        cwd=root,
    )
)
shapes = []
for p in footprints:
    if p["id"] == "music":
        continue
    co = math.cos(p["yaw"])
    si = math.sin(p["yaw"])
    corners = []
    for k in (-1, 1):
        for j in (-1, 1):
            for h in (0, p["h"] + p["rise"]):
                dx = k * (p["w"] / 2 + 1.2)
                dz = j * (p["d"] / 2 + 1.2)
                corners.append(pt(p["x"] + co * dx + si * dz + h, p["z"] - si * dx + co * dz - h))
    poly = cv2.convexHull(np.array(corners, dtype="int32"))
    shapes.append(poly)
    x, y, w, h = cv2.boundingRect(poly)
    mask = np.zeros((h, w), np.uint8)
    cv2.fillConvexPoly(mask, poly - np.array([x, y], np.int32), 1)
    a = land[y : y + h, x : x + w]
    a[(mask == 1) & (a != 4)] = 1
# Grade the actual buildings, independent of their cast silhouettes.
for p in footprints:
    co = math.cos(p["yaw"])
    si = math.sin(p["yaw"])
    corners = [
        pt(p["x"] + co * u + si * v, p["z"] - si * u + co * v)
        for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        for u, v in [(s * (p["w"] / 2 + 3.5), t * (p["d"] / 2 + 3.5))]
    ]
    cv2.fillConvexPoly(land, np.array(corners, np.int32), 2)
land = cv2.medianBlur(land, 5)
land[area(-601, -475, -64, 47)] = 1
for x, z, radius in ((-516, -15, 40), (-543, -15, 23), (617, -449, 38)):
    land[(xx - x) ** 2 + (zz - z) ** 2 <= radius**2] = 2
path([(-557, 14), (-537, 25), (-520, 38), (-486, 40)], 6, 2)
path([(-751, 93), (-673, 61), (-653, 46), (-561, 39), (-491, 40)], 6, 2)
path([(-742, 79), (-670, 88), (-635, 117), (-547, 125), (-487, 109)], 4, 2)
path([(-478, 109), (-436, 139), (-381, 140)], 6, 2)
# Student activity centre forecourt
path([(619, -414), (639, -400), (666, -403), (694, -407)], 5, 2)
path([(602, -420), (585, -408), (535, -408)], 6, 2)
path(
    [
        (-261, -85),
        (-246, -99),
        (-228, -112),
        (-191, -122),
        (-152, -128),
        (-104, -134),
        (-63, -139),
        (0, -141),
        (60, -134),
        (145, -120),
        (190, -108),
    ],
    4,
    2,
)
for x, z, w, d in [(-80, -83, 45, 13), (82, -84, 47, 13), (-150, -68, 54, 14), (154, -67, 52, 15)]:
    box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 2)
waterfront(land, pt, path, spans)
# Preserve the trail to the music stage from the main campus road.
path([(-203, -469), (-181, -488), (-176, -502), (-161, -513), (-143, -530)], 4, 2)
path(
    [
        (8, -341),
        (19, -310),
        (33, -281),
        (41, -270),
        (67, -244),
        (95, -218),
        (140, -188),
        (208, -150),
        (248, -145),
    ],
    5,
    2,
)
path([(38, -273), (56, -279), (80, -287)], 4, 2)
# The music shell opens onto a fan of seats facing the lake. Connect the
# western bank footpath to the audience side, around the stage piers.
stage = next(p for p in footprints if p["id"] == "music")
ct, st = math.cos(stage["yaw"]), math.sin(stage["yaw"])
sx, sz = xx - stage["x"], zz - stage["z"]
side = ct * sx - st * sz
up = -st * sx - ct * sz
dist = np.hypot(side, up)
land[(dist < 53) & (up > 8)] = 1
land[(dist < 35) & (up > 8)] = 2
land[(dist < 56) & (up > 7) & (np.abs(side) < 1.87)] = 13
land[(dist > 50) & (dist < 53) & (up > 11)] = 2
path([(-244, -587), (-252, -606)], 4, 2)
path([(-176, -502), (-163, -519), (-184, -541), (-193, -555), (-210, -571), (-239, -578)], 4, 2)
path([(-269, -532), (-252, -530), (-234, -535)], 4, 2)
# Courtyard paving and river-facing walks. Do not copy glass reflections
# and map shadows into the ground layer as bits of isolated road.
land[area(18, 117, -279, -214) & (land != 4)] = 1
path([(38, -271), (59, -249), (87, -222), (130, -193)], 5, 2)
path([(86, -224), (94, -261), (113, -286)], 4, 2)
path([(42, -276), (60, -277), (83, -278), (125, -255)], 4.5, 2)
land[area(231, 335, -174, -126) & (land != 4)] = 1
path([(207, -151), (235, -146), (270, -143), (315, -143), (343, -142)], 4.9, 2)
path([(281, -141), (281, -172), (277, -197)], 8, 2)
path([(249, -144), (250, -187)], 5, 2)
path([(317, -142), (317, -190)], 5, 2)
land[area(639, 675, -471, -434)] = 2
path([(661, -452), (674, -443), (684, -414), (694, -407)], 5, 2)
path([(622, 60), (612, 53), (598, 33), (598, 4)], 4, 2)
# Interior lawns of the four teaching courts.
for x, z in [(-150, -7), (-84, -26), (82, -26), (154, -7)]:
    box(x - 6, x + 6, z - 31, z + 27, 2)
    box(x - 3.32, x + 3.32, z - 25, z + 19, 1)

# Distinct fields, red lanes, hard courts and the two measured swimming pools.
land[area(373, 799, -83, -5) & ~water] = 2
land[area(620, 788, -169, -84) & ~water] = 1
for x, z, length, width in [(-564, 79, 128, 60), (724, -219, 166, 82)]:
    d = np.hypot(np.maximum(0, np.abs(xx - x) - (length - width) / 2), zz - z)
    land[d < width / 2 + 4.1] = 2
for x, z, length, width in [(-564, 79, 128, 60), (724, -219, 166, 82)]:
    d = np.hypot(np.maximum(0, np.abs(xx - x) - (length - width) / 2), zz - z)
    land[d < width / 2] = 5
    land[d < width / 2 - 8] = 6
for x, z in [(750, -41), (735, -12)]:
    box(x - 24, x + 24, z - 10, z + 10, 10)
box(602, 644, -158, -82, 1)
for start, count in [(371, 3), (485, 4)]:
    for n in range(count):
        x = start + n * 31.8
        box(x, x + 26.7, -74, -7, 8)
for x in (637, 669, 701):
    box(x - 13.2, x + 13.2, -154, -103, 8)
for x, z in [(418, -270), (418, -205), (766, -131)]:
    nx, nz = (3, 3) if x == 766 else (2, 3 if z == -205 else 2)
    box(x - nx * 17, x + nx * 17, z - nz * 8.5, z + nz * 8.5, 9)

# Keep water passages continuous but do not close the bridge deck.
for a, b0, z, w in [(-440, 1080, 140, 8), (325, 836, -88, 7)]:
    if z == 140:
        b0 = 365
    box(a, b0, z - w / 2 - 2, z + w / 2 + 2, 13)
    box(a, b0, z - w / 2, z + w / 2, 3)
for x, z0, z1 in [
    (-204, -105, 164),
    (195, -102, 140),
    (361, -194, 163),
    (620, -91, 76),
    (807, -160, -55),
    (-482, 21, 163),
]:
    box(x - 5.6, x + 5.6, z0, z1, 13)
    box(x - 3.5, x + 3.5, z0, z1, 3)
box(-320, 420, 160, 174, 2)
# The gym portico turns the corner to the entrance apron.
path([(602, 50), (612, 53), (628, 51), (653, 49), (667, 44)], 4.5, 2)
box(624, 692, -1, 43, 2)
path([(634, -67), (626, -53), (622, -16), (623, 41)], 4, 2)
# The window shadows on the isometric illustration do not cross the plaza.
land[area(607, 632, -50, -1) & (land == 8)] = 2
box(-364, 440, 174, 195, 3)
box(-46, 46, -128, 135, 2)
box(-37, 37, -72, -18, 2)
box(-52, 52, 121, 160, 2)
path(
    [(-220, -94), (-202, -105), (-80, -119), (-22, -124), (45, -122), (195, -101), (361, -87)],
    12,
    2,
)
path([(-204, 80), (-117, 48), (-51, 37), (75, 39), (192, 55)], 5, 2)
path([(-210, 111), (-150, 104), (-107, 105), (-48, 124)], 3, 2)
box(-49, 50, 135, 146, 3)
for x1, x2, z in [(-184, -117, 46), (-115, -54, 33), (49, 118, 33), (119, 187, 44)]:
    box(x1, x2, z - 6, z + 6, 2)
    path([((x1 + x2) / 2, z), (x1 + (x2 - x1) * 0.53, 58)], 4, 2)
path([(40, -9), (48, -9), (49, 30)], 5, 2)
path([(-40, -9), (-46, -9), (-47, 29)], 5, 2)
box(-6, 6, 133, 149, 2)
# A plaza surrounded by two lines of planted palms.
for x in (-52, -39, 36, 51):
    box(x - 3.7, x + 3.7, 43, 122, 1)
box(-24, 21, 50, 128, 2)
for x in (-32, 32):
    box(x - 2.3, x + 2.3, 42, 125, 2)
# Remove false ponds from blue glass in the gym district.
land[(land == 4) & (xx > 665) & (zz > -100)] = 2
# A surveyed outline for collision limits. Pale off-campus paper is not grass.
land[outside & ~area(-400, 465, 125, 196)] = 0
# Stabilise long, curved borders at ground level without shrinking the lanes.
fixed = (land == 3) | (land == 8) | (land == 9) | (land == 10)
curved = cv2.medianBlur(land, 5)
land[~fixed] = curved[~fixed]

cover = survey(rect, xx, zz, area, big, shapes, land)
(assets / "cover.bin").write_bytes(encode(cover, 5))
(assets / "land.bin").write_bytes(encode(land, 4))
palette = np.array(
    [
        [230, 229, 222],
        [83, 126, 55],
        [217, 211, 197],
        [81, 80, 89],
        [91, 155, 170],
        [219, 79, 65],
        [145, 198, 97],
        [138, 107, 80],
        [189, 37, 26],
        [66, 154, 132],
        [69, 178, 211],
        [214, 183, 119],
        [31, 77, 38],
        [184, 133, 120],
    ],
    dtype=np.uint8,
)
diagnostic = palette[land][:, :, ::-1].copy()
for p in footprints:
    co = math.cos(p["yaw"])
    si = math.sin(p["yaw"])
    pts = [
        pt(
            p["x"] + co * s * p["w"] / 2 + si * t * p["d"] / 2,
            p["z"] - si * s * p["w"] / 2 + co * t * p["d"] / 2,
        )
        for s, t in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    cv2.fillConvexPoly(diagnostic, np.asarray(pts, dtype="int32"), (55, 58, 126))
cv2.imwrite(str(args.cache / "land.png"), diagnostic)
cv2.imwrite(
    str(args.cache / "overview-land.jpg"),
    cv2.resize(diagnostic, (1800, 900), interpolation=cv2.INTER_AREA),
)
print("Coverage by code", np.bincount(land.flatten()))
