"""Private, reduced-scale observation set for material and landscape surveys.

The z19 comparison corpus is separate. Only identified surface types and
measured dimensions can be used in the model. Never include the map artwork.
"""
import argparse
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WEB = ROOT / 'source-code/frontend-web-ux'
SURVEY = ROOT / 'data/survey'
sys.path.insert(0, str(WEB/'tests'))
from reference import GRID, KEYS, U, V, TILE, collect

LEVEL = GRID['zoom'] - 1
PARENTS = sorted({(x//2,y//2) for x,y in KEYS})
MANIFEST = SURVEY / f'z{LEVEL}-sha256.json'
ORIGIN_X = U // 2 + 2
ORIGIN_Y = V // 2 + 4
SIZE = (2432, 1536)


def chart(cache):
    collect(cache, level=LEVEL, keys=PARENTS, manifest=MANIFEST)
    working = Image.new('RGB', SIZE)
    for x,y in PARENTS:
        with Image.open(cache / str(LEVEL) / f'{x}-{y}.png') as tile:
            working.paste(tile, ((x-ORIGIN_X)*TILE,(y-ORIGIN_Y)*TILE))
    return np.asarray(working)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('cache',type=Path)
    cli.add_argument('--initialize',action='store_true')
    args = cli.parse_args()
    hashes = collect(args.cache,args.initialize,level=LEVEL,keys=PARENTS,manifest=MANIFEST)
    (args.cache/MANIFEST.name).write_text(json.dumps(hashes,indent=2)+'\n')
    print(f'{len(hashes)} verified level {LEVEL} material observations')
