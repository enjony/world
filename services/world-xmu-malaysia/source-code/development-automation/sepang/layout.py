"""Survey bases shared by the Blender model, camera plates and game export.

In each local system +X runs to the right as seen from the public frontage.
+Y goes into the building and +Z is up. Distances are in metres.
"""
from pathlib import Path
import json
import math

SERVICE = Path(__file__).resolve().parents[3]
DATA = SERVICE / "data" / "sepang"
MODELS = SERVICE / "models" / "sepang"

# Key -> OSM way, title, approximate angle of the local X axis in EN,
# storeys, estimated eaves height in metres. The plan uses the nearest edge.
# Only Bell Suites and KIPMall carry an OSM building:levels tag.
landmarks = {
    "avenue": (793403995, "Bell Avenue", 178, 2, 9.6),
    "bell": (793403997, "Bell Suites", -178, 17, 56.8),
    "olive": (793403988, "The Olive", 16, 22, 69.2),
    "jasper": (1184780109, "Jasper Square", 103, 2, 9.2),
    "tangerine": (1185477944, "Tangerine Suites", 0, 20, 63.6),
    "giverny": (793403920, "Giverny Walk", -48, 3, 12.7),
    "mall": (661617399, "KIPMall Kota Warisan", -90, 2, 11.9),
    "core": (886413867, "CORE SoHo Suites", 180, 12, 41.7),
    "arena": (1185186085, "Arena Xchange", 97, 3, 13.1),
    "erl": (165373122, "Salak Tinggi ERL", -96, 1, 10.7),
}


def metric(lonlat):
    lon, lat = lonlat
    return (lon - 101.7029) * 111184.4, (lat - 2.8329) * 110577.0


def rotate(x, y, angle):
    c, s = math.cos(angle), math.sin(angle)
    return x*c - y*s, x*s + y*c


def frame(site):
    way, name, ref, levels, h = landmarks[site["id"]]
    assert way == site["way"] and levels == site.get("levels", levels)
    points = [metric(p) for p in site["lonlat"]]
    angles = []
    for (x, y), (u, v) in zip(points, points[1:] + points[:1]):
        a = math.atan2(v - y, u - x)
        a += math.pi * round((math.radians(ref) - a) / math.pi)
        if abs(math.degrees(a) - ref) < 7:
            angles.append((math.dist((x, y), (u, v)), a))
    angle = max(angles)[1]
    if site["id"] == "erl":
        # Align to the chord joining the two platform ends.
        angle = math.atan2(points[8][1] - points[0][1], points[8][0] - points[0][0])
    xs, ys = zip(*(rotate(x, y, -angle) for x, y in points))
    center = rotate((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, angle)
    def local(ll):
        x, y = metric(ll)
        return rotate(x - center[0], y - center[1], -angle)
    return dict(id=site["id"], name=name, way=way, angle=angle, center=center,
                width=max(xs) - min(xs), depth=max(ys) - min(ys), levels=levels,
                height=h, poly=[local(p) for p in site["lonlat"]],
                parts=[[local(p) for p in b["lonlat"]] for b in site["parts"]])


def plans():
    return [frame(s) for s in json.loads((DATA / "sites.json").read_text())["buildings"]]
