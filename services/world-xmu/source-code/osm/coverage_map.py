"""Render a north-up desktop coverage sheet from local survey and model files."""

from bisect import bisect_right
from collections import Counter
from functools import lru_cache
import json
from math import atan2, cos, sin
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
STAGE = ROOT / "artifacts/rebuild"
WEB = ROOT / "source-code/frontend-web-ux"
OUT = STAGE / "astra/coverage.png"
FONT = os.environ.get("SURVEY_FONT", "/System/Library/Fonts/Hiragino Sans GB.ttc")
INK, MUTED, PAPER = "#153e45", "#476264", "#faf9f4"
WATER, LAND, ROAD = "#a9d8df", "#eae8d9", "#fffef8"
BLOCK, EXTRA, PHOTO = "#486877", "#cf762c", "#be324a"
# Canvas dimensions below are in logical pixels. One unit of map x,z is 1 m.
LEFT, TOP, K = -2300, -1640, 0.48
MX, MY, MW, MH = 54, 171, 1968, 1200
S = 2


def read(path):
    return json.loads((ROOT / path).read_bytes())


def estimated():
    """Bound each estimated block by its largest structural volume."""
    names = ("海韵学生住宿 ·", "海韵北区教工住宿 ·", "海韵教学实验楼 ·", "海滨东区教工住宅 ·")
    groups = {}
    for name, kind, _, _, x, _, z, w, h, d, _, q, _, qw in read(STAGE / "plan.json")["parts"]:
        if kind != "block" or not name.startswith(names) or name == "海韵教学实验楼 · 1":
            continue  # The first lab is mapped as OSM 451482426.
        a = 2*atan2(q, qw)
        points = [(x+i*w*cos(a)+j*d*sin(a), z-i*w*sin(a)+j*d*cos(a))
                  for i, j in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]
        groups[name] = max(groups.get(name, (0, [])), (w*h*d, points))
    return [p for _, p in groups.values()]


def hillshade(image):
    # The overview uses a smoothed 50 m DEM. It does not reproduce the local
    # grading around sports pitches, road cuts or tunnel vaults in Blender.
    grid = np.asarray(read(WEB / "src/pages/home/hills.json"), np.float32).reshape(65, 65)
    u = np.arange(MW)/K + LEFT
    v = np.arange(MH)/K + TOP
    east = np.stack([np.interp(u, np.arange(65)*50-1800, row) for row in grid])
    h = np.stack([np.interp(v, np.arange(65)*50-2400, col) for col in east.T], axis=1)
    x, z = np.meshgrid(u, v)
    fade = lambda t: np.clip(t, 0, 1)
    north = fade((-z-835)/200)*fade((x+1576)/230)*fade((560-x)/285)
    ridge = fade((x+485)/225)*fade((788-x)/298)
    shoulder = np.maximum(fade((-z-140)/240), fade((x+225)/145)*fade((195-z)/195))
    h = np.maximum(h-13, 0)*np.maximum(north, shoulder*ridge)
    # Smooth DEM sample joins before deriving slope and contour tint.
    win = np.hanning(43)
    win /= win.sum()
    def blur(row):
        return np.convolve(np.pad(row, 21, mode="edge"), win, mode="valid")
    h = np.apply_along_axis(blur, 0, np.apply_along_axis(blur, 1, h))
    dy, dx = np.gradient(h)
    value = fade(h/200)*0.58 + fade(h/30)*0.28
    color = np.array([234, 232, 217]) - value[..., None]*[123, 71, 92]
    color += np.clip((dx+dy)*19, -37, 29)[..., None]
    color[(h > 20) & (h % 25 < 0.74)] -= 13
    relief = Image.fromarray(np.clip(color, 0, 255).astype("uint8"))
    image.paste(relief.resize((MW*S, MH*S), Image.Resampling.BICUBIC), (MX*S, MY*S))


@lru_cache(None)
def font(size, bold):
    try:
        return ImageFont.truetype(FONT, size*S, index=2 if bold else 0)
    except OSError:
        return ImageFont.truetype(FONT, size*S)


def build():
    osm = read("data/osm/siming.json")
    survey = read("data/osm/coverage.json")
    shots = read("real-world/sources.json")
    landmarks = read(WEB / "public/assets/projections.json")
    extra = estimated()
    image = Image.new("RGB", (2560*S, 1536*S), PAPER)
    draw = ImageDraw.Draw(image)

    def pt(x, y):
        return round(x*S), round(y*S)

    def loc(x, z):
        return MX + (x-LEFT)*K, MY + (z-TOP)*K

    def poly(points, fill, outline=None):
        draw.polygon([pt(*loc(*p)) for p in points], fill=fill, outline=outline, width=S)

    def line(points, fill, width=1):
        draw.line([pt(*p) for p in points], fill=fill, width=round(width*S), joint="curve")

    def rect(x, y, w, h, fill):
        draw.rectangle([pt(x, y), pt(x+w, y+h)], fill)

    def text(x, y, message, size, fill=INK, bold=False, anchor="lm", halo=0):
        draw.text(pt(x, y), message, fill=fill, font=font(size, bold), anchor=anchor,
                  stroke_width=round(S*halo), stroke_fill=PAPER)

    def dot(x, y, r, color, weight=1):
        draw.ellipse([pt(x-r, y-r), pt(x+r, y+r)], fill=color, outline=PAPER, width=weight*S)

    hillshade(image)
    shore = osm["land"][:-2]
    poly(shore + [(shore[-1][0], 2000), (LEFT-50, 2000), (LEFT-50, shore[0][1]-120)],
         WATER, "#6aaeba")
    for _, p in osm["beaches"]:
        poly(p, "#f1d59e")
    for _, p in osm["fields"]:
        poly(p, "#acc58b", "#87a970")
    for _, p in osm["water"]:
        poly(p, WATER, "#68a8af")
    for rel in osm["multipolygons"].values():
        if rel["tags"].get("natural") == "water":
            for _, ring in rel["inner"]:
                poly(ring, LAND)
    for border in (True, False):
        for key, w, bridge, path in osm["roads"]:
            p = [loc(*k) for k in path]
            if osm["tags"][str(key)].get("tunnel") == "yes":
                if border:
                    line(p, "#859995", 1.8)
                continue
            line(p, "#b5c1b8" if border else ROAD, max(1.2, K*w)+(1.75 if border else 0))
    for ring in extra:
        poly(ring, EXTRA, "#914a22")
    for _, _, ring in osm["buildings"]:
        poly(ring, BLOCK, "#294b59")

    # Partitions use eye positions, never the point at which the camera aims.
    cuts = [-850, -200, 620]
    zone = Counter()
    for x in cuts:
        xx = loc(x, 0)[0]
        for y in range(MY+78, MY+MH-14, 16):
            line([(xx, y), (xx, y+7)], "#799593", 1.35)
    labels = [
        (-928, -1262, "五  老  峰", 32), (-846, -771, "南普陀寺", 23),
        (-569, -647, "思明校区", 30), (-626, -255, "芙蓉湖", 19),
        (64, -516, "思源谷", 22), (1030, -795, "海韵北区", 26),
        (1083, -43, "学生公寓", 23), (101, 67, "海滨东区", 23),
        (994, 565, "海韵园", 26), (-443, 440, "白城沙滩", 22),
        (-1048, 490, "演武大桥", 24), (-1474, 316, "厦  门  湾", 34)]
    for x, z, title, size in labels:
        text(*loc(x, z), title, size, INK, True, "mm", 2.2)
    for row in shots:
        x, _, z = row["camera"][:3]
        zone[bisect_right(cuts, x)] += 1
        dot(*loc(x, z), 5.4, PHOTO, 1)

    # Labels are displaced from congested entrances. Leaders end at the
    # building anchors, leaving the actual nearby photo dots in position.
    keys = [
        ("群贤楼主楼", -57, -44), ("颂恩楼", 52, -24),
        ("建南大会堂", 40, 31), ("大南校门", 8, -53),
        ("图书馆总馆", -47, -36), ("芙蓉隧道西口", 37, -44),
        ("艺术学院", 35, 24), ("法学院旧楼", -32, 46),
        ("海韵园教学楼", 54, 30), ("海韵学生公寓", -52, 33),
        ("北区教工住宅", 53, -32), ("科学艺术中心", 37, 13),
        ("自钦楼", 47, 36), ("明培体育馆", -50, -40),
        ("王清明游泳馆", -56, 24)]
    for i, (r, (_, dx, dy)) in enumerate(zip(landmarks, keys, strict=True), 1):
        x, y = loc(r["x"], r["z"])
        line([(x, y), (x+dx, y+dy)], PAPER, 4)
        line([(x, y), (x+dx, y+dy)], INK, 1.65)
        dot(x+dx, y+dy, 18.3, INK, 2)
        text(x+dx, y+dy, f"{i:02}", 17, PAPER, True, "mm")

    # Trim map features extending beyond the viewport, including complete
    # OSM ways returned by the API that cross its request rectangle.
    rect(0, 0, MX-1, 1535, PAPER)
    rect(MX+MW, 0, 540, 1535, PAPER)
    rect(0, 0, 2560, MY-1, PAPER)
    rect(0, MY+MH, 2560, 180, PAPER)
    rect(MX, MY, MW, 68, INK)
    zones = ["西部及近海", "思明中部", "东部与海滨", "海韵及周边"]
    bounds = [LEFT, *cuts, LEFT+MW/K]
    for i, title in enumerate(zones):
        xx = loc((bounds[i]+bounds[i+1])/2, 0)[0]
        text(xx, MY+33, f"{title}   {zone[i]} 个机位", 23, PAPER, True, "mm")
        if i:
            bx = loc(bounds[i], 0)[0]
            line([(bx, MY+12), (bx, MY+56)], "#69918e", 1.5)

    text(54, 65, "厦门大学   校园沙盘覆盖图", 54, INK, True)
    text(56, 129, "思明校区、海滨与海韵片区    /    建筑来源与取景分布", 25, MUTED)
    for i, (n, label) in enumerate(((len(osm["buildings"]), "OSM 轮廓"),
                                    (len(extra), "估算楼体"), (len(shots), "取景机位"))):
        x = 1605+i*315
        text(x, 67, str(n), 50, (BLOCK, EXTRA, PHOTO)[i], True)
        text(x+2, 125, label, 23, MUTED)

    # North and a two-tone metric ruler.
    xx, yy = MX+69, MY+167
    text(xx, yy-56, "北", 23, INK, True, "mm")
    draw.polygon([pt(xx, yy-35), pt(xx-17, yy+18), pt(xx, yy+8)], fill=INK)
    draw.polygon([pt(xx, yy-35), pt(xx+17, yy+18), pt(xx, yy+8)], fill="#678c84")
    xx, yy = MX+45, MY+MH-42
    for i in range(4):
        rect(xx+i*60, yy, 60, 10, PAPER if i%2 else INK)
    for i, label in ((0, "0"), (2, "250"), (4, "500 米")):
        text(xx+i*60, yy-18, label, 21, INK, True, "mm")

    px = 2065
    text(px, 199, "图例", 32, INK, True)
    for i, (label, color) in enumerate((("OSM 建筑轮廓", BLOCK), ("海滨、海韵估算楼体", EXTRA),
            ("山体地势", "#86a982"), ("海湾、湖泊与水库", WATER),
            ("路网与桥梁", "#b7c1bd"), ("运动场", "#acc58b"), ("游戏相机位置", PHOTO))):
        y = 264 + 47*i
        if color == PHOTO:
            dot(px+16, y, 9, PHOTO, 1)
        else:
            rect(px, y-9, 34, 18, color)
            if label == "路网与桥梁":
                rect(px, y-4, 34, 8, ROAD)
        text(px+57, y, label, 23)
    line([(px, 586), (2504, 586)], "#b6cbc6", 2)
    text(px, 627, "重点建筑与入口", 30, INK, True)
    for i, (name, _, _) in enumerate(keys):
        y = 689+i*46
        text(px, y, f"{i+1:02}", 22, "#397772", True)
        text(px+61, y, name, 23)
    line([(MX, 1403), (2506, 1403)], "#b6cbc6", 2)
    spare = len(survey["outsideUniversityParcels"])
    text(MX, 1441, f"按轮廓包围盒中心统计，{spare} 条位于三处大学地块外。橙色楼体取模型主块，未逐栋实测。虚线按机位东西坐标分区，近邻点可能重叠。", 22)
    text(MX, 1491, "地图 © OpenStreetMap 贡献者  /  ODbL 1.0  /  openstreetmap.org/copyright    ·    "
         + survey["retrievedAtUTC"][:10] + " 快照    ·    地势取自项目 50 米高程网格，取景点据 real-world/sources.json", 20, MUTED)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.resize((2560, 1536), Image.Resampling.LANCZOS).save(OUT)
    print(OUT, len(osm["buildings"]), len(extra), [zone[i] for i in range(4)])


if __name__ == "__main__":
    build()
