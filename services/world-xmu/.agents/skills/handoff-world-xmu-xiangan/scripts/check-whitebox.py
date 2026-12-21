"""Exercise Astra and Three.js locally with a synthetic courtyard, without touching game assets."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ASTRA = HERE.parents[1] / "city-sandbox-astra" / "scripts"
BLENDER = os.environ.get("BLENDER", "blender")

# All dimensions are invented metres. Deliberately asymmetric to expose axis errors.
COURT = {
    "type": "Feature",
    "id": "test-court",
    "properties": {
        "building": "school",
        "ground_m": 4,
        "height": 12,
        "height_source": "synthetic",
        "ground_source": "synthetic",
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [
            [[10, 20], [30, 20], [30, 36], [10, 36], [10, 20]],
            [[14, 24], [14, 32], [26, 32], [26, 24], [14, 24]],
        ],
    },
}


def main():
    blender = [BLENDER, "--background", "--factory-startup", "--disable-autoexec"]
    checked = ["--python-exit-code", "1"]
    with tempfile.TemporaryDirectory(prefix="world-xiangan-check-") as directory:
        def run(*args):
            subprocess.run(args, cwd=directory, check=True)

        base = Path(directory)
        (base / "input.geojson").write_text(
            json.dumps({"type": "FeatureCollection", "features": [COURT]}), encoding="utf-8"
        )
        run(sys.executable, ASTRA / "context_audit.py", "input.geojson", "review.json",
            "--special", "^school$")
        review = json.loads((base / "review.json").read_bytes())
        if [row["id"] for row in review["review"]] != ["test-court"]:
            raise ValueError("Expected the synthetic school to be flagged for review")
        run(sys.executable, ASTRA / "prepare_blocks.py", "input.geojson", "blocks.json", "--local-m")
        run(*blender, *checked, "-P", ASTRA / "build_blocks.py", "--", "blocks.json", "test.blend")
        run(*blender, "test.blend", *checked, "-P", ASTRA / "scene_audit.py",
            "--", "--out", "audit.json")
        report = json.loads((base / "audit.json").read_bytes())
        scene, = report["scenes"]
        if report["missing"] or scene["whitebox_source_ids"] != 1 or scene["whitebox_holes"] != 1:
            raise ValueError("Missing dependencies, source ID or courtyard after reopening Blender")
        run(*blender, "test.blend", *checked, "--python-expr",
            "import bpy, os\n"
            "bpy.ops.export_scene.gltf(filepath=os.path.abspath('test.glb'), "
            "export_format='GLB', export_yup=True, export_extras=True)")
        run("bun", HERE / "check-glb.mjs", base / "test.glb")


if __name__ == "__main__":
    main()
