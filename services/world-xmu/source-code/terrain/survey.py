"""Offline, local-metre height model for the playable Siming scene. See not-code/terrain.md."""

from pathlib import Path
import gzip
import json
import math
import subprocess

import numpy as np
import rasterio
import shapely
from scipy.ndimage import gaussian_filter, map_coordinates
from shapely import LineString, Polygon, Point

SERVICE = Path(__file__).resolve().parents[2]
DATA = SERVICE / "data" / "survey"
SITES = json.loads(
    subprocess.check_output(["bun", str(Path(__file__).with_name("layout.mjs"))], cwd=SERVICE)
)
PLAN = SITES["plan"]
CAMPUS = SITES["map"]
TAGS = json.loads((SERVICE / "data/osm/siming.json").read_text())["tags"]
X0, Z0, STEP, COLS, ROWS = -2352, -1312, 4, 1024, 544
STRIDE = COLS + 1
X, Z = np.meshgrid(X0 + STEP * np.arange(STRIDE), Z0 + STEP * np.arange(ROWS + 1))
LON, LAT = [a + b / c for a, b, c in zip(CAMPUS["origin"], (X, Z), CAMPUS["scale"])]
REAL_ROADS = CAMPUS["roads"]
# Height anchors along the upper Haibin road use chainages on the original
# survey. Extra bend vertices for the game must not move those observations.
_base = SERVICE / "source-code/frontend-web-ux/src/pages/home/siming.json"
HAIBIN_PROFILE = next(p for i, _, _, p in json.loads(_base.read_text())["roads"] if i == 129281220)
ROADS = [
    *REAL_ROADS,
    *SITES["gatePaths"],
    SITES["artsApproach"],
    *[[-201 - i, 7.5, 0, p] for i, p in enumerate(PLAN["eastPaths"])],
]
TUNNEL = 18.0
LAKE = 52.0
FURONG = 7.0
TRACK = 6.0


def interpolate(data, x, z):
    return map_coordinates(
        data,
        np.array([np.atleast_1d((z - Z0) / STEP), np.atleast_1d((x - X0) / STEP)]),
        order=1,
        mode="nearest",
    )


def blend(a, b, t):
    return a + (b - a) * t


def ease(v):
    u = np.clip(v, 0, 1)
    return u * u * (3 - 2 * u)


def dem(path):
    # Both 1" rasters register sample centres on integer arcseconds.
    if path.name.endswith(".gz"):
        a = np.frombuffer(gzip.decompress(path.read_bytes()), ">i2").reshape(3601, 3601)
        u, v = (LON - 118) * 3600, (25 - LAT) * 3600
        valid = a > -32000
    else:
        with rasterio.open(path) as f:
            assert f.crs.to_epsg() == 4326
            a = f.read(1)
            u, v = ~f.transform * (LON, LAT)
            u -= 0.5
            v -= 0.5
            valid = (a > -50) & (a < 500)
            if f.nodata is not None:
                valid &= a != f.nodata

    def sample(arr):
        return map_coordinates(arr.astype("f4"), [v, u], order=1, mode="nearest")

    # Do not mix the DeltaDTM no-data sentinel into neighbouring beaches.
    weights = sample(valid)
    data = sample(np.where(valid, a, 0)) / np.maximum(0.01, weights)
    return np.where(weights > 0.8, data, np.nan)


def box(x, z, yaw, width, depth):
    c, s = math.cos(yaw), math.sin(yaw)
    return Polygon(
        [
            (x + i * width * c / 2 + j * depth * s / 2, z + j * depth * c / 2 - i * width * s / 2)
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]
    )


def mask(p, margin=0):
    if margin:
        p = p.buffer(margin)
    if p.is_empty:
        return np.array([], dtype=int), np.array([], dtype=int)
    x, z, u, v = p.bounds
    i, j = max(0, math.floor((x - X0) / STEP)), max(0, math.floor((z - Z0) / STEP))
    window = np.s_[j : math.ceil((v - Z0) / STEP) + 1, i : math.ceil((u - X0) / STEP) + 1]
    b, a = np.nonzero(shapely.intersects_xy(p, X[window], Z[window]))
    return b + j, a + i


def bounds_center(poly):
    l, t, r, b = poly.bounds
    return (l + r) / 2, (t + b) / 2


def neighbours(district):
    return json.loads((DATA / district / "footprints.json").read_text())["buildings"]


def building_shapes():
    for i, h, coords in CAMPUS["buildings"]:
        if i in (560033609, 451482426):
            continue
        yield str(i), Polygon(coords).buffer(0)
    for key in ("residencePlan", "staffPlan", "coastalHousing", "academics"):
        for i, p in enumerate(PLAN[key]):
            yield f"{key}-{i + 1}", box(*p[:5])
    for area in ("east-neighbors", "haiyun-neighbors"):
        for b in neighbours(area):
            yield f"{area}-{b['id']}", box(b["x"], b["z"], b["yaw"], b["width"], b["depth"])


def coarse(folder):
    dsm = dem(folder / "cop30.tif")
    # The local EGM96 -> EGM2008 shift near 118.1 E, 24.437 N is +0.54 m.
    older = dem(folder / "mapzen.hgt.gz") + 0.54
    dtm = dem(folder / "delta.tif")
    # DeltaDTM caps its coverage at 30 m and can interpolate across a whole
    # developed hillside. Reduce its influence away from coastal lowlands.
    surface = np.minimum(dsm, older)
    altitude = 0.65 * surface + 0.35 * np.maximum(dsm, older)
    bare = altitude - 1.9 - 4.7 * ease((altitude - 12) / 32)
    confidence = np.where(
        np.isfinite(dtm), ease((30 - np.nan_to_num(dtm)) / 9) * ease((37 - altitude) / 21), 0
    )
    land = blend(bare, np.nan_to_num(dtm), confidence * 0.87)
    land = gaussian_filter(np.maximum(0, land), 3.4)
    return land, {"cop": dsm, "mapzen": older, "delta": dtm}


# Each grade break is a pair (metres along the route, estimated ground metres).
# Road centres on switchbacks must be graded by chainage, not by a hill's DSM.
def profiles():
    road = {n: p for n, w, b, p in REAL_ROADS}
    # Heights in metres relative to the scene. The gate and the facing road
    # levels are informed by repeat track 255 and the footbridge photograph.
    # Intervening profiles and the eastern approaches are modelling estimates.
    # See not-code/haibin-route.md for the difference from site floor levels.
    to_arts = SITES["artsApproach"][3]

    # Two carriageways follow the same seafront, with different node spacing.
    def seafront(way):
        points = [p for p in road[way] if -344 < p[0] < 590]
        targets = [
            (-344, 7.5),
            (-275, 6.9),
            (-250, 6.5),
            (-167, 6.0),
            (-130, 6.3),
            (-69, 7.5),
            (29, 9.1),
            (92.5, 10.6),
            (142, 10.2),
            (209, 9.7),
            (305, 8.8),
            (445, 7.7),
            (545, 9.1),
            (590, 9.5),
        ]
        chain = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
        return points, list(zip(chain, np.interp(np.asarray(points)[:, 0], *np.asarray(targets).T)))

    # Low-return clusters on ICESat-2 track 255 locate grade breaks near
    # Lingyun Road, the courts and the west portal. Heights between them
    # are smooth estimates. See not-code/small-slopes.md for the comparisons.
    return [
        (
            road[152570631],
            [(0, 10.65), (51, 9.95), (94, 9.65), (140, 10.6), (195, 11.7), (246, 11.1), (276, 12.5)],
        ),
        (road[425103820], [(0, 25.5), (52, 27.8), (108, 29.9), (145, 32.3)]),
        # East of the tunnel: a low crest before the apartment plaza
        # and a shorter upslope to the east-side Haiyun terrace. These are
        # graded estimates between known levels, not spot heights.
        (
            road[127162237],
            [
                (0, 17.4), (36, 17.65), (125, 20.1), (169, 22.3),
                (207, 20.8), (241, 19.1), (292, 19.7), (372, 17.65), (419, TUNNEL),
            ],
        ),
        (PLAN["eastPaths"][7], [(0, 17.2), (45, 20.45), (83, 19.45), (103, 19.55)]),
        (
            road[167145465][-14:],
            [
                (0, 10.50), (32, 12.9), (65, 15.4), (100, 18.05),
                (131, 19.25), (163, 19.15), (187.5, 17.6), (211, 16),
                (233, 13.9), (256, 11.6), (277, 9.6), (283, 9.1),
            ],
        ),
        (road[151338211], [(0, 6.9), (12, 7.6), (30, 9.1)]),
        (
            HAIBIN_PROFILE[:21],
            [
                (0, 17.6),
                (30, 17.45),
                (56, 17.55),
                (112, 17.65),
                (155, 18.5),
                (178, 17.75),
                (200, 16.45),
                (212, 16.15),
                (224, 16.1),
                (241, 16.04),
                (258, 16.1),
                (276, 16.3),
                (349, 18.3),
                (414, 19.5),
                (483, 19.9),
                (545, 20.7),
                (566, 20.8),
                (612, 23.55),
                (662, 25.1),
                (702, 25.0),
                (764, 24.35),
            ],
        ),
        seafront(1329802045),
        seafront(1329802046),
        (road[166300027], [(0, 10.6), (17, 11.8), (60, 14.9), (131, 20.7), (201, 25.3)]),
        (road[1486350755], [(0, 23.55), (11, 23.1), (48, 20.1), (90, 16.25)]),
        (road[127162453], [(0, 29.0), (57.2, 24.35), (93, 22.9), (135, 21.0)]),
        (
            [[p["x"], p["z"]] for p in SITES["artsWalk"][1:]],
            [(0, 17), (6, 17), (25, 16.0), (33, 15.55), (50, 14.55), (57.5, 14.5)],
        ),
        (to_arts, [(0, 21), (36, 19.2), (76, 17.55), (99, 17), (120, 17)]),
        (
            SITES["west"],
            [
                (0, 13.12),
                (34, 11.6),
                (60, 10.45),
                (82, 11.55),
                (125, 14.70),
                (183, 18),
                (232, 21),
                (300, 25),
                (347, 28.8),
                (408, 34.1),
                (473, 38.5),
                (544, 44),
                (595, 48.4),
                (634, 50.6),
                (674, 51),
                (720, 52),
                (810, 52.8),
                (861, 53.5),
                (889, 54),
            ],
        ),
        (
            SITES["east"][:25],
            [(0, 23), (80, 28.8), (162, 33.5), (290, 39.4), (393, 45.3), (508, 49), (606, 54)],
        ),
        (
            road[1240889779][::-1],
            [
                (0, 15.9), (65, 19.7), (98, 21.5), (181, 27.3), (219, 31.9), (245, 34.5),
                (375, 42.8), (500, 54.0), (615, 63.5), (714, 70),
            ],
        ),
        (road[151338238], [(0, 10.55), (40, 10.95), (120, 12.25), (130, 12.55), (187, 17.2), (200, 18), (220, 18)]),
        (road[425103822], [(0, 14.7), (80, 13.2), (117, 12.4), (145, 12.4), (162, 12.55)]),
        (road[155228882], [(0, 19.5), (14, 18), (31, 18), (55, 22), (95, 24.6), (132, 27.5)]),
    ]


# Shape constraints are deliberately less precise than the 4 m render mesh.
# Values from the two coastal grids are combined with site-specific cross checks.
GATES = {
    "danan": 10,
    "qunxian": 3.9,
    "south": 4.6,
    "daxue": 5,
    "baicheng": 9.3,
    "haibin": 11.8,
    "dongqu": 14.5,
    "haiyun": 10.5,
    "apartments": 15.5,
    "apartments-west": 17.5,
    "north": 20.5,
    "hill": 70,
}
PONDS = {
    152570681: LAKE,
    177695044: FURONG,
    155906958: 9,
    156166000: 7.2,
    164548746: 9.5,
    183556674: 8,
    785097854: 0,
}
HAIYUN = [
    (950, 259, 10.5),
    (928, 263, 10.5),
    (903, 252, 15.6),
    (877, 189, 15.9),
    (828, 189, 20.1),
    (877, 333, 20.1),
]


def platforms():
    for k, ring in CAMPUS["water"]:
        yield Polygon(ring).buffer(5 if k == 152570681 else 4), PONDS[k]
    for k, ring in CAMPUS["fields"]:
        if k == 1485932619:
            yield box(-734, 96, -0.194, 194, 82), TRACK
        elif k == 1485989280:
            yield box(-975, -93, 1.12, 153, 80), 5
        else:
            h = (
                11.6
                if k == 152570610
                else TRACK
                if k in [1485932620, 1485932621, 1485989283]
                else 5
                if 1116456166 <= k <= 1116456184 or k in [1485989281, 1485989282]
                else 8
            )
            yield Polygon(ring).buffer(2), h
    for k, p in building_shapes():
        if k in {"156122776", "156122784", "560033573", "1486350758"}:
            yield (
                p.buffer(4),
                {"156122776": 7.5, "156122784": 5.8, "560033573": TRACK, "1486350758": 17}[k],
            )
        if k == "1486350759":
            # The west driveway passes below a corner of the podium. Keep the
            # upper surface in the building model, the lower one on the ground.
            lane = next(path for i, w, b, path in REAL_ROADS if i == 1486350755)
            yield p.buffer(3).difference(LineString(lane).buffer(15)), 24.7
    # Existing Jiannan geometry already includes the stands and the hall plinth.
    yield box(-728, 46, -0.194, 227, 65), TRACK
    yield box(-733, 93, -0.194, 202, 87), TRACK
    yield box(-814, -8, -0.194, 39, 74), TRACK
    yield box(-627, 23, -0.194, 36, 70), TRACK
    # The west side of the arts block has continuous paved parking from
    # the foot of the stairs to the walk-through. The retaining edge sits
    # beyond the parking surface, not halfway across the access lane.
    # Upper level of the kindergarten, above the coastal retaining wall.
    yield box(-117, 195, -0.092, 51, 26), 17.15
    yield box(-106, 191, 0.209, 74, 39), 17.15
    yield box(-153, 183, 0.14, 24, 9), 16.6
    yield box(457, 401, -0.052, 44, 74), 17
    yield box(-101, -354, 0, 28, 23), LAKE
    yield box(-493.5, -98.7, 0, 32, 26), 10.2
    yield box(-804, -555, -0.4, 144, 42), 10
    yield box(-461, -409, -0.3, 42, 32), 13.25
    yield box(-750, -340, 0, 46, 44), 7.5
    yield box(-975, -252, 0, 125, 73), 5.8
    for g in SITES["gates"]:
        yield (
            box(g["x"], g["z"], g["yaw"], g["width"] + 7, 19 if g["id"] != "danan" else 46),
            GATES[g["id"]],
        )
    for x, z, h in HAIYUN:
        yield Point(x, z).buffer(8.5), h
    for x, z in [(-277, 290), (-1257, 175)]:
        yield box(x, z, 0, 40, 19), 0
    yield Point(-101, -329).buffer(11.5), 50.6
    yield box(78, -348, 0, 31, 24), LAKE
    yield box(-206, -116.4, -0.069, 14, 13), TUNNEL
    yield box(814, -187, 0.069, 15, 14), TUNNEL
