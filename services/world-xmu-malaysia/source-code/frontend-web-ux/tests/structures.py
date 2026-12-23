"""Secondary diagnostics for the fixed campus captures. The gate stays in score.py.

Geometry ownership comes from an unlit 24-bit ID pass without vegetation.
Compare the corresponding pixels of the actual antialiased browser image,
including occlusions. Missing geometry can only be detected by the full
cells and visual inspection. Do not use object masks as the acceptance gate.
"""
import argparse
from pathlib import Path
import json
import struct
import cv2
import numpy as np
from reference import CELLS, SIZE, SURVEY

WIDTH, HEIGHT = 4864, 3072


def diagnostics(left, right):
    """Luminance SSIM with 11px Gaussian neighbourhood, 2px edge F1 inputs."""
    a,b = (cv2.cvtColor(im, cv2.COLOR_BGR2GRAY) for im in (left, right))
    ea,eb = (cv2.Canny(im, 42, 94, L2gradient=True) for im in (a,b))
    disk = cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))
    counts = [np.count_nonzero(ea), np.count_nonzero(eb),
              np.count_nonzero(ea & cv2.dilate(eb,disk)), np.count_nonzero(eb & cv2.dilate(ea,disk))]
    x,y = a.astype(np.float32), b.astype(np.float32)
    blur = lambda values: cv2.GaussianBlur(values, (11,11), 1.5)
    mx,my = blur(x),blur(y)
    c1,c2 = (.01*255)**2, (.03*255)**2
    near = (2*mx*my+c1)/(mx*mx+my*my+c1)
    structure = (2*(blur(x*y)-mx*my)+c2)/(blur(x*x+y*y)-mx*mx-my*my+c2)
    return near*structure,counts


def summary(values):
    n,err,ssim = values
    if not n:
        return None
    return dict(pixels=int(n), native=1.-float(err/n)/255, ssim=float(ssim/n))


def evaluate(folder, report):
    meta=json.loads((folder/'materials.json').read_text())
    codes=meta['codes']
    official={item['code'] for item in json.loads((SURVEY/'places.json').read_text())}
    if not official.issubset(codes) or len(set(codes))!=len(codes) or codes[0]!='':
        raise ValueError("Missing or repeated site identifiers")
    header=(SURVEY.parents[1]/'source-code/frontend-web-ux/src/assets/cladding.bin').read_bytes()[:12]
    if struct.unpack('<4sII',header)!=(b'XMB1',meta['count'],meta['signature']):
        raise ValueError("Rebuild the measured finishes for the current geometry")
    images=[cv2.imread(str(path)) for path in (report/'reference.png', report/'render.png',folder/'geometry.png')]
    if any(im is None or im.shape!=(HEIGHT,WIDTH,3) for im in images):
        raise ValueError("Geometry and captures must use the same fixed view")
    edges=np.zeros(4,np.int64)
    sums=np.zeros((4,len(codes),3),np.float64)
    for x,y in CELLS:
        u,v=x*SIZE-1024,y*SIZE-2048
        a,b,mask=(im[v:v+SIZE,u:u+SIZE] for im in images)
        # Green = finish index + 1. Tile is finish 3. Blue flags
        # upward-oriented faces, including pitched roofs with reversed winding.
        top,finish,site=cv2.split(mask)
        if np.max(site)>=len(codes):
            raise ValueError("Unknown geometry identifier")
        error=cv2.absdiff(a,b).mean(axis=-1)
        sim,counts=diagnostics(a,b)
        edges+=counts
        for k,chosen in enumerate((site>=0,top==0,(top>0)&(finish==4),top>0)):
            ids=site[chosen]
            for i,weights in enumerate((None,error[chosen],sim[chosen])):
                sums[k,:,i]+=np.bincount(ids,weights=weights,minlength=len(codes))
    items={}
    for i,code in enumerate(codes[1:],1):
        if not sums[0,i,0]:
            raise ValueError("No visible surface at "+code)
        items[code]={'registered':code in official,'all':summary(sums[0,i]),
                     'facades':summary(sums[1,i]),'tiles':summary(sums[2,i]),
                     'tops':summary(sums[3,i])}
    recall=edges[2]/max(1,edges[0])
    precision=edges[3]/max(1,edges[1])
    totals={'campus':summary(sums[0].sum(axis=0)), 'edgeF1at2px':float(2*recall*precision/max(1e-12,recall+precision)),
            'sites':summary(sums[0,1:].sum(axis=0)), 'tileRoofs':summary(sums[2,1:].sum(axis=0)),
            'frontages':summary(sums[1,1:].sum(axis=0)), 'registered':len(official),
            'signature':meta['signature']}
    if totals['campus']['pixels']!=len(CELLS)*SIZE**2:
        raise ValueError("Cell coverage mismatch")
    (report/'structures.json').write_text(json.dumps({**totals,'bySite':items},indent=2)+'\n')
    print(json.dumps(totals))
    for code,region in sorted(items.items(),key=lambda p:p[1]['all']['native']):
        entry=region['all']
        print(f"{code:10} {entry['pixels']:7d} px  native {entry['native']:.4f}  SSIM {entry['ssim']:.4f}")


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('measurements',type=Path)
    cli.add_argument('report',type=Path)
    args=cli.parse_args()
    evaluate(args.measurements,args.report)
