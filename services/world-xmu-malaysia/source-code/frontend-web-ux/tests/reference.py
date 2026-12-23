"""Download the fixed public map survey to a local, non-shipping cache."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import time
from urllib.request import urlopen
from PIL import Image

SURVEY = Path(__file__).resolve().parents[3] / 'data/survey'
GRID = json.loads((SURVEY / 'grid.json').read_text())
CELLS = [(x, row) for row, first, last in GRID['rows'] for x in range(first, last+1)]
U, V = GRID['originTile']
SIZE = GRID['cellSize']
TILE = GRID['tileSize']
KEYS = sorted({(U+x*SIZE//TILE, V+y*SIZE//TILE) for x,y in CELLS})
MANIFEST = SURVEY / 'z19-sha256.json'


def collect(cache, initialize=False, *, level=GRID["zoom"], keys=KEYS, manifest=MANIFEST):
    if not initialize and not manifest.exists():
        raise ValueError('Missing pinned tile checksums')
    expected = json.loads(manifest.read_text()) if manifest.exists() else {}
    folder = cache / str(level)
    folder.mkdir(parents=True, exist_ok=True)

    def read(key):
        x, y = key
        name = f'{x}-{y}.png'
        path = folder / name
        if path.exists():
            data = path.read_bytes()
        else:
            url = f"https://map.xmu.edu.cn/map?lyrs={GRID['layer']}&x={x}&y={y}&z={level}"
            with urlopen(url, timeout=35) as response:
                data = response.read()
            time.sleep(0.32)
        im = Image.open(BytesIO(data))
        im.load()
        if im.format != 'PNG' or im.size != (TILE,TILE):
            raise ValueError(f'Invalid reference {name}')
        digest = sha256(data).hexdigest()
        if expected and expected.get(name) != digest:
            raise ValueError(f'Reference changed at {name}. Review the survey before repinning.')
        if not path.exists():
            path.write_bytes(data)
        return name, digest

    with ThreadPoolExecutor(max_workers=3) as pool:
        hashes = dict(pool.map(read, keys))
    if expected and hashes != expected:
        raise ValueError('Coverage differs from the pinned survey')
    return hashes


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('cache', type=Path)
    cli.add_argument('--initialize', action='store_true', help='Initial private survey only')
    args = cli.parse_args()
    manifest = collect(args.cache, args.initialize)
    (args.cache/'z19-sha256.json').write_text(json.dumps(manifest, indent=2)+'\n')
    print(f'{len(CELLS)} cells, {len(manifest)} intact tiles')
