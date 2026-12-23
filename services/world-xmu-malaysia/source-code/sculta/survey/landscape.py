"""Land-use survey. Classify contiguous surfaces in a metre grid.

Sample the separately pinned intermediate zoom with the measured relief.
Remove building solids, retain connected areas of hardscape and planting,
and use the hand-built street, bridge, shoreline and pitch for unknown land.
No RGB or map tiles are written to the game.
"""
import argparse
from enum import IntEnum
import json
from pathlib import Path
import struct
import subprocess
import cv2
import numpy as np
from observations import ROOT, WEB, chart
from coatings import address


class Cover(IntEnum):
    MODEL = 0
    WOODLAND = 1
    TREE_BED = 2
    HEDGE = 3
    GRASS = 4
    LAWN = 5
    VERMILION = 6
    PAVERS = 7
    GRANITE = 8
    LIMESTONE = 9
    KERB = 10
    PORPHYRY = 11
    DRIVE = 12
    LANE = 13
    TARMAC = 14
    GRASS_BLOCKS = 15
    SOIL = 16
    SAND = 17
    HARD_COURT = 18
    TENNIS = 19
    PARK = 20
    SHRUB = 21


def remove_speckle(grid,minimum):
    # Isolated patches smaller than a few square metres are generally a
    # branch, a narrow highlight or a tyre rather than a separate surface.
    result=grid.copy()
    for c in Cover:
        if c==Cover.MODEL:
            continue
        mask=(grid==c).astype(np.uint8)
        n,regions,stats,_=cv2.connectedComponentsWithStats(mask,connectivity=8)
        if n<2:
            continue
        remove=stats[:,4]<minimum
        remove[0]=False
        result[remove[regions]]=0
    return result


def classify(sample,observed,valid):
    c=Cover
    r,g,b=cv2.split(sample.astype(np.int16))
    value=(r+g*2+b)/4
    green=(g>r+5)&(g>b+5)
    red=(r>g+18)&(g>b-3)&(g>b-0.25*r)
    out=np.full(valid.shape,c.KERB,np.uint8)
    out[value<155]=c.PORPHYRY
    out[value<117]=c.TARMAC
    out[value<91]=c.LANE
    out[value<67]=c.DRIVE
    out[value>174]=c.GRANITE
    out[value>211]=c.LIMESTONE
    out[red&(value>95)]=c.VERMILION
    out[red&(value>143)]=c.PAVERS
    out[red&(value>177)]=c.SAND
    out[red&(value<=95)]=c.SOIL
    out[green]=c.GRASS
    out[green&(value<67)]=c.HEDGE
    out[green&(value<51)]=c.TREE_BED
    out[green&(value<36)]=c.WOODLAND
    out[green&(g>125)&(g-r>31)&(g-b>59)]=c.LAWN
    out[green&(g-b<42)&(value>=80)]=c.PARK
    out[green&(value>=110)&(g-b<42)]=c.SHRUB
    out[green&(value>=136)&(g-r<16)]=c.GRASS_BLOCKS
    blue=(r<105)&(b>r+25)&(g>r+8)
    out[blue&(b>g+16)]=c.HARD_COURT
    out[blue&(g>b-16)]=c.TENNIS
    out[~valid|~observed]=c.MODEL
    return remove_speckle(out,7)


def encode(grid):
    flat=grid.ravel()
    changes=np.r_[0,np.flatnonzero(np.diff(flat))+1,len(flat)]
    data=bytearray(struct.pack('<4sII', b'XML1',grid.shape[1],grid.shape[0]))
    for a,b in zip(changes[:-1],changes[1:]):
        count=int(b-a)
        while count:
            step=min(2048,count)
            data.extend(struct.pack('<H',((step-1)<<5)|int(flat[a])))
            count-=step
    return data


def observe(cache,output):
    folder=cache/'measurements'
    subprocess.run(['bun','source-code/sculta/survey/parcels.ts',str(folder.resolve())],check=True,cwd=ROOT)
    params=json.loads((folder/'parcels.json').read_text())
    layout=params['layout']
    scale=layout['step']
    w,h=layout['w'],layout['h']
    uv=np.fromfile(folder/'parcels.f32',np.float32).reshape(h,w,3)
    surface=chart(cache)
    meta=json.loads((folder/'materials.json').read_text())
    idx=address(cv2.imread(str(folder/'bays.png')),meta['count'])
    visible=cv2.resize((idx==0).astype(np.uint8),surface.shape[1::-1],interpolation=cv2.INTER_AREA)
    visible=cv2.erode(visible,np.ones((3,3),np.uint8))
    sample=cv2.remap(cv2.GaussianBlur(surface,(3,3),.61),uv[:,:,:2].copy(),None,cv2.INTER_LINEAR)
    measured=cv2.remap(visible,uv[:,:,:2].copy(),None,cv2.INTER_NEAREST)>0
    edge=np.array([[(q['x']-layout['x'])/scale,(q['z']-layout['z'])/scale] for q in params['ring']])
    grounds=np.zeros((h,w),np.uint8)
    cv2.fillPoly(grounds,[np.rint(edge).astype(np.int32)],255)
    grounds=cv2.erode(grounds,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(21,21)))
    valid=(grounds>0)&(uv[:,:,2]>.75)
    # Deliberately keep the fringing haze, playing fields, wooded hills and
    # undeveloped reserve out of the paving survey.
    xx=layout['x']+(np.arange(w)[None,:]+.5)*scale
    zz=layout['z']+(np.arange(h)[:,None]+.5)*scale
    def axis(base):
        s,c=np.sin(base['yaw']),np.cos(base['yaw'])
        dx,dz=xx-base['x'],zz-base['z']
        return dx*c-dz*s,dz*c+dx*s
    # The footpath is narrower than the painted tree crowns. Keep the
    # surveyed vector paving underneath them, including the tower forecourt.
    trail=np.array([[(q['x']-layout['x'])/scale,(q['z']-layout['z'])/scale] for q in params['hillPath']])
    cv2.polylines(grounds,[np.rint(trail).astype(np.int32)],False,0,6)
    x,z=axis(params['redTower'])
    valid&=(grounds>0)&(x*x+z*z>11.5**2)
    x,z=axis(params['track'])
    valid&=np.hypot(np.maximum(0,np.abs(x)-39),z)>37.6
    # Use the measured aisles and paint rather than a land-use estimate
    # where it would fill in narrow joints and parking lines.
    lot=np.array([[(q['x']-layout['x'])/scale,(q['z']-layout['z'])/scale] for q in params['eastLot']])
    cv2.fillPoly(grounds,[np.rint(lot).astype(np.int32)],0)
    # At the two entrances the paving merges into the hostel courtyards.
    # Continue the courtyard cover there, keeping the crescent clear.
    valid&=(grounds>0)|(xx<218)|(zz> -210)
    x,z=axis(params['activity'])
    valid&=~(((abs(x)<57)&(z>22)&(z<109))|((x>51)&(x<84)&(z> -28)&(z<109)))
    valid&=~((x> -54)&(x< -20)&(z>109)&(z<133))
    valid&=~((x>47)&(x<112)&(z> -52)&(z< -17))
    valid&=~((abs(xx)<24)&(zz>1)&(zz<41))
    for court in params['courts']:
        x,z=axis(court)
        valid&=(np.abs(x)>court['width']/2)|(np.abs(z)>court['depth']/2)
    valid&=(uv[:,:,1]>300)&(uv[:,:,1]>.29*uv[:,:,0]-329)
    classified=classify(sample,measured,valid)
    data=encode(classified)
    output.write_bytes(data)
    cv2.imwrite(str(folder/'coverage.png'),classified*10)
    print('Land survey',len(data),'bytes',dict(zip([c.name for c in Cover],np.bincount(classified.ravel()).tolist())))


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('cache',type=Path)
    cli.add_argument('--out',type=Path,default=WEB/'src/assets/parcels.bin')
    args=cli.parse_args()
    observe(args.cache,args.out)
