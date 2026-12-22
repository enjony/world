"""Survey visible land use for the isometric campus.

Source is the z18 measurement cache. Coordinates refer to the same 75 cm
metre grid as ground.py. The illustration compresses relief and draws paths
and the tree canopy above each other. Keep their visible extents separate
from the repaired, walkable surfaces. No photograph or RGB data is exported.
"""

from enum import IntEnum
import cv2
import numpy as np


class Cover(IntEnum):
    PAPER = 0
    THICKET = 1
    WOOD = 2
    GROVE = 3
    LEAVES = 4
    SCRUB = 5
    PERIMETER = 6
    LAWN = 7
    HEDGE = 8
    OCHRE = 9
    DEEP = 10
    LAKE = 11
    SHALLOWS = 12
    BASIN = 13
    AVENUE = 14
    KERB = 15
    PAVING = 16
    WALK = 17
    SHADOW = 18
    FOUNDATION = 19
    HARDSCAPE = 20
    RED_COURT = 21
    TRACK = 22
    FIELD = 23
    INFIELD = 24
    SAND = 25
    CLAY = 26
    TENNIS = 27
    BRICK = 28
    LICHEN = 29
    MULCH = 30
    SANDSTONE = 31


def survey(scan, xx, zz, region, big, footprints, land):
    c = Cover
    # Retain narrow white paths and roads. Group the forest at crown scale.
    b, g, r = cv2.split(cv2.GaussianBlur(scan, (3, 3), 0.45).astype(np.int16))
    tone = (r + 2 * g + b) // 4
    # Keep sunlit crown edges apart from their shaded interiors. A wide
    # blur makes the two sides the same class on small avenue trees.
    canopy = cv2.GaussianBlur(tone.astype(np.float32), (0, 0), 0.55)
    broad = cv2.GaussianBlur(canopy, (0, 0), 1.66)
    canopy = np.clip(canopy + 0.35 * (canopy - broad), 0, 255)
    frame = np.zeros_like(land)
    for shape in footprints:
        cv2.fillConvexPoly(frame, shape, 1)
    built = frame > 0
    margin = cv2.dilate(frame, np.ones((11, 11), np.uint8)) > 0
    wooded = (g > r + 4) & (g > b + 6)
    mountain = (zz < -395) | region(-1230, -300, -640, -111) | region(-521, -310, -190, 104)
    outside = big(
        (r > 219) & (g > 216) & (b > 207) & (r >= g) & (r - g < 10) & (r - b >= 10) & (r - b <= 20),
        1,
        120000,
    )
    fringe = (cv2.dilate(outside.astype(np.uint8), np.ones((117, 117), np.uint8)) > 0) & mountain
    cover = np.full(land.shape, c.LAWN, np.uint8)
    # Canopy closure, shaded interior, open brush and feathered forest edge.
    for a, k in (
        (0, c.THICKET),
        (49, c.WOOD),
        (74, c.GROVE),
        (97, c.LEAVES),
        (121, c.SCRUB),
        (155, c.PERIMETER),
    ):
        cover[mountain & (canopy >= a)] = k
    cover[~mountain & (canopy < 48)] = c.HEDGE
    cover[~mountain & (canopy > 87)] = c.GROVE
    cover[~mountain & wooded & (g - r > 50) & (b < 62)] = c.LAWN
    cover[~mountain & wooded & (g > 132) & (r > 102)] = c.OCHRE
    cover[(r > g + 4) & (r > b + 25) & ~mountain] = c.CLAY

    # Hold out architectural masses from the terrain classifier. Areas hidden
    # behind walls are filled with a continuous pavement or lawn.
    cover[margin & ~wooded] = c.HARDSCAPE
    cover[built & ~wooded] = c.FOUNDATION
    cover[~wooded & (tone < 76) & (~mountain | margin)] = c.SHADOW
    cover[(tone < 38) & ~mountain] = c.HEDGE
    cover[(b >= g) & (g > r - 14) & (tone < 145) & (tone > 67) & ~wooded & ~built] = c.AVENUE
    cover[(tone > 134) & ~wooded & ~margin] = c.KERB
    cover[(r > 166) & (g > 150) & (b > 142) & ~built] = c.PAVING
    cover[(g > 212) & (r > 211) & (b > 209)] = c.WALK
    cover[margin & (tone > 182) & (tone < 222) & (g > r - 18)] = c.PAVING
    cover[margin & (g < r - 28) & (r > 102) & (b > g - 44) & ~built] = c.BRICK
    # Adjacent canopies cast shade on the hardscape. Classify each patch
    # with the same closure thresholds on slopes and in the courtyards.
    canopy_edge = wooded & (canopy < 172)
    for a, k in (
        (0, c.THICKET),
        (48, c.WOOD),
        (72, c.GROVE),
        (94, c.LEAVES),
        (116, c.SCRUB),
        (150, c.LICHEN),
    ):
        cover[canopy_edge & (canopy >= a)] = k
    lawn = canopy_edge & (g - r >= 31) & (g - b >= 43) & (~mountain | (np.abs(canopy - broad) < 6))
    cover[lawn & (tone < 112)] = c.LAWN
    cover[lawn & (tone < 64)] = c.HEDGE
    cover[lawn & (tone >= 104)] = c.OCHRE
    cover[canopy_edge & (g - b > 62) & (r > b + 37) & (g > 121)] = c.OCHRE
    cover[(~wooded) & (r > g + 18) & (g > b + 15) & (tone < 117)] = c.MULCH
    cover[(~wooded) & (tone >= 118) & (tone < 149) & (g > r - 30) & (~mountain | margin)] = (
        c.HARDSCAPE
    )
    cover[(~wooded) & (tone >= 149) & (tone < 181) & (g > r - 30) & (~mountain | margin)] = c.KERB
    cover[(~wooded) & (tone >= 181) & (tone < 220) & (g > r - 30) & (~mountain | margin)] = c.PAVING
    cover[(~wooded) & (tone >= 220) & (~mountain | margin)] = c.WALK
    cover[(~wooded) & (tone > 163) & (r > g + 19) & (g > b + 13)] = c.SANDSTONE
    cover[(~wooded) & (tone < 112) & (b > g + 5) & (b > r) & (~mountain | margin)] = c.AVENUE
    cover[(~wooded) & (tone < 75) & (r > g - 18) & (g > r - 17) & (~mountain | margin)] = c.SHADOW
    cover[fringe & (canopy > 147)] = c.PERIMETER
    cover[fringe & (canopy > 202)] = c.PAPER
    cover[outside] = c.PAPER

    # Campus pools, canals and small embayments, then distinct playing fields.
    lakes = big((g > r + 19) & (b > g - 16) & (b > 85) & (r < 160), 1, 90) & region(
        -418, 938, -728, 158
    )
    cover[lakes] = c.LAKE
    cover[lakes & (g < 136)] = c.DEEP
    cover[lakes & (g > 160)] = c.SHALLOWS
    cover[lakes & (b > g + 22) & (r < 98)] = c.BASIN
    sports = region(344, 827, -330, 71) | region(-667, -463, 4, 152)
    cover[sports & (g > r + 25) & (g > 147) & (b > r - 35) & (g > b + 30)] = c.FIELD
    cover[sports & (r > 170) & (g < r - 50)] = c.TRACK
    cover[sports & (r > 179) & (g < r - 80) & (b > g - 13)] = c.RED_COURT
    cover[sports & (g > 151) & (r > 175) & (b < g - 28) & (g < r - 18)] = c.INFIELD
    cover[sports & (g > r + 25) & (b < g - 8) & (g > 150) & (b > r + 5)] = c.TENNIS
    cover[region(-1340, -1050, -260, 164) & (r > 155) & (g > 122) & (r > b + 34)] = c.SAND
    # Remove single-cell speckle from the land-use layer.
    middle = cv2.medianBlur(cover, 3)
    isolated = cv2.boxFilter((middle != cover).astype(np.float32), -1, (3, 3)) < 0.18
    replace = isolated & (cover != c.WALK) & (cover != c.PAVING)
    cover[replace] = middle[replace]
    return cover
