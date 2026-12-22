"""Create a local-only browser index over lossless captures and the verified cache."""

from pathlib import Path
import json
import os
from urllib.parse import quote


def write_review(cache: Path, out: Path, capture: dict, summary: dict, cells: list, wings: list):
    # Keep exact pass/fail values. Tile names come from the pinned survey.
    # Reuse the captured batches so the page never decodes the 8K mosaic.
    names = {row["tile"]: i for i, row in enumerate(cells)}
    batches = [[b[k] for k in ("x", "y", "columns", "rows")] for b in capture["batches"]]
    samples = []
    for row in cells:
        x, y = row["column"], row["row"]
        matches = [
            i
            for i, (left, top, w, h) in enumerate(batches)
            if left <= x < left + w and top <= y < top + h
        ]
        if len(matches) != 1 or Path(row["tile"]).name != row["tile"]:
            raise ValueError("Unaddressable tile in review")
        samples.append(
            [
                x,
                y,
                row["tile"],
                matches[0],
                row["score"],
                round(row["lumaSSIM"], 6),
                None if row["edgeF1"] is None else round(row["edgeF1"], 6),
                row.get("building", {}).get("pixels", 0),
                row.get("building", {}).get("score"),
            ]
        )
    data = dict(
        reference=quote(Path(os.path.relpath((cache / "19").resolve(), out.resolve())).as_posix()),
        threshold=summary["threshold"],
        batches=batches,
        cells=samples,
        wings=[
            [w["name"], w["id"], w["score"], w["pixels"], [names[t] for t in w["cells"]]]
            for w in wings
        ],
    )
    template = Path(__file__).with_name("grid-review.html").read_text(encoding="utf-8")
    marker = "__SURVEY_JSON__"
    if template.count(marker) != 1:
        raise ValueError("Missing data slot in review page")
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    (out / "review.html").write_text(
        template.replace(marker, body.replace("<", "\\u003c")), encoding="utf-8"
    )
