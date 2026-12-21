"""Download, convert or verify the Siming OpenStreetMap extract with Python 3.10+."""

import argparse
import gzip
import hashlib
import json
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data/osm"
RAW = DATA / "raw/siming.osm"
SOURCE = DATA / "raw/source.json"
LEGACY = ROOT / "source-code/frontend-web-ux/src/pages/home/siming.json"
BBOX = "118.078,24.429,118.117,24.447"
URL = f"https://api.openstreetmap.org/api/0.6/map?bbox={BBOX}"
LICENSE = (
    "© OpenStreetMap contributors, https://www.openstreetmap.org/copyright (ODbL 1.0)"
)
ORIGIN = [118.1, 24.437]
SCALE = [101390, -110760]
WIDTH = {
    "trunk": 10,
    "trunk_link": 8,
    "residential": 10,
    "secondary": 11,
    "tertiary": 9,
    "primary": 12,
    "pedestrian": 5,
    "service": 7,
    "footway": 2.4,
    "path": 1.8,
    "steps": 2,
    "cycleway": 3,
}
# OSM does not name the two eastern university parcels or the housing areas.
# These are spatial checks, not assignments of land ownership.
CAMPUS = [154986493, 1574868129, 1574868130]
HOUSING = [1587393253, 1587334090, 1080160243]
SEPARATE = {1362798450: "群贤校门", 560033609: "芙蓉隧道西口上盖 · 560033609"}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def encode(value, *, pretty=False):
    options = {"indent": 2} if pretty else {"separators": (",", ":")}
    return (
        json.dumps(value, ensure_ascii=False, allow_nan=False, **options) + "\n"
    ).encode()


def download():
    request = urllib.request.Request(
        URL,
        headers={
            "User-Agent": "World-XMU/1.0 (local campus map)",
            "Accept-Encoding": "gzip",
        },
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        raw = response.read()
        if response.headers.get("Content-Encoding") == "gzip":
            raw = gzip.decompress(raw)
        return raw, provenance(raw, response.headers["Date"])


def provenance(raw, date):
    return {
        "url": URL,
        "bboxWestSouthEastNorth": list(map(float, BBOX.split(","))),
        "retrievedAtUTC": parsedate_to_datetime(date).isoformat(),
        "license": LICENSE,
        "licenseURL": "https://opendatacommons.org/licenses/odbl/1-0/",
        "bytes": len(raw),
        "sha256": sha256(raw),
    }


def tags_of(element):
    return {v.attrib["k"]: v.attrib["v"] for v in element.findall("tag")}


def project(node):
    return [
        round((float(node.attrib[axis]) - origin) * scale, 1)
        for axis, origin, scale in zip(("lon", "lat"), ORIGIN, SCALE)
    ]


def area(points):
    return (
        abs(
            sum(
                x * b - z * a for (x, z), (a, b) in zip(points, points[1:] + points[:1])
            )
        )
        / 2
    )


def centre(points):
    return [(min(axis) + max(axis)) / 2 for axis in zip(*points)]


def inside(point, polygon):
    x, z = point
    return (
        sum(
            (az > z) != (bz > z) and x < ax + (z - az) * (bx - ax) / (bz - az)
            for (ax, az), (bx, bz) in zip(polygon, polygon[1:] + polygon[:1])
        )
        % 2
        == 1
    )


def height(t, previous):
    if "height" in t:
        return float(t["height"].removesuffix(" m")), "height"
    if "building:levels" in t:
        return 3.5 * float(t["building:levels"]), "building:levels × 3.5 m"
    if previous:
        return previous, "legacy estimate"
    return (6 if t["building"] == "gatehouse" else 12), "default estimate"


def convert(raw, old):
    root = ET.fromstring(raw)
    bounds = root.find("bounds")
    actual = [float(bounds.attrib[k]) for k in ("minlon", "minlat", "maxlon", "maxlat")]
    if (
        root.tag != "osm"
        or root.find("error") is not None
        or actual != list(map(float, BBOX.split(",")))
    ):
        raise ValueError("Unexpected OSM extract or bounds")
    if old["origin"] != ORIGIN or old["scale"] != SCALE:
        raise ValueError("The existing scene uses a different projection")
    old_heights = {n: h for n, h, _ in old["buildings"]}
    points = {int(n.attrib["id"]): project(n) for n in root.findall("node")}
    ways = {int(w.attrib["id"]): w for w in root.findall("way")}
    tags = {n: tags_of(w) for n, w in ways.items()}
    paths = {
        n: [points[int(ref.attrib["ref"])] for ref in w.findall("nd")]
        for n, w in ways.items()
    }

    def ring(n):
        path = paths[n]
        if len(path) < 4 or path[0] != path[-1] or area(path) == 0:
            raise ValueError(f"Expected a closed area for OSM way {n}")
        return path[:-1]

    layers = {
        key: {}
        for key in (
            "water",
            "fields",
            "beaches",
            "campuses",
            "residential",
            "buildingParts",
            "coastlines",
        )
    }
    # The terrain exporter levels the ordinary pitches. Keep other leisure
    # areas separate so that a valley, a hill garden or a roof pool retains
    # its relief. Preserve element type as well as id (ways and relations
    # have separate id spaces).
    recreation = {}
    buildings, roads, heights = [], [], {}
    for n, t in sorted(tags.items()):
        if t.get("building", "no") != "no":
            h, heights[n] = height(t, old_heights.get(n))
            buildings.append([n, h, ring(n)])
        if t.get("building:part", "no") != "no":
            layers["buildingParts"][n] = ring(n)
        if "highway" in t:
            width = float(t["width"]) if "width" in t else WIDTH.get(t["highway"], 6)
            roads.append([n, width, int(t.get("bridge", "no") != "no"), paths[n]])
        if t.get("natural") == "coastline":
            layers["coastlines"][n] = paths[n]
        if t.get("natural") == "water":
            layers["water"][n] = ring(n)
        if t.get("natural") == "beach":
            layers["beaches"][n] = ring(n)
        if t.get("leisure") == "pitch":
            layers["fields"][n] = ring(n)
        elif "leisure" in t:
            recreation.setdefault(t["leisure"], {})[f"w{n}"] = {
                "outer": [ring(n)], "inner": []
            }
        if t.get("amenity") == "university":
            layers["campuses"][n] = ring(n)
        if t.get("landuse") == "residential":
            layers["residential"][n] = ring(n)

    # For this extract each relevant outer/inner member is a complete ring.
    # Keep the outer way id for compatibility with the existing Furong Lake lookup.
    relations = {}
    for rel in root.findall("relation"):
        t = tags_of(rel)
        if t.get("type") != "multipolygon":
            continue
        layer = {"water": "water", "beach": "beaches"}.get(t.get("natural"))
        if t.get("leisure") == "pitch":
            layer = "fields"
        elif "leisure" in t:
            parts = {"outer": [], "inner": []}
            for member in rel.findall("member"):
                if member.get("type") != "way" or member.get("role") not in parts:
                    raise ValueError(f"Review leisure relation {rel.get('id')}")
                parts[member.get("role")].append(ring(int(member.get("ref"))))
            if not parts["outer"]:
                raise ValueError(f"No outline for leisure relation {rel.get('id')}")
            recreation.setdefault(t["leisure"], {})[f"r{rel.get('id')}"] = parts
        if t.get("building"):
            raise ValueError("Review new multipolygon building before publishing")
        if not layer:
            continue
        members = rel.findall("member")
        outer = [int(m.attrib["ref"]) for m in members if m.attrib["role"] == "outer"]
        inner = [int(m.attrib["ref"]) for m in members if m.attrib["role"] == "inner"]
        for n in outer:
            layers[layer][n] = ring(n)
        relations[int(rel.attrib["id"])] = {
            "tags": t,
            "outer": outer,
            "inner": [[n, ring(n)] for n in inner],
        }

    # Close the local coastline north of the extract for the legacy land mask.
    west, east = (layers["coastlines"][n] for n in (334467977, 240390729))
    if west[-1] != east[0] or len(layers["coastlines"]) != 2:
        raise ValueError("Coastline changed, review land mask closure")
    land = west + east[1:] + [[east[-1][0], -1500], [west[0][0], -1500]]
    survey = {
        "license": LICENSE,
        "origin": ORIGIN,
        "scale": SCALE,
        "roads": roads,
        "buildings": buildings,
        **{key: sorted(layer.items()) for key, layer in layers.items()},
        "sand": [p for _, p in sorted(layers["beaches"].items())],
        "land": land,
        "heightSources": heights,
        "tags": tags,
        "multipolygons": relations,
        "namedNodes": [
            [int(n.attrib["id"]), points[int(n.attrib["id"])], tags_of(n)]
            for n in root.findall("node")
            if "name" in tags_of(n)
        ],
    }
    return survey, recreation, {tag: len(root.findall(tag)) for tag in ("node", "way", "relation")}


def audit(survey, old, source, counts, output):
    buildings = {n: p for n, _, p in survey["buildings"]}
    old_ids = {n for n, _, _ in old["buildings"]}
    if len(old_ids) != len(old["buildings"]):
        raise ValueError("Duplicate legacy building ids")
    if not old_ids <= buildings.keys():
        raise ValueError("Missing original OSM ways, inspect any edits or deletions")
    areas = dict(survey["campuses"] + survey["residential"])
    in_area = {
        n: sorted(i for i, p in buildings.items() if inside(centre(p), areas[n]))
        for n in CAMPUS + HOUSING
    }
    in_campus = set().union(*(in_area[n] for n in CAMPUS))
    report = {
        "license": LICENSE,
        "retrievedAtUTC": source["retrievedAtUTC"],
        "sha256": {
            "raw/siming.osm": source["sha256"],
            "siming.json": sha256(output),
            str(LEGACY.relative_to(ROOT)): sha256(LEGACY.read_bytes()),
        },
        "osm": counts,
        "heightSources": dict(Counter(survey["heightSources"].values())),
        "buildingIdsByParcelUsingBBoxCentre": in_area,
        "outsideUniversityParcels": sorted(buildings.keys() - in_campus),
        "separatelyModeledInLegacyScene": {
            n: v for n, v in SEPARATE.items() if n in buildings
        },
        "heightChangesOldToNew": {},
        "roadWidthChangesOldToNew": {},
        "bridgeFlagChanges": [],
    }
    heights = {n: h for n, h, _ in survey["buildings"]}
    for n, h, _ in old["buildings"]:
        if h != heights[n]:
            report["heightChangesOldToNew"][n] = [h, heights[n]]
    for key in ("buildings", "water", "fields", "roads"):
        previous = {item[0] for item in old[key]}
        current = {item[0]: item[-1] for item in survey[key]}
        if len(current) != len(survey[key]):
            raise ValueError(f"Duplicate OSM way in {key}")
        info = report[key] = {
            "previousWayCount": len(previous),
            "wayCount": len(current),
            "matched": len(previous & current.keys()),
            "added": sorted(current.keys() - previous),
            "missing": sorted(previous - current.keys()),
        }
        if key == "roads":
            continue
        simplified, other = [], []
        for n, *_, before in old[key]:
            if n not in current or sorted(before) == sorted(current[n]):
                continue
            if all(v in current[n] for v in before):
                simplified.append(n)
            else:
                other.append(n)
        info["sameVertices"] = info["matched"] - len(simplified) - len(other)
        info["simplifiedInLegacyScene"] = simplified
        info["otherGeometryChanges"] = other

    roads = {n: (w, b, p) for n, w, b, p in survey["roads"]}
    same, clipped = [], []
    for n, w, b, p in old["roads"]:
        if n not in roads:
            continue
        width, bridge, path = roads[n]
        if w != width:
            report["roadWidthChangesOldToNew"][n] = [w, width]
        if b != bridge:
            report["bridgeFlagChanges"].append(n)
        if path == p:
            same.append(n)
        if any(not (-1870 <= x <= 1310 and -982 <= z <= 688) for x, z in path):
            clipped.append(n)
    report["roads"].update(
        {
            "previousSegmentCount": len(old["roads"]),
            "samePolylines": len(set(same)),
            "extendedBeyondLegacyBounds": sorted(set(clipped)),
        }
    )
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument(
        "--download", action="store_true", help="replace snapshot from the OSM API"
    )
    modes.add_argument(
        "--check", action="store_true", help="offline verification, never write"
    )
    args = parser.parse_args()
    if args.download:
        raw, source = download()
    else:
        raw, source = RAW.read_bytes(), json.loads(SOURCE.read_bytes())
    if (
        source["url"] != URL
        or source["sha256"] != sha256(raw)
        or source["bytes"] != len(raw)
    ):
        raise ValueError("Raw extract does not match its source record")
    old = json.loads(LEGACY.read_bytes())
    survey, recreation, counts = convert(raw, old)
    output = encode(survey)
    report = audit(survey, old, source, counts, output)
    files = {
        DATA / "siming.json": output,
        DATA / "recreation.json": encode(recreation),
        DATA / "coverage.json": encode(report, pretty=True),
    }
    if args.download:
        RAW.parent.mkdir(parents=True, exist_ok=True)
        files.update({RAW: raw, SOURCE: encode(source, pretty=True)})
    for path, data in files.items():
        if args.check:
            if path.read_bytes() != data:
                raise ValueError(f"Output differs from local reconstruction: {path}")
        else:
            path.write_bytes(data)
    print(
        f"{source['retrievedAtUTC']}  {report['sha256']['siming.json']}  data/osm/siming.json"
    )
    for layer in ("buildings", "roads", "water", "fields"):
        info = report[layer]
        print(
            f"{layer}: {info['wayCount']} ways, matched {info['matched']}/{info['previousWayCount']}"
        )


if __name__ == "__main__":
    main()
