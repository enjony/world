"""Bake CC0 surface scans and the upper sky hemisphere into small mip sources.
Usage: python materials.py <download-cache>, with Pillow, NumPy, opencv-python-headless.
The server and the browser need neither Python nor an internet connection.
"""
from pathlib import Path
import hashlib
import json
import sys
import time
import urllib.request
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'source-code/frontend-web-ux/src/assets'
CACHE = Path(sys.argv[1])
CACHE.mkdir(parents=True, exist_ok=True)
sources = json.loads((ROOT/'data/survey/materials.json').read_text())


def fetch(name):
    item = sources[name]
    path = CACHE / name
    if not path.exists():
        req = urllib.request.Request(item["url"],headers={'User-Agent':'World/XMUM materials'})
        with urllib.request.urlopen(req,timeout=90) as res:
            data = res.read()
        time.sleep(0.4)
    else:
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest()!=item["sha256"]:
        raise ValueError(f'Unexpected bytes for {name}')
    if not path.exists():
        path.write_bytes(data)
    return path


def save(name, samples, quality):
    image = Image.fromarray(np.clip(np.rint(samples),0,255).astype('uint8'))
    image.save(OUT/(name+'.webp'),quality=quality,method=6)


def scan(asset, n=1024):
    raster = Image.open(fetch(asset+'-Diffuse.jpg')).convert('RGB').resize((n,n),Image.Resampling.LANCZOS)
    return np.asarray(raster,dtype=np.float32)


def relief(asset,n=1024):
    color = scan(asset,n)
    normal = Image.open(fetch(asset+'-nor_gl.jpg')).convert('RGB').resize((n,n),Image.Resampling.LANCZOS)
    rgb = np.array(normal)
    # RG encodes two tangent-space components. B is relative reflectance, tinted in the shader.
    value = np.mean(color,axis=-1)
    rgb[:,:,2]=np.clip(value*125/value.mean(),0,255)
    return rgb


def asphalt():
    # Subtle variations in the aggregate used to be quantized away when
    # compressing the blue reflectance channel. Leave headroom for highlights.
    samples = relief('clean_asphalt', 512).astype('float32')
    middle = np.array([128, 128, 125], dtype='float32')
    save('tarmac', middle + (samples - middle) * [2, 2, 4], 89)


def daylight():
    source = fetch('kloofendal_48d_partly_cloudy_puresky_4k.hdr')
    hdr = cv2.imread(str(source),cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[:,:,::-1]
    sky = hdr[:hdr.shape[0]//2]
    if sky.shape != (1024,4096,3):
        raise ValueError("Unexpected sky hemisphere")
    exposure = sky/np.float32(np.percentile(sky,88))
    # Compress the solar disk separately from the low sky. Store display-referred RGB.
    eq = np.power(np.minimum(1,exposure*.83),.55)
    # Allocate more samples to the clouds than the cold preview, with a
    # denser colour ramp over the low-contrast clear parts of the dome.
    display = Image.fromarray(np.clip(np.rint(255*eq),0,255).astype('uint8'))
    display = display.resize((3072,768),Image.Resampling.LANCZOS)
    display.save(OUT/'sky.webp',quality=88,method=6)


def bake():
    daylight()
    save('granite',relief('granite_tile_03'),90)
    save('ceramic',relief('clay_roof_tiles_02'),88)
    save('pavers',relief('concrete_pavement'),86)
    save('palm',relief('palm_tree_bark',512),83)
    save('bark',relief('bark_brown_02',512),82)
    asphalt()
    grass = scan('leafy_grass')
    short = scan('grass_ground')
    value = grass*.68+short*.32
    save('grass',value/value.mean((0,1))*np.array([116,136,63]),88)

if __name__=='__main__':
    bake()
