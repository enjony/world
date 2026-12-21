"""Validate the whole photo tree and keep sandbox-only references out of paired QA."""

import hashlib
import json
from pathlib import Path


def verify_inventory(root, pairs):
    extra = json.loads((root / "sandbox-sources.json").read_bytes())
    photos = {row["file"] for row in pairs}
    shots = {row["render"] for row in pairs}
    hashes = {row["sha256"] for row in pairs}
    if not len(photos) == len(shots) == len(hashes) == len(pairs):
        raise ValueError("Duplicate paired files or photographs")

    for row in extra:
        name = row["file"]
        path = Path(name)
        if (
            len(path.parts) != 3
            or path.parts[:2] != ("web_images", row["scene"])
            or ".." in path.parts
            or name in photos
            or row["sha256"] in hashes
            or not row["source"]
            or "render" in row
        ):
            raise ValueError(f"Invalid or duplicate sandbox reference: {name}")
        if hashlib.sha256((root / path).read_bytes()).hexdigest() != row["sha256"]:
            raise ValueError(f"Sandbox photo changed: {name}")
        photos.add(name)
        hashes.add(row["sha256"])

    for folder, expected in (("web_images", photos), ("game_images", shots)):
        actual = {
            str(p.relative_to(root))
            for p in (root / folder).rglob("*")
            if p.is_file() and not p.name.startswith(".")
        }
        if actual != expected or any(len(Path(p).parts) != 3 for p in actual):
            raise ValueError(
                f"Missing or unexpected files under {folder}: {actual ^ expected}"
            )
