"""Optional geometric comparison with the existing game map. Requires Shapely 2."""

import json
from collections import defaultdict

from shapely import LineString, MultiLineString, Polygon, box
from siming import DATA, LEGACY


def compare():
    old = json.loads(LEGACY.read_bytes())
    new = json.loads((DATA / "siming.json").read_bytes())
    for layer in ("buildings", "water", "fields", "campuses", "residential", "beaches"):
        current = {n: Polygon(p) for n, *_, p in new[layer]}
        invalid = [n for n, p in current.items() if p.is_empty or not p.is_valid]
        if invalid:
            raise ValueError(f"{layer}: invalid polygons {invalid}")
        if layer not in old:
            continue
        errors = {}
        for n, *_, p in old[layer]:
            before, after = Polygon(p), current[n]
            distance = before.exterior.hausdorff_distance(after.exterior)
            errors[n] = distance
            if distance > 0.5:
                dx = after.centroid.x - before.centroid.x
                dz = after.centroid.y - before.centroid.y
                print(f"{layer} {n}: Δx {dx:.3f} m, Δz {dz:.3f} m")
        restored = [d for d in errors.values() if 0 < d <= 0.5]
        print(
            f"{layer}: {len(errors)} compared, {len(restored)} with differences "
            f"up to 0.5 m, maximum in this range {max(restored, default=0):.3f} m"
        )

    # Compare against the same rectangle as the old game and group split ways.
    bounds = box(-1870, -982, 1310, 688)
    previous = defaultdict(list)
    for n, _, _, p in old["roads"]:
        previous[n].append(p)
    errors, added = {}, []
    for n, _, _, p in new["roads"]:
        clipped = LineString(p).intersection(bounds)
        if n not in previous:
            if clipped.length > 0:
                added.append(n)
            continue
        if clipped.is_empty:
            raise ValueError(f"Road {n} no longer intersects legacy bounds")
        errors[n] = MultiLineString(previous[n]).hausdorff_distance(clipped)
    missing = previous.keys() - errors.keys()
    if missing:
        raise ValueError(f"Missing road ids {missing}")
    print(f"roads: {len(errors)} compared, maximum {max(errors.values()):.3f} m")
    print(f"Additional roads inside previous bounds: {added}")


if __name__ == "__main__":
    compare()
