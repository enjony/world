"""After the white and detail builds, join Astra's untouched screening to local evidence.

python3 -B source-code/osm/review_context.py          # regenerate context-check.json
python3 -B source-code/osm/review_context.py --check  # compare without writing
"""

import argparse
import hashlib
import itertools
import json
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASTRA = "artifacts/rebuild/astra/"
REPORT = ROOT / ASTRA / "context-check.json"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def index(rows, key="id"):
    by_id = {str(row[key]): row for row in rows}
    require(len(by_id) == len(rows), f"Duplicate identifier in {key}")
    return by_id


def crosses(road, ring):
    """Detect a proper planar crossing, excluding a tangency at one vertex."""

    def side(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    return any(
        side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0
        for a, b in itertools.pairwise(road)
        for c, d in zip(ring, ring[1:] + ring[:1])
    )


def verify():
    hashes = {}

    def read(file):
        raw = (ROOT / file).read_bytes()
        hashes[file] = hashlib.sha256(raw).hexdigest()
        return json.loads(raw)

    decisions = read("data/osm/context-decisions.json")
    policy = index(decisions["review"])
    source = read("data/osm/raw/source.json")
    osm = read("data/osm/siming.json")
    layout = read("data/osm/white-layout.json")
    white = read("models/white-manifest.json")
    model = read("models/manifest.json")
    plan = read("artifacts/rebuild/plan.json")
    geo = index(read(ASTRA + "enu.geojson")["features"])
    blocks = read(ASTRA + "blocks.json")
    astra = index(blocks["buildings"])
    screening = read(ASTRA + "review.json")
    candidates = index(screening["review"])
    photos = index(read("real-world/sources.json"), "key")
    landmarks = index(read("data/survey/landmarks.json"))

    require(
        hashes["data/osm/siming.json"] == white["source"] == model["sourceSHA256"],
        "Mixed OSM versions",
    )
    require(
        hashes["data/osm/white-layout.json"]
        == white["layout"]
        == model["whiteLayoutSHA256"],
        "Mixed gameplay layouts",
    )
    require(
        hashes[ASTRA + "enu.geojson"]
        == blocks["meta"]["source_sha256"]
        == screening["blocks_sha256"],
        "Stale Astra inputs",
    )
    raw = (ROOT / "data/osm/raw/siming.osm").read_bytes()
    require(
        hashlib.sha256(raw).hexdigest() == source["sha256"], "Raw OSM checksum mismatch"
    )
    ways = {w.get("id"): w for w in ET.fromstring(raw).findall("way")}

    def metadata(key):
        way = ways[key]
        tags = {tag.get("k"): tag.get("v") for tag in way.findall("tag")}
        require(tags == osm["tags"][key], f"Raw OSM tags differ for {key}")
        return {
            "id": key,
            "version": int(way.get("version")),
            "timestamp": way.get("timestamp"),
            "tags": tags,
        }

    buildings = index(osm["buildings"], 0)
    active = index(layout["buildings"], 0)
    roads = index(osm["roads"], 0)
    footprints = index(plan["footprints"], "lot")
    counts = Counter(r[0] for r in plan["parts"])
    mapping = model["mapping"]
    passages = {k: p["lot"] for k, p in policy.items() if p["model"] == "passage"}
    require(
        passages == white["passages"] == layout["passages"] == plan["passages"],
        "Passage groups differ",
    )
    require(
        white["adjustments"] == decisions["adjustments"]
        and white["adjustments"].keys() <= active.keys(),
        "Unexpected layout shift",
    )
    require(
        not active.keys() & passages.keys()
        and active.keys() | passages.keys() == buildings.keys(),
        "Invalid passage exclusion",
    )
    require(
        set(map(str, plan["buildings"])) == active.keys()
        and len(active) == white["collisionOutlines"],
        "Plan/layout mismatch",
    )
    require(
        buildings.keys()
        == geo.keys()
        == astra.keys()
        == mapping.keys()
        == layout["buildingUses"].keys(),
        "Different OSM way lists",
    )
    require(
        len(buildings)
        == len(set(mapping.values()))
        == screening["total"]
        == white["ways"]
        == model["osmFootprints"],
        "Invalid model counts",
    )
    require(len(footprints) == model["extrudedShells"], "Unexpected shell count")
    require(
        policy.keys() == candidates.keys() | passages.keys()
        and len(candidates) == screening["selected"],
        "Update decisions to cover candidates and passages",
    )

    for key, (_, h, poly) in buildings.items():
        tags = osm["tags"][key]
        block, feature, lot = astra[key], geo[key], mapping[key]
        props, entry = feature["properties"], model["entries"][lot]
        ring = [[x, -z] for x, z in poly]
        require(
            feature["geometry"]["coordinates"] == [ring + [ring[0]]]
            and sorted(block["p"]) == sorted(ring),
            f"ENU geometry mismatch {key}",
        )
        require(
            layout["buildingUses"][key]
            == tags["building"]
            == block["type"]
            == props["building"],
            f"Building tags mismatch {key}",
        )
        require(
            h == block["h"] == props["height"]
            and osm["heightSources"][key]
            == props["height_source"]
            == block["height_source"]
            == entry["height_source"],
            f"Height mismatch {key}",
        )
        require(
            entry["source_id"] == key and entry["footprint_source"] == "OSM way/" + key,
            f"Wrong model ID {key}",
        )
        require(
            entry["shell"] == (lot in footprints)
            and entry["parts"] == counts[lot] + int(entry["shell"]) > 0,
            f"Model and plan differ {key}",
        )
        if key in active:
            offset = white["adjustments"].get(key, {}).get("south_m", 0)
            shifted = [[x, round(z + offset, 1)] for x, z in poly]
            require(
                active[key][1:] == [h, shifted], f"Unexpected gameplay footprint {key}"
            )
            if entry["shell"]:
                require(
                    footprints[lot]["outline"] == shifted,
                    f"Shell not on gameplay footprint {key}",
                )

    samples, rows, warnings = {}, [], []
    low, high = screening["floor_range"]
    for key, choice in policy.items():
        raw_way = metadata(key)
        tags = raw_way["tags"]
        _, height, outline = buildings[key]
        lot = mapping[key]
        entry = model["entries"][lot]
        block = astra[key]
        require(
            raw_way["version"] == choice["version"]
            and tags.get("name", "") == choice["name"]
            and height == choice["height_m"],
            f"Revisit decision {key}",
        )
        require(
            lot == choice["lot"]
            and entry["shell"] == (choice["model"] == "shell")
            and entry["landmark"] == choice.get("landmark"),
            f"Wrong model group {key}",
        )
        require(
            all(
                choice[k].strip()
                for k in ("decision", "reference", "change", "assumption")
            ),
            f"Incomplete decision {key}",
        )
        levels = float(tags["building:levels"]) if "building:levels" in tags else None
        ratio = height / levels if levels else None
        review = candidates.get(key)
        if review:
            require(
                (
                    review["name"],
                    review["kind"],
                    review["height_m"],
                    review["height_source"],
                    review["levels"],
                )
                == (
                    choice["name"],
                    tags["building"],
                    height,
                    entry["height_source"],
                    levels,
                ),
                f"Stale screening {key}",
            )
            if ratio and not low <= ratio <= high:
                require(
                    "check_height_per_storey" in review["reasons"],
                    f"Unflagged floor height {key}",
                )
                warnings.append(key)
        if entry["landmark"]:
            landmark = landmarks[entry["landmark"]]
            require(
                lot in landmark["lots"] and choice["photos"],
                f"Missing landmark references {key}",
            )
        for ref in choice["photos"]:
            photo = photos[ref]
            require(
                choice["photo_scope"] in ("direct", "context"),
                f"Unknown photo role {key}",
            )
            if entry["landmark"]:
                require(
                    photo["file"] in landmark["photos"],
                    f"Unrelated landmark photo {ref}",
                )
            path = ROOT / "real-world" / photo["file"]
            require(
                hashlib.sha256(path.read_bytes()).hexdigest() == photo["sha256"],
                f"Stale photo {ref}",
            )
            samples[ref] = {
                field: photo[field]
                for field in (
                    "file",
                    "scene",
                    "view",
                    "date",
                    "author",
                    "license",
                    "source",
                    "url",
                    "sha256",
                )
            }

        row = {
            **choice,
            "screening": review,
            "osm": raw_way,
            "white_outline_xz_m": outline,
            "ground_m": block["ground_m"],
            "height_per_storey_m": ratio,
            "manifest": entry,
        }
        if key in passages:
            row["crossing_roads"] = []
            for road in choice["roads"]:
                require(
                    crosses(roads[road][-1], outline),
                    f"Road {road} misses passage {key}",
                )
                row["crossing_roads"].append(metadata(road))
            parts = [p for p in plan["parts"] if p[0] == lot]
            row["components"] = Counter(p[1] for p in parts)
            if key == "560033609":
                require(
                    all(p[1] == "block" and p[10] == p[12] == 0 for p in parts),
                    "Recheck overhead geometry",
                )
                row["underside_y_m"] = round(min(p[5] - p[8] / 2 for p in parts), 5)
                require(row["underside_y_m"] == 6.55, "Tunnel slab height changed")
        rows.append(row)

    return {
        "scope": decisions["scope"],
        "limits": "核验 OSM、筛查、模型清单、构件计划和样本照片。道路交点按平面计算，未实测净空或测试游戏碰撞。照片路径相对 real-world/。",
        "summary": {
            "ways": len(buildings),
            "selected": len(candidates),
            "passages": len(passages),
            "overlap": sorted(candidates.keys() & passages.keys()),
            "reviewed": len(rows),
            "photos": len(samples),
            "unresolved_height_per_storey": warnings,
        },
        "source": source,
        "sha256": hashes,
        "screening": {k: v for k, v in screening.items() if k != "review"},
        "adjustments": white["adjustments"],
        "review": rows,
        "photos": samples,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="compare the saved report without writing"
    )
    args = parser.parse_args()
    result = verify()
    report = (
        json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2) + "\n"
    ).encode()
    if args.check:
        require(REPORT.read_bytes() == report, "Regenerate context-check.json")
    else:
        REPORT.write_bytes(report)
    print(result["summary"])
