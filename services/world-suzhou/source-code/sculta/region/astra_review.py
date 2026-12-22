"""Apply Suzhou-only screening decisions to a *copy* of the upstream review.

Review is not a survey. No replacement dimensions here are represented as
measured. Preserve OSM height and storey fields and the original input file.
"""

from pathlib import Path
import json
import sys
from collections import Counter
import hashlib

from shapely.geometry import Polygon, Point, shape, mapping

from astra_inputs import write_fc


def main(folder, anchors):
    review = json.loads((folder / "review.json").read_text())
    raw = (folder / "blocks.geojson").read_bytes()
    assert hashlib.sha256(raw).hexdigest() == review["blocks_sha256"]
    tags = {entry["id"]: entry for entry in review["review"]}
    data = json.loads(raw)
    sites = json.loads(anchors.read_text())
    controls = [(site["id"], Polygon(r)) for site in sites for r in site["exclude"]]
    reserve = []
    changes = Counter()
    for f in data["features"]:
        key = f["id"]
        note = tags.get(key)
        p = f["properties"]
        g = shape(f["geometry"])
        # Valid OSM courtyards can touch each other or the shell at a
        # single vertex. Upstream requires disjoint indices on closed solids.
        # Narrow only the affected inner ring, enough for quarter-metre packing.
        if g.interiors:
            clean = []
            for ring in g.interiors:
                h = Polygon(ring)
                if h.intersects(g.exterior) or any(h.intersects(other) for other in clean):
                    h = h.buffer(-0.38, join_style="mitre")
                    changes["inset_touching_hole"] += 1
                if h.is_empty:
                    continue
                if isinstance(h, Polygon):
                    clean.append(h)
                else:
                    clean.extend(h.geoms)
            g = Polygon(g.exterior, [h.exterior for h in clean])
            assert g.is_valid
            f["geometry"] = mapping(g)
        x, y = g.bounds[0:2]
        point = Point((x + g.bounds[2]) / 2, -(y + g.bounds[3]) / 2)
        replaced = next((site for site, outline in controls if outline.contains(point)), None)
        if replaced:
            reserve.append(key)
            p["artwork"] = replaced
        if not note:
            continue
        note["reference"] = "OpenStreetMap " + p["osm_id"]
        note["decision"] = "retain source height"
        note["change"] = "none"
        if replaced:
            note["decision"] = "substitute authored geometry"
            note["change"] = replaced
        elif p["height_source"] == "typology_estimate":
            zones = [z["zone"] for z in note["zones"]]
            kind = p["building"]
            low = any(
                any(
                    k in z
                    for k in (
                        "园",
                        "景区",
                        "公园",
                        "park",
                        "古",
                        "寺",
                        "馆",
                        "山庄",
                        "庙",
                        "林",
                        "塔",
                        "斋",
                        "祠",
                        "城墙",
                    )
                )
                for z in zones
            )
            shed = kind in ("hangar", "industrial") or any(
                "车辆段" in z or "停车场" in z or "railway" in z for z in zones
            )
            roof = kind in ("temple", "pagoda", "pavilion", "xitai", "shrine")
            if shed:
                cap, style = 12.0, 33
            elif roof or low and g.area < 1000:
                cap, style = (5.5 if g.area < 120 else 9.0), 30
            elif low:
                cap, style = 13.0, 35
            else:
                cap, style = 14.0, p["style"]
            note["decision"] = "reviewed typology estimate"
            if p["height"] > cap or p["style"] != style:
                p["height"] = min(p["height"], cap)
                p["style"] = style
                p["height_source"] = "context_estimate"
                note["change"] = dict(height=p["height"], style=style)
                changes["adjusted"] += 1
        changes[note["decision"]] += 1
    (folder / "decisions.json").write_text(json.dumps(review, ensure_ascii=False, indent=2))
    (folder / "reserve.json").write_text(json.dumps(reserve))
    write_fc(folder / "reviewed-v2.geojson", data["features"])
    print(changes, "reserved", len(reserve), reserve)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
