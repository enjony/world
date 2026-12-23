"""Package a finished score.py run for offline inspection without editing its inputs."""

import argparse
import base64
from hashlib import sha256
from io import BytesIO
import json
import math
import os
from pathlib import Path
import struct
from tempfile import NamedTemporaryFile

import numpy as np
from PIL import Image

from reference import CELLS, GRID, KEYS, MANIFEST, SIZE, SURVEY, TILE, U, V
from score import difference

VIEW = (4864, 3072)


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def image(path):
    with Image.open(path) as src:
        if src.format != 'PNG' or src.size != VIEW:
            raise ValueError(f'Expected native {VIEW} PNG at {path}')
        return src.convert('RGB')


def verified_tiles(cache):
    """Read existing pins only. Offline review never downloads or repins a tile."""
    expected = read_json(MANIFEST)
    if set(expected) != {f'{x}-{y}.png' for x, y in KEYS}:
        raise ValueError('Pinned tile coverage differs from the survey')
    tiles = {}
    for name, digest in expected.items():
        raw = (cache / str(GRID['zoom']) / name).read_bytes()
        if sha256(raw).hexdigest() != digest:
            raise ValueError(f'Pinned reference changed at {name}')
        with Image.open(BytesIO(raw)) as tile:
            if tile.format != 'PNG' or tile.size != (TILE, TILE):
                raise ValueError(f'Invalid tile {name}')
            tiles[name] = tile.convert('RGB')
    return tiles


def records(results):
    for key in ('version', 'campus', 'zoom'):
        if results[key] != GRID[key]:
            raise ValueError(f'Wrong survey {key}')
    cells = results['cells']
    by_id = {cell['cell']: cell for cell in cells}
    expected = {f'{x}-{y}' for x, y in CELLS}
    if set(by_id) != expected or len(cells) != len(CELLS) or results['count'] != len(CELLS):
        raise ValueError('Missing, duplicate or unknown survey cell')
    limit = results['threshold']
    if not 0 < limit <= 1:
        raise ValueError('Invalid recorded threshold')
    for key, values in (('', [c['score'] for c in cells]), ('native', [c['scales'][0] for c in cells])):
        for label, statistic in [('Passed', sum(v >= limit for v in values)),
                                 ('Mean', sum(values) / len(cells)), ('Min', min(values))]:
            field = key + label if key else label.lower()
            if not math.isclose(results[field], statistic, rel_tol=0, abs_tol=1e-12):
                raise ValueError(f'Inconsistent {field} in results.json')
    return by_id


def sites_for(report, measurements, results):
    """Optional ID pass is for navigation only. Never substitute it for scored pixels."""
    if not measurements:
        return None, []
    meta = read_json(measurements / 'materials.json')
    codes = meta['codes']
    official = {p['code']: p['name'] for p in read_json(SURVEY / 'places.json')}
    if not set(official) <= set(codes) or len(set(codes)) != len(codes) or codes[0] != '':
        raise ValueError('Missing or duplicate site codes')
    labels = dict(gate='校门广场', statue='陈嘉庚像', bridge='双湖步桥', courts='篮球场', tower='林间红塔')
    labels.update(official)
    info = report / 'structures.json'
    if info.exists():
        # Historical captures may describe an older model than the working tree.
        diagnostic = read_json(info)
        if (diagnostic['signature'] != meta['signature'] or
                not math.isclose(diagnostic['campus']['native'], results['nativeMean'], abs_tol=1e-7)):
            raise ValueError('Structure diagnostics from a different survey run')
    else:
        source = SURVEY.parents[1] / 'source-code/frontend-web-ux/src/assets/cladding.bin'
        with source.open('rb') as stream:
            if struct.unpack('<4sII', stream.read(12)) != (b'XMB1', meta['count'], meta['signature']):
                raise ValueError('Measurement IDs do not match the current model')
        diagnostic = None
    ids = np.asarray(image(measurements / 'geometry.png').getchannel('R'))
    if np.max(ids) >= len(codes):
        raise ValueError('Site index outside measurement table')
    totals = np.zeros(len(codes), dtype=np.int64)
    for x, y in CELLS:
        i, j = x * SIZE - 1024, y * SIZE - 2048
        totals += np.bincount(ids[j:j+SIZE, i:i+SIZE].ravel(), minlength=len(codes))
    sites = []
    for index, code in enumerate(codes[1:], 1):
        pixels = int(totals[index])
        if not pixels or (diagnostic and diagnostic['bySite'][code]['all']['pixels'] != pixels):
            raise ValueError(f'Inconsistent site coverage for {code}')
        sites.append(dict(code=code, name=labels.get(code, code), pixels=pixels))
    return ids, sites


def encoded(crop):
    data = BytesIO()
    crop.save(data, format='PNG', compress_level=3)
    return base64.b64encode(data.getvalue()).decode('ascii')


def package(cache, report, measurements=None, status=None):
    results = read_json(report / 'results.json')
    by_id = records(results)
    if status is not None and status != int(results['passed'] != len(CELLS)):
        raise ValueError('Recorded results disagree with score.py exit status')
    tiles = verified_tiles(cache)
    source = image(report / 'reference.png')
    render = image(report / 'render.png')
    ids, sites = sites_for(report, measurements, results)
    details, pairs = {}, {}
    for x, y in CELLS:
        key = f'{x}-{y}'
        cell = by_id[key]
        u, v = x * SIZE, y * SIZE
        i, j = u - 1024, v - 2048
        if cell['u'] != i or cell['v'] != j or not (0 <= i <= VIEW[0]-SIZE and 0 <= j <= VIEW[1]-SIZE):
            raise ValueError(f'Incorrect capture coordinates at {key}')
        tile = f'{U+u//TILE}-{V+v//TILE}.png'
        a, b = u % TILE, v % TILE
        official = tiles[tile].crop((a, b, a+SIZE, b+SIZE))
        bounds = (i, j, i+SIZE, j+SIZE)
        if source.crop(bounds).tobytes() != official.tobytes():
            raise ValueError(f'Reference image differs from pinned {tile} at {key}')
        view = render.crop(bounds)
        # Reuse the unchanged scorer solely to catch stale or mismatched files.
        scales = difference(np.asarray(official), np.asarray(view))
        if (cell['scales'] != scales or cell['score'] != sum(scales) / len(scales) or
                cell['passed'] is not (cell['score'] >= results['threshold'])):
            raise ValueError(f'Score and captures disagree at {key}')
        members = []
        if ids is not None:
            members = [sites[index-1]['code'] for index in np.unique(ids[j:j+SIZE, i:i+SIZE]) if index]
        details[key] = dict(tile=tile, offset=[a, b], sites=members)
        pairs[key] = [encoded(official), encoded(view)]

    capture = report / 'capture.json'
    if capture.exists():
        meta = read_json(capture)
        if ((meta['width'], meta['height']) != VIEW or meta['campus'] != GRID['campus'] or
                meta['threshold'] != results['threshold'] or meta['mapReady'] != 'yes' or
                meta['zoom'] != '1.000' or not meta['hidden']):
            raise ValueError('Capture metadata does not match the scored view')
    else:
        meta = None

    data = dict(results=results, details=details, sites=sites, capture=meta,
                tiles=len(tiles), scales=GRID['scales'], size=SIZE,
                overview=encoded(render.resize((760, 480), Image.Resampling.LANCZOS)),
                manifest=sha256(MANIFEST.read_bytes()).hexdigest())
    template = Path(__file__).with_name('grid-review.html').read_text(encoding='utf-8')
    head, tail = template.split('__IMAGE_PAIRS__')
    metadata = json.dumps(data, separators=(',', ':'), ensure_ascii=False, allow_nan=False)
    head = head.replace('__REVIEW_DATA__', metadata.replace('<', '\\u003c'))
    target = report / 'review.html'
    # A broken run must never replace a previous usable review with half a file.
    with NamedTemporaryFile(mode='w', dir=report, encoding='utf-8', delete=False) as output:
        try:
            output.write(head)
            json.dump(pairs, output, separators=(',', ':'))
            output.write(tail)
            output.close()
            os.replace(output.name, target)
        finally:
            Path(output.name).unlink(missing_ok=True)
    print(f'Offline review {target} · {len(pairs)} pairs · {len(tiles)} verified tiles · {len(sites)} sites')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('report', type=Path)
    parser.add_argument('--measurements', type=Path)
    parser.add_argument('--status', type=int, choices=(0, 1))
    options = parser.parse_args()
    package(options.cache, options.report, options.measurements, options.status)
