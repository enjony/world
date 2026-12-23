"""Assign a named architectural finish per physical bay from the z18 fieldwork.

The address render comes from the assembled GLBs. It carries no colour. The
canonical swatches (from cladding.ts) are repeated across *all* buildings.
Unobserved sides retain the material assigned by the modeller. Ignore the
foliage covering parts of a wall. Do not read the z19 validation captures.
"""
from pathlib import Path
import argparse
import json
import struct
import numpy as np
import cv2
from scipy.spatial import cKDTree
from observations import chart, WEB, SIZE


def encode(code, signature):
    # A run contains a ten-bit length and a six-bit material ID.
    if np.max(code)>63:
        raise ValueError('Material ID out of range')
    changes = np.r_[0,np.flatnonzero(np.diff(code))+1,code.size]
    out = bytearray(struct.pack('<4sII',b'XMB1',len(code),signature))
    for i,j in zip(changes[:-1],changes[1:]):
        n = int(j-i)
        while n:
            step = min(n,1024)
            out.extend(struct.pack('<H',((step-1)<<6)|int(code[i])))
            n -= step
    return out


def address(image, count):
    b,g,r = cv2.split(image.astype(np.uint32))
    idx = r|(g<<8)|(b<<16)
    if idx.max() >= count:
        raise ValueError('Invalid survey IDs')
    return idx


def classify(idx, reduced, count, swatches):
    if reduced.shape[:2] != (idx.shape[0]//2, idx.shape[1]//2):
        raise ValueError('Invalid scale for material observation')
    # Interpolate at the centre of each model sample. The material of a bay
    # is selected once for its full volume, including along the return.
    y,x = np.nonzero(idx)
    values = idx[y,x]
    colors = cv2.resize(reduced,(idx.shape[1],idx.shape[0]),interpolation=cv2.INTER_LINEAR)[y,x].astype(np.float32)
    r,g,b = colors.T
    foliage=(g>r+7)&(g>b+7)
    valid=~foliage & ((r+g+b)>35)
    samples = np.bincount(values[valid],minlength=count)
    occupied = np.bincount(values,minlength=count)
    known = np.nonzero((samples>0)&(samples>=occupied*.58))[0]
    average = np.column_stack([
        np.bincount(values[valid],weights=c[valid],minlength=count)[known]/samples[known]
        for c in colors.T])
    palette = np.asarray([[v>>16,(v>>8)&255,v&255] for v in list(swatches.values())[1:]])
    residual,nearest = cKDTree(palette).query(average)
    codes = np.zeros(count,np.uint8)
    codes[known] = np.where(residual<=57,nearest+1,0)
    return codes


def measure(cache,output):
    work=cache/'measurements'
    meta=json.loads((work/'materials.json').read_text())
    reduced=chart(cache)
    image=cv2.imread(str(work/'bays.png'))
    if (meta['w'],meta['h'])!=tuple(s*2 for s in SIZE) or image.shape!=(meta['h'],meta['w'],3):
        raise ValueError('Check the model viewport')
    idx=address(image,meta['count'])
    codes=classify(idx,reduced,meta['count'],meta['swatches'])
    n=int(np.count_nonzero(codes))
    if n<20000 or n>=len(codes):
        raise ValueError('Insufficient cladding observations')
    blob=encode(codes,meta['signature'])
    print(f'{n} observed of {len(codes)} bays, {len(blob)} bytes')
    print(dict(zip(meta['swatches'],np.bincount(codes).tolist())))
    output.write_bytes(blob)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('cache',type=Path)
    cli.add_argument('--out',type=Path,default=WEB/'src/assets/cladding.bin')
    args=cli.parse_args()
    measure(args.cache,args.out)
