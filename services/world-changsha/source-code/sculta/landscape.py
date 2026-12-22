"""Reproduce the distant Yuelu skyline without bundling satellite imagery.

Run in services/world-changsha after extract.py. Input is the N28 E112
Copernicus GLO-30 tile linked in not-code/geography.md. DSM samples include
canopies and roofs, so these are only used outside the walking envelope.

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus
Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European
Union and ESA; all rights reserved.
"""
import hashlib
import json
from pathlib import Path
from statistics import median
import sys
from PIL import Image

path = Path(sys.argv[1])
with path.open("rb") as raw:
    if hashlib.file_digest(raw, "sha256").hexdigest() != "07836eb7f05f2244d4f722914f3e221e3598959c6a278f14c22066fd276deaa6":
        raise ValueError("Recheck version and georeferencing for the selected DSM")
folder = Path("data/survey")
survey = json.loads((folder/"river.json").read_text())
lon, lat = survey["origin"]
east, north = survey["factors"]
im = Image.open(path)
assert im.size == (3600, 3600)
assert im.tag_v2[33922] == (0., 0., 0., 112., 29., 0.)
assert im.tag_v2[33550] == (1/3600, 1/3600, 0.)


def sample(x, z):
    i = round((lon + x/east - 112)*3600)
    j = round((29 - lat + z/north)*3600)
    return median(im.getpixel((i+u,j+v)) for u in (-1,0,1) for v in (-1,0,1))


water = median(sample(-245,z) for z in range(-600,201,40))
datum = water + 6.30
print("Median river surface", water, "scene reference", datum)
grid = {"x":-1450, "z":-2810, "step":80, "datum":datum, "rows":[]}
for j in range(59):
    row = []
    for i in range(32):
        v = sample(grid["x"]-i*grid["step"],grid["z"]+j*grid["step"])
        assert 0 < v < 450
        row.append(round(v-datum))
    grid["rows"].append(row)
(folder/"yuelu.json").write_text(json.dumps(grid,separators=(',',':'))+'\n')
print("Max relative height",max(max(r) for r in grid["rows"]))

# Compact silhouettes keep a visible riverfront while most street
# geometry is unloaded. Each record is replaced with its actual block
# when the corresponding survey strip arrives. Reuse the measured rings.
east_rows = [json.loads(line) for line in (folder/"buildings.ndjson").read_text().splitlines()]
west_rows = json.loads((folder/"west.json").read_text())
profiles = [[] for _ in range(9)]
for side, rows in enumerate([east_rows,west_rows]):
    for key,h,method,flat in rows:
        if h>140 or h<19.5:
            continue
        x,z = flat[0::2],flat[1::2]
        if not side and min(x)>482 and h<52:
            continue
        band = 8 if side else min(6,max(0,int((z[0]+1600)//320)))
        # Only the distant silhouette uses an inscribed axis-aligned proxy.
        profiles[band].append([round((min(x)+max(x))/2),round((min(z)+max(z))/2),
                              max(3,round((max(x)-min(x))*.83)),
                              max(3,round((max(z)-min(z))*.83)),round(h)])
(folder/"outlines.json").write_text(json.dumps(profiles,separators=(',',':'))+'\n')
print("Simplified silhouettes by band",list(map(len,profiles)))
