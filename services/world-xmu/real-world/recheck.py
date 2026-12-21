"""Prepare paired previews and blank per-scene reviews, then validate or publish.

python real-world/recheck.py prepare
python real-world/recheck.py status
python real-world/recheck.py publish

Use --out to keep a separate batch. Preparing never edits the gallery. Publishing
requires a signed-off result and specific visual observations for every pair.
"""

import argparse
import csv
import hashlib
import json
import os
import shutil
import tempfile
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

from photo_inventory import verify_inventory

ROOT = Path(__file__).resolve().parent
REGISTRY = (
    ROOT.parent / "source-code/frontend-web-ux/src/pages/home/reference-views.json"
)
OUT = ROOT.parent / "artifacts/rebuild/review"
SIZE = (376, 274)
TILE = (780, 320)
PAIRS_PER_SHEET = 6


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, value):
    path.write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def load(path):
    def unique(pairs):
        data = dict(pairs)
        require(len(data) == len(pairs), f"Duplicate keys in {path}")
        return data

    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique)


def verify_pairs():
    rows = load(ROOT / "sources.json")
    registry = load(REGISTRY)
    with (ROOT / "sources.csv").open(encoding="utf-8-sig", newline="") as fp:
        source_csv = list(csv.DictReader(fp))
    require(len(rows) == len(source_csv), "Source lists have different lengths")
    verify_inventory(ROOT, rows)
    keys, shots, photos = set(), set(), set()
    scenes = defaultdict(list)
    for i, (row, entry) in enumerate(zip(rows, source_csv), 1):
        key, scene = row["key"], row["scene"]
        photo, frame = ROOT / row["file"], ROOT / row["render"]
        group = scenes[scene]
        number = f"{len(group) + 1:02d}"
        require(
            photo.stem == frame.stem == number
            and photo.parent.name == frame.parent.name == scene,
            f"Pair mismatch {key}",
        )
        require(
            key == entry["key"]
            and row["file"] == entry["file"]
            and row["render"] == entry["render"],
            f"CSV differs for {key}",
        )
        require(
            row["camera"] == registry[scene][len(group)] == json.loads(entry["camera"]),
            f"Camera mismatch {key}",
        )
        shot = sha(frame)
        require(sha(photo) == row["sha256"], f"Photo hash mismatch {key}")
        require(
            key not in keys and shot not in shots and row["sha256"] not in photos,
            f"Duplicate {key}",
        )
        keys.add(key)
        photos.add(row["sha256"])
        shots.add(shot)
        group.append(
            {
                "key": key,
                "index": number,
                "file": row["file"],
                "render": row["render"],
                "photo": row["sha256"],
                "shot": shot,
                "camera": row["camera"],
                "pair": f"pairs/{i:03d}-{key}.jpg",
            }
        )
    require(
        {k: len(v) for k, v in scenes.items()}
        == {k: len(v) for k, v in registry.items()},
        "Camera count mismatch",
    )
    return [
        {"id": f"{i:02d}", "scene": scene, "rows": rows}
        for i, (scene, rows) in enumerate(scenes.items(), 1)
    ]


def font(size):
    for face in (
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    ):
        if Path(face).exists():
            return ImageFont.truetype(face, size=size)
    return None


def draw_pair(row, scene, out):
    tile = Image.new("RGB", TILE, "#141a21")
    draw = ImageDraw.Draw(tile)
    ft = font(17)
    caption = f"{row['index']}   {row['key']}"
    if ft:
        caption = f"{scene}   " + caption
    draw.text((10, 9), caption, font=ft, fill="#f9fbfe")
    draw.text(
        (405, 9),
        "左为实拍     右为游戏" if ft else "PHOTO  |  GAME",
        font=ft,
        fill="#91c6e6",
    )
    with (
        Image.open(ROOT / row["file"]) as photo,
        Image.open(ROOT / row["render"]) as frame,
    ):
        ref = ImageOps.exif_transpose(photo)
        require(
            abs(ref.width * frame.height / (ref.height * frame.width) - 1) < 0.005,
            f"Aspect mismatch {row['key']}",
        )
        for i, source in enumerate((ref, frame)):
            image = ImageOps.contain(
                source.convert("RGB"), SIZE, Image.Resampling.LANCZOS
            )
            tile.paste(
                image,
                (
                    9 + i * 386 + (SIZE[0] - image.width) // 2,
                    36 + (SIZE[1] - image.height) // 2,
                ),
            )
    tile.save(out / row["pair"], quality=91, subsampling=0)
    return tile


def draw_group(group, out):
    code = group["id"]
    notes = {r["key"]: {"result": "", "note": ""} for r in group["rows"]}
    write(out / "notes" / f"{code}.json", notes)
    for start in range(0, len(group["rows"]), PAIRS_PER_SHEET):
        rows = group["rows"][start : start + PAIRS_PER_SHEET]
        sheet = Image.new(
            "RGB",
            (TILE[0] * 2 + 4, (TILE[1] + 4) * ((len(rows) + 1) // 2) - 4),
            "#354351",
        )
        for i, row in enumerate(rows):
            tile = draw_pair(row, group["scene"], out)
            sheet.paste(tile, ((i % 2) * (TILE[0] + 4), (i // 2) * (TILE[1] + 4)))
        sheet.save(
            out / "sheets" / f"{code}-{start // PAIRS_PER_SHEET + 1}.jpg",
            quality=92,
            subsampling=0,
        )


def prepare(out):
    require(
        not out.exists(),
        f"{out} exists. Use --out for a new batch to protect existing work",
    )
    groups = verify_pairs()
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage = Path(tmp) / "review"
        for name in ("notes", "pairs", "sheets"):
            (stage / name).mkdir(parents=True)
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda group: draw_group(group, stage), groups))
        require(
            verify_pairs() == groups,
            "Images or cameras changed during preview generation",
        )
        write(stage / "index.json", groups)
        with (stage / "scenes.csv").open("w", encoding="utf-8-sig", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(["id", "scene", "pairs", "sheets", "notes"])
            for group in groups:
                code = group["id"]
                sheets = sorted(
                    p.name for p in (stage / "sheets").glob(f"{code}-*.jpg")
                )
                writer.writerow(
                    [
                        code,
                        group["scene"],
                        len(group["rows"]),
                        " ".join(sheets),
                        f"notes/{code}.json",
                    ]
                )
        stage.rename(out)
    print(out, len(groups), "scenes", sum(len(g["rows"]) for g in groups), "pairs")


def collect(out):
    groups = load(out / "index.json")
    require(
        groups == verify_pairs(),
        "Images or cameras changed since the previews were generated",
    )
    previous = load(ROOT / "visual-review.json")
    notes, pending = {}, []
    for group in groups:
        code = group["id"]
        draft = load(out / "notes" / f"{code}.json")
        require(
            set(draft) == {r["key"] for r in group["rows"]},
            f"Wrong keys for scene {code}",
        )
        for row in group["rows"]:
            key = row["key"]
            entry = draft[key]
            verdict, note = entry["result"].strip(), entry["note"].strip()
            if not verdict or not note:
                pending.append(code)
                continue
            require(verdict in ("通过", "未通过"), f"Unexpected verdict {key}")
            prior = previous.get(key)
            if prior and prior["shot"] != row["shot"]:
                require(
                    note != prior["note"].strip(),
                    f"Inspect the changed image and write a new observation for {key}",
                )
            notes[key] = {"note": note, "result": verdict, "shot": row["shot"]}
    print(len(notes), "reviewed,", len(pending), "pending", dict(Counter(pending)))
    return notes, groups, pending


def publish(out):
    notes, groups, pending = collect(out)
    require(
        not pending, "Every pending pair must be visually reviewed before publishing"
    )
    from review import write_reports

    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        stage = Path(tmp)
        write(stage / "visual-review.json", notes)
        write_reports(notes, stage)
        require(groups == verify_pairs(), "Images or cameras changed during scoring")
        names = ("visual-review.json", "review.csv", "reviews.js")
        for name in names:
            shutil.copy2(ROOT / name, stage / (name + ".bak"))
        try:
            for name in names:
                os.replace(stage / name, ROOT / name)
        except BaseException:
            for name in names:
                os.replace(stage / (name + ".bak"), ROOT / name)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("prepare", "status", "publish"))
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()
    {"prepare": prepare, "status": collect, "publish": publish}[args.action](
        args.out.resolve()
    )
