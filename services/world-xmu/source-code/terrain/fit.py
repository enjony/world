"""Constrain heightfield triangles, not merely the elevations of widely spaced OSM nodes."""

from pathlib import Path
import time
import sys
import numpy as np
from scipy import sparse
from scipy.ndimage import gaussian_filter, binary_dilation, distance_transform_edt
from scipy.interpolate import PchipInterpolator
import shapely
from shapely import LineString, Polygon, Point
import osqp
from survey import (
    CAMPUS,
    SITES,
    REAL_ROADS,
    ROADS,
    X,
    Z,
    STEP,
    STRIDE,
    TAGS,
    FURONG,
    LAKE,
    TRACK,
    TUNNEL,
    HAIYUN,
    coarse,
    platforms,
    building_shapes,
    profiles,
    blend,
    ease,
    mask,
    box,
    bounds_center,
)


def trace(p):
    return np.r_[0, np.linalg.norm(np.diff(np.array(p), axis=0), axis=1).cumsum()]


def sample_path(path, spacing=2.0):
    s = trace(path)
    ab = np.linspace(0, s[-1], max(1, int(np.ceil(s[-1] / spacing))) + 1)
    x, z = (np.interp(ab, s, v) for v in np.asarray(path).T)
    return x, z, ab


def road_masks():
    # max gradient for the ground triangles near the centreline, in rise/run.
    limits = np.full(X.shape, np.inf)
    distances = np.full(X.shape, np.inf)
    for i, w, bridge, path in ROADS:
        if bridge or i == 151338217:
            continue
        kind = TAGS.get(str(i), {}).get("highway")
        r = 0.4 if kind == "steps" else 0.23 if w <= 3 else 0.108
        if i in (127162282, 127162412, 127162425, 152575077, 152575078):
            r = 0.099
        line = LineString(path)
        ind = mask(line, w / 2 + 17)
        d = shapely.distance(shapely.points(X[ind], Z[ind]), line)
        if i == 1240889779:
            # The northern hairpin crosses grid diagonals obliquely. Bound
            # the grade here without flattening the straight further south.
            r = np.where(np.hypot(X[ind] + 287, Z[ind] + 592) < 20, 0.095, r)
        limits[ind] = np.where(d <= w / 2 + 5.72, np.minimum(limits[ind], r), limits[ind])
        distances[ind] = np.minimum(distances[ind], d - w / 2)
    # These stone walks are on grade. The raised section between them
    # has its own slab and foundations. Keep the hill behind the bench.
    for path in SITES["shores"]:
        line = LineString(path)
        ind = mask(line, 12)
        d = shapely.distance(shapely.points(X[ind], Z[ind]), line)
        limits[ind] = np.where(d <= 6.85, np.minimum(limits[ind], 0.016), limits[ind])
        distances[ind] = np.minimum(distances[ind], d - 1.1)
    return limits, distances


def condition(land, dist):
    # Water/fields and documented platforms. Use the true vector shore to
    # avoid turning the entire bounding rectangle into a plateau.
    plane = np.full_like(land, np.nan)
    for p, y in platforms():
        plane[mask(p)] = y
    shore = LineString(CAMPUS["land"][:-4])
    coast = np.zeros(X.shape, bool)
    coast[mask(shore, 6)] = True
    off = ~shapely.intersects_xy(Polygon(CAMPUS["land"]), X, Z)
    off &= (Z > 0) | (X < -1480)
    off &= (Z > 130) | (X < -1480)
    # Continue land past the exhibition boundary into the eastern backdrop.
    off &= (Z < 729) | (X < 110)
    off &= X < 1515
    plane[coast | off] = 0
    # Keep the entry landings in front of the steep south-facing buildings,
    # with a blended transition back to the downhill drive.
    plane[mask(box(-390.85, 66.58, 0.1161, 26, 15))] = 24.54
    plane[mask(box(-435.32, 83.36, 0.1515, 26, 16))] = 26.67
    base = land.copy()
    # Blend the lower shore into the first inland roads. Sand runs back up to
    # the promenade, not to the height of the motorway viaduct.
    beach = np.zeros(X.shape, bool)
    for ring in CAMPUS["sand"]:
        beach[mask(Polygon(ring))] = True
    edge = distance_transform_edt(~coast) * STEP
    base[beach] = np.minimum(base[beach], edge[beach] * 0.061)
    base *= ease(edge / 21)
    base[off] = 0
    # Preserve the plateau on the landward side of the dam and the lake steps.
    k = (Z >= -348) & (Z <= -335) & (X >= -115) & (X <= -90)
    plane[k] = 50.6 + 1.4 * ease((-Z[k] - 338) / 6)
    line = next(p for i, w, b, p in REAL_ROADS if i == 152570609)
    plane[mask(LineString(line), 4)] = LAKE
    # Preserve the northwest arm at the same water level.
    plane[mask(Point(-101, -329), 10.75)] = 50.6
    # Tunnel portals and cover sit on different layers at the same X/Z.
    lateral = np.abs(Z + 116.9 + (X + 198.4) * 69.4 / 1003.8)
    entrance = (lateral <= 8.01) & (((X >= -216) & (X <= -200)) | ((X >= 808) & (X <= 828)))
    plane[entrance] = TUNNEL
    cover = (X >= -196) & (X <= 804) & (lateral <= 9)
    base[cover] = np.maximum(base[cover], TUNNEL + 6.65)
    plane[cover & ((X <= -180) | (X >= 791))] = TUNNEL + 6.65
    # Pin roads by distance, evaluating the point projected onto each line.
    course = np.full_like(plane, np.nan)
    clearance = np.full(X.shape, 999.0)
    for path, profile in profiles():
        line = LineString(path)
        ind = mask(line, 8)
        pts = shapely.points(X[ind], Z[ind])
        d = shapely.distance(pts, line)
        s = shapely.line_locate_point(line, pts)
        xp, fp = np.array(profile).T
        height = PchipInterpolator(xp, fp)(np.clip(s, xp[0], xp[-1]))
        use = d < clearance[ind]
        course[ind] = np.where(use, height, course[ind])
        clearance[ind] = np.where(use, d, clearance[ind])
    road = np.isfinite(course)
    pin = np.where(np.isfinite(plane), plane, course)

    # Smoothly propagate local corrections. Derive the buildings' reference
    # levels *after* road earthwork so the foundations follow their own street.
    def diffuse(arr, controls, scales):
        for sigma in scales:
            mask0 = np.isfinite(controls)
            weight = gaussian_filter(mask0.astype("f4"), sigma)
            diff = gaussian_filter(np.where(mask0, controls - arr, 0), sigma)
            arr = arr + diff / np.maximum(0.084, weight)
        return arr

    base = diffuse(base, pin, (13, 5, 2))
    pads = np.full_like(plane, np.nan)
    for label, p in building_shapes():
        ind = mask(p, 0.65)
        if not len(ind[0]):
            continue
        x, z = bounds_center(p)
        values = base[ind]
        y = np.percentile(values, 54)
        if label.startswith("haiyun-neighbors-N"):
            special = {"N01": 24, "N02": 20.1, "N03": 10.5, "N04": 20.1, "N05": 15.6, "N06": 23.5}
            y = special.get(label.split("-")[-1], y)
        closely = np.isfinite(plane[ind])
        if closely.sum() > 0.4 * len(values):
            y = np.median(plane[ind][closely])
        pads[ind] = y
    pads[dist < 1.5] = np.nan
    pads[cover & (X < -174)] = TUNNEL + 6.65
    base = diffuse(base, np.where(np.isfinite(pin), pin, pads), (4, 1.6))
    base = np.where(np.isfinite(pads), blend(base, np.nan_to_num(pads), 0.75), base)
    base = np.where(road, course, base)
    base = np.where(np.isfinite(plane), plane, base)
    base[cover] = np.maximum(TUNNEL + 6.65, base[cover])
    return np.maximum(base, 0), plane, pads, course, cover, off


def grade_banks(out, hard):
    # Settle steep seams between separately graded pads. Project the slope
    # limit onto each edge, distributing the cut/fill between unlocked ends.
    # No route, portal, shoreline or survey control is allowed to move.
    slope = np.zeros_like(out, dtype=bool)
    for axis in (0, 1):
        slope |= np.abs(out - np.roll(out, 1, axis)) > STEP * 0.42
    work = binary_dilation(slope, iterations=8)
    work[[0, -1]] = False
    work[:, [0, -1]] = False
    seeds = np.flatnonzero(work)
    edges = []
    for offset in (1, STRIDE, STRIDE - 1, STRIDE + 1):
        i = seeds
        j = i + offset
        a, b = ~hard.ravel()[i], ~hard.ravel()[j]
        both = a & b
        edges.append(
            (
                i,
                j,
                np.where(both, 0.5, a),
                np.where(both, 0.5, b),
                STEP * 0.42 * (np.sqrt(2) if offset > 1 and offset != STRIDE else 1),
            )
        )
    y = out.ravel()
    for iteration in range(36):
        for i, j, a, b, limit in edges:
            delta = y[j] - y[i]
            move = (delta - np.clip(delta, -limit, limit)) * 0.46
            y[i] += a * move
            y[j] -= b * move


def solve(source, plane, pads, course, limits, dist, cover, off):
    near = np.isfinite(limits)
    fixed = np.isfinite(plane)
    entrances = ((X + 412) ** 2 + (Z - 78) ** 2) < 54**2
    active = binary_dilation(near, iterations=3) | entrances
    ids = np.full(X.size, -1, np.int32)
    idx = np.flatnonzero(active)
    n = len(idx)
    ids[idx] = np.arange(n)
    print("active", n, "roads", near.sum(), "steps", np.count_nonzero(limits == 0.4), flush=True)
    # Direct elevation targets plus squared first and second differences.
    # Without curvature cost a fit to separate 30 m samples produces sawtooth
    # roads. All nearby roads share the same unknowns, including junctions.
    target = source.ravel()[idx].astype(float)
    limited = limits.ravel()
    have = np.isfinite(course.ravel()[idx])
    anchor = fixed.ravel()[idx]
    pad = np.isfinite(pads.ravel()[idx])
    weight = np.where(anchor, 180, np.where(have, 45, np.where(pad, 1.2, 0.18)))
    weight = np.where(entrances.ravel()[idx] & ~anchor, weight * 0.35, weight)
    w = sparse.diags(weight)
    h = w @ target
    penalties = []
    inequalities = []
    caps = []

    def matrix(indices, factors):
        return sparse.coo_matrix(
            (
                np.concatenate([np.broadcast_to(f, (len(indices[0]),)) for f in factors]),
                (np.tile(np.arange(len(indices[0])), len(indices)), np.concatenate(indices)),
            ),
            shape=(len(indices[0]), n),
        ).tocsc()

    # Disconnect the two sides of the sea-facing retaining wall. Within
    # this short corridor the campus bend and the lower carriageway come
    # within 11 m. Smoothing across that break would bury the upper road.
    wall_band = (X >= -213) & (X <= -111) & (Z > 185) & (Z < 264)
    road_by_id = {
        num: LineString(p) for num, w, b, p in REAL_ROADS if num in (129281220, 1329802045)
    }
    pts = shapely.points(X[wall_band], Z[wall_band])
    side = np.zeros(X.size, dtype=np.int8)
    side[wall_band.ravel()] = np.where(
        shapely.distance(pts, road_by_id[129281220])
        < shapely.distance(pts, road_by_id[1329802045]),
        1,
        -1,
    )

    def compatible(j, k):
        return (side[j] * side[k] >= 0) & ~(
            (cover.ravel()[j] != cover.ravel()[k])
            & (
                ((X.ravel()[j] <= -196) & (X.ravel()[j] >= -200))
                | ((X.ravel()[j] >= 804) & (X.ravel()[j] <= 808))
            )
            & (np.abs(Z.ravel()[j] + 116.9 + (X.ravel()[j] + 198.4) * 69.4 / 1003.8) < 9)
        )

    for delta in (1, STRIDE, STRIDE - 1, STRIDE + 1):
        j = idx[(idx > STRIDE + 1) & (idx < X.size - STRIDE - 1)]
        j = j[(ids[j + delta] >= 0) & compatible(j, j + delta)]
        k = j + delta
        scale = 1 if delta in (1, STRIDE) else np.sqrt(2)
        slopes = np.minimum(limited[j], limited[k])
        edge = matrix([ids[j], ids[k]], [-1, 1])
        penalties.append(sparse.diags(np.where(np.isfinite(slopes), 1.7, 0.5) / scale) @ edge)
        # Enforce metre-scale limits on active cell edges. Never join a
        # portal face to the elevated roof across the deliberately cut cell.
        keep = np.isfinite(slopes)
        inequalities.append(edge[keep])
        caps.append(STEP * scale * slopes[keep])
        j = j[(ids[j - delta] >= 0) & compatible(j, j - delta)]
        strength = np.where(np.isfinite(limited[j]), 10.0, 2.0) / scale**2
        penalties.append(
            matrix([ids[j - delta], ids[j], ids[j + delta]], [strength, -2 * strength, strength])
        )
    # At the edge of the two old courts the Law road turns downhill
    # towards Arts. Constrain the slope along each segment of the drive,
    # including both orientations of the terrain triangles. Leave room for
    # the centimetre quantisation used by the web terrain.
    approach = SITES["artsApproach"][3]
    for start, end in zip(approach, approach[1:]):
        axis = np.subtract(end, start)
        dx, dz = axis / np.linalg.norm(axis)
        line = LineString([start, end])
        ind = mask(line, STEP * 2)
        corners = np.ravel_multi_index(ind, X.shape)
        for sign in (1, -1):
            pts = shapely.points(X[ind] + sign * STEP / 3, Z[ind] + sign * STEP / 3)
            j = corners[shapely.distance(pts, line) <= 0.76 * STEP]
            grade = matrix(
                [ids[j], ids[j + sign], ids[j + sign * STRIDE]], [-dx - dz, dx, dz]
            )
            inequalities.append(grade)
            caps.append(np.full(len(j), STEP * 0.055))
    # On the dam, limit crossfall separately from the uphill grade. Project
    # each NE/SW triangle gradient onto the normal of the adjacent road.
    drive = LineString(SITES["west"][23:])

    def along(u):
        return shapely.get_coordinates(shapely.line_interpolate_point(drive, u))

    section = (X > -90) & (X < 114) & (Z > -334) & (Z < -235)
    for sign in (1, -1):
        j = idx[section.ravel()[idx]]
        pts = shapely.points(X.ravel()[j] + sign * STEP / 3, Z.ravel()[j] + sign * STEP / 3)
        keep = shapely.distance(pts, drive) < 5.5
        j = j[keep]
        s = shapely.line_locate_point(drive, pts[keep])
        dx, dz = (along(s + 3) - along(np.maximum(0, s - 3))).T
        norm = np.hypot(dx, dz)
        cross = matrix(
            [ids[j], ids[j + sign], ids[j + sign * STRIDE]],
            [(dz - dx) / norm, -dz / norm, dx / norm],
        )
        inequalities.append(cross)
        caps.append(np.full(len(j), STEP * 0.027))
    r = sparse.vstack(penalties, format="csc")
    regularized = sparse.triu(w + r.T @ r, format="csc")
    a = sparse.vstack(inequalities, format="csc")
    bound = np.concatenate(caps)
    # Lock critical interfaces in the solve. Overwriting them afterwards
    # produces a bump at the very last road segment before a portal or a dam.
    locks = np.full_like(source, np.nan)
    for key, ring in CAMPUS["water"]:
        if key in (177695044, 152570681):
            locks[mask(Polygon(ring), 5.66)] = FURONG if key == 177695044 else LAKE
    lateral = np.abs(Z + 116.9 + (X + 198.4) * 69.4 / 1003.8)
    opening = (lateral <= 7.25) & (((X >= -212) & (X <= -200)) | ((X >= 808) & (X <= 820)))
    # One datum beneath each running track, seating bank and studio stair.
    # Keep the Arts passage level up to its eastern exit. From there the
    # service road descends to the east gate.
    for x, z, angle, w, d, y in [
        (-728, 46, -0.194, 233, 75, TRACK),
        (-733, 93, -0.194, 205, 89, TRACK),
        (-975, -93, 1.12, 162, 86, 5),
        # Two courts in the university bird's-eye view, OSM 424890139.
        # Estimate from the last approach (127162453). Ease the west bank
        # down from the 24.7 m Law podium in two steps of the 4 m grid.
        (336, 348, 0, 32.2, 32.2, 21.0),
        (316, 346, 0, 1, 29, 22.4),
        (312, 346, 0, 1, 29, 23.65),
        (475, 386, -0.052, 55, 25, 17),
        (457, 401, -0.052, 44, 74, 17),
        (490, 423, -0.052, 74, 15, 17),
        (-757, -542, -1.972, 48, 46, 10),
        (-915, -582.44, -1.997, 18, 9, 9.2),
        (-853, -703, -0.37, 48, 31, 11),
        (-461, -409, -0.3, 45, 43, 13.25),
        (-750, -340, 0, 48, 45, 7.5),
        (803, -330, 0, 50, 39, 27),
        (1154, -342, 0, 40, 30, 21),
        # Reading room in the west wing of the apartment teaching block.
        # Lock the perimeter and south entry plus a grid interpolation margin.
        (1084, -282, 0, 34, 34, 20.2),
        # Game estimate. Flatten the climbing mat on the slope, including
        # an interpolation margin. Keep the road and path elevations.
        (-257.4, -765.2, 1.30, 33, 27, 68.35),
        (156.8, 228.5, -0.128, 32, 28, 20.7),
        (-1140, -234, -0.42, 55, 46, 5.5),
        (-1240, -150, 1.03, 49, 44, 4.2),
    ]:
        locks[mask(box(x, z, angle, w, d))] = y
    # The broad Qunxian pad used to raise a corner of two Yanwu courts
    # by 0.8 m. Carry the track level through each rectangle and its
    # interpolation margin, leaving the solver to blend the outer verge.
    for key, ring in CAMPUS["fields"]:
        if 1116456166 <= key <= 1116456184:
            locks[mask(Polygon(ring), 5.66)] = 5
    locks[mask(box(-390.85, 66.58, 0.1161, 26, 15))] = 24.54
    locks[mask(box(-435.32, 83.36, 0.1515, 26, 16))] = 26.67
    # Make the dock foundations and the rear court edge meet the hillside.
    # Buffer by one cell diagonal so interpolation cannot expose grass through planks.
    frame = SITES["mooring"]
    centre = frame["platform"]
    dock_angle = np.deg2rad(centre["bearingDeg"])

    def berth(u, v):
        return (
            centre["x"] + u * np.cos(dock_angle) + v * np.sin(dock_angle),
            centre["z"] + u * np.sin(dock_angle) - v * np.cos(dock_angle),
        )

    side = frame["courtPadU"]
    court = Polygon([berth(side, -5), berth(8, -5), berth(1.4, -31), berth(side, -31)])
    locks[mask(court, 5.66)] = LAKE
    locks[mask(box(-117, 195, -0.092, 51, 26))] = 17.15
    locks[mask(box(-106, 191, 0.209, 74, 39))] = 17.15
    locks[mask(box(-153, 183, 0.14, 24, 9))] = 16.6
    # Keep the landing and first tread in the same datum as the rigid steps.
    locks[mask(box(245, 248, 0, 20, 20))] = 24.7
    locks[opening] = TUNNEL
    locks[mask(Point(-101, -329), 8.5)] = 50.6
    for x, z, level in HAIYUN:
        locks[mask(Point(x, z), 5.7)] = level
    pinned = np.isfinite(locks.ravel()[idx])
    values = locks.ravel()[idx][pinned].astype(float)
    a = sparse.vstack([a, sparse.eye(n, format="csc")[pinned]], format="csc")
    lower = np.r_[-bound, values]
    upper = np.r_[bound, values]
    solver = osqp.OSQP()
    solver.setup(
        P=regularized / 200,
        q=-h / 200,
        A=a,
        l=lower,
        u=upper,
        eps_abs=0.001,
        eps_rel=0.00002,
        verbose=True,
        max_iter=3000,
        polishing=False,
        adaptive_rho_interval=50,
        scaled_termination=True,
        scaling=0,
        rho=0.5,
    )
    solver.warm_start(x=target)
    result = solver.solve(raise_error=False)
    print(
        "QP",
        result.info.status,
        result.info.iter,
        result.info.prim_res,
        result.info.dual_res,
        flush=True,
    )
    if not result.info.status.startswith("solved"):
        raise RuntimeError(result.info.status)
    out = source.copy()
    out.ravel()[idx] = result.x
    # Smooth the fill banks bordering roads. Keep roads and platforms intact.
    hard = near | fixed | entrances
    for i in range(14):
        v = gaussian_filter(out, 0.78)
        out = np.where(hard, out, blend(v, source, np.where(np.isfinite(pads), 0.6, 0.04)))
    out[fixed & (~active | (dist > 7))] = plane[fixed & (~active | (dist > 7))]
    out[cover] = np.maximum(out[cover], TUNNEL + 6.65)
    out[np.isfinite(locks)] = locks[np.isfinite(locks)]
    out[off] = 0
    grade_banks(out, near | fixed | off | cover | np.isfinite(locks))
    # The last course of the fan stair meets the upper terrace along an
    # arc. A rectangular pad alone leaves a step down at the ends.
    radius = np.hypot(X + 101, Z + 329)
    sector = (np.abs(np.arctan2(X + 101, -329 - Z)) < 1.09) & (radius < 19)
    top = (X >= -116) & (X <= -86) & (Z <= -344) & (Z >= -364)
    out[sector] = LAKE - 1.4 + 1.4 * np.clip((radius[sector] - 7.8) / 6.3, 0, 1)
    out[top] = LAKE
    return np.round(np.maximum(0, out).astype("f8"), 2)


def daxue_underpass(y):
    # The DSM blends the north Baicheng ramp (177433002) with Daxue
    # Road (183328694) underneath. Estimate the lower road profile, keeping
    # the pavement and adjacent footway continuous through the underpass.
    # Taper into the existing banks before reaching any building platforms.
    def ease(t):
        u = np.clip(t, 0, 1)
        return u * u * (3 - 2 * u)

    centre = 148.7 + (X + 534.7) * 18.9 / 144.8
    width = Z - centre
    fall = ease((X + 536) / 80)
    rise = ease((X + 438) / 58)
    level = 10.58 - fall * 3.04 + rise * 0.92
    crown = level - width * 0.014
    edge = np.where(width < 0, 11.0, 8.0)
    mask = ease((X + 536) / 26) * ease((-376 - X) / 36)
    mask *= 1 - ease((abs(width) - edge) / 10)
    return np.round(y + mask * (crown - y), 2)


def fit(folder):
    elev, ref = coarse(folder)
    limits, dist = road_masks()
    base, plane, pads, course, cover, off = condition(elev, dist)
    result = solve(base, plane, pads, course, limits, dist, cover, off)
    from jiannan import grade

    return daxue_underpass(grade(result)), ref


if __name__ == "__main__":
    t = time.monotonic()
    terrain, refs = fit(Path(sys.argv[1]))
    np.savez_compressed(sys.argv[2], y=terrain, **refs)
    print("height range", terrain.min(), terrain.max(), "time", time.monotonic() - t)
