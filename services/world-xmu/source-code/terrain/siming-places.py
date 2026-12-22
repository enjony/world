"""Reconcile the independent, Siming-only university and OSM inventories.

Nothing is downloaded here. Public checkouts audit the reviewed facts and raw OSM.
Supply the local archive to also detect new/changed/deleted university records.
"""
import argparse
import hashlib
import json
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MAP = ROOT / "data/survey/xmu-map"
SOURCE = MAP / "source-inventory.json"
OSM = ROOT / "data/osm"
CAMPUS = 377507


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def unique(items, scope):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError(f"duplicate {scope} key {key}")
        result[key] = value
    return dict(sorted(result.items()))


def matching(want, got, scope):
    add, remove = set(want) - set(got), set(got) - set(want)
    changed = [k for k in want.keys() & got.keys() if want[k] != got[k]]
    if add or remove or changed:
        raise ValueError(f"{scope} missing {sorted(add)}, extra {sorted(remove)}, "
                         f"changed {sorted(changed)}")


def stamp(points):
    # Compare geometry changes without republishing the university's polygons.
    canonical = json.dumps(points, separators=(",", ":"), allow_nan=False).encode()
    return hashlib.sha256(canonical).hexdigest()[:24]


def snapshot(directory):
    def load(stem):
        return read(directory / "archive" / (stem + ".json"))

    def siming(record):
        if record.get("campusId") == CAMPUS:
            return
        # Two historical sports events have a campus label but no FK.
        if record.get("campusId") is None and record.get("campus") == "思明校区":
            return
        raise ValueError(f"unexpected campus in {record.get('id')}")

    rings = load("boundaries")
    repeated = {i: n for i, n in Counter(r["id"] for r in rings).items() if n > 1}
    if repeated != {510828: 2}:
        raise ValueError(f"review repeated area IDs {repeated}")
    def latitude(row):
        return sum(p[1] for p in row["points"]) / len(row["points"])

    twins = sorted((r for r in rings if r["id"] == 510828), key=latitude, reverse=True)
    rows = []
    for b in rings:
        if b.get("inferredCampusId") != CAMPUS or b.get("has3DModel") is not False:
            raise ValueError(f"review source and campus for {b['id']}")
        key = "b" + str(b["id"])
        if b["id"] == 510828:
            key += "-a" if b is twins[0] else "-b"
        rows.append((key, [b["name"], "area", stamp(b["points"]), b.get("aliasName") or ""]))

    def point(key, item, kind):
        siming(item)
        return key + str(item["id"]), [item["name"], kind, stamp(item.get("point") or item.get("points"))]

    scenic, = load("scenic")
    siming(scenic)
    rows.extend(point("s", p, "scenic") for p in scenic["places"])
    facilities, = load("facilities")
    siming(facilities)
    categories = unique(((c["code"], c["name"]) for c in load("categories")), "category")
    groups = unique(((g["category"], g["places"]) for g in facilities["categories"]), "facility")
    if categories.keys() != groups.keys():
        raise ValueError("review all facility categories, including empty categories")
    for kind, places in groups.items():
        rows.extend(point("p", p, kind) for p in places)

    centenary = load("centenary")
    if set(centenary) != {"servicePoints", "eventLocations"}:
        raise ValueError("review new anniversary groups")
    for group, key in [("servicePoints", "m"), ("eventLocations", "e")]:
        rows.extend(point(key, p, group) for p in centenary[group])
    for a in load("organizations"):
        rows.append(("a-" + a["id"], [a["name"], "college", a["site"]]))
    return {"categories": categories, "records": unique(rows, "university")}


def osm_inventory(raw):
    rows = []
    for item in raw:
        if item.tag not in {"node", "way", "relation"}:
            continue
        tags = {p.get("k"): p.get("v") for p in item.findall("tag")}
        if "leisure" in tags:
            rows.append((item.tag[0] + item.attrib["id"], tags["leisure"]))
    return unique(rows, "OSM leisure")


def encode(data):
    # One source key per line so a coordinate-only update is reviewable.
    def line(value):
        return json.dumps(value, ensure_ascii=False, separators=(", ", ": "))

    body = []
    for name, group in data.items():
        fields = ",\n".join(f"    {line(k)}: {line(v)}" for k, v in group.items())
        body.append(f'  "{name}": {{\n{fields}\n  }}')
    return "{\n" + ",\n".join(body) + "\n}\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--check", action="store_true")
    action.add_argument("--export", type=Path, metavar="CANDIDATE")
    args = parser.parse_args()
    if args.export and args.export.resolve() == SOURCE.resolve():
        parser.error("compare the candidate with the reviewed inventory before replacing it")
    reviewed = read(SOURCE)
    osm = (OSM / "raw/siming.osm").read_bytes()
    raw = osm_inventory(ET.fromstring(osm))
    # Without a local archive, refresh only the public OSM portion. The
    # university inventory stays independent of the game's exported places.
    current = snapshot(args.archive) if args.archive else dict(reviewed)
    current["leisure"] = raw
    current["raw"] = {"siming.osm": hashlib.sha256(osm).hexdigest()}
    if args.export:
        args.export.write_text(encode(current), encoding="utf-8")
        return
    for key, group in current.items():
        matching(group, reviewed[key], "inventory " + key)
    recreation = unique(((k, kind) for kind, group in read(OSM / "recreation.json").items()
                         for k in group), "OSM shapes")
    matching({k: v for k, v in raw.items() if not k.startswith("n")}, recreation, "OSM export")
    records = reviewed["records"]
    places = unique(((r["key"], r) for r in read(MAP / "places.json")), "game")
    matching({k: True for k in records if k.startswith(("b", "s", "p"))},
             {k: True for k in places}, "places")
    schools = unique((("a-" + v["id"], [v["name"], "college", v["site"]])
                      for v in read(MAP / "organizations.json")), "academic")
    matching({k: v for k, v in records.items() if k.startswith("a-")}, schools, "academic")
    print(f"{len(records)} university records, {len(places)} base places, "
          f"{len(recreation)} recreation shapes and {len(raw)-len(recreation)} labelled points")


if __name__ == "__main__":
    main()
