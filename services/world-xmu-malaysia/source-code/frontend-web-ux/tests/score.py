"""Independent image comparison of the unlabelled 3D map with the locked official layer."""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from reference import CELLS,GRID,SIZE,TILE,U,V,collect


def difference(a,b):
    if a.shape != (SIZE,SIZE,3) or b.shape!=a.shape:
        raise ValueError("Unexpected cell dimensions")
    delta = a.astype(np.float32)-b
    scores=[]
    for s in GRID['scales']:
        d=delta.reshape(SIZE//s,s,SIZE//s,s,3).mean((1,3))
        scores.append(1-float(np.abs(d).mean())/255)
    return scores


def score(cache, render, threshold, report):
    if not 0<threshold<=1 or not np.isfinite(threshold):
        raise ValueError("Use a threshold in the interval (0,1]")
    collect(cache)
    atlas=Image.open(render).convert('RGB')
    if atlas.size != (4864,3072):
        raise ValueError('Expected a native-resolution 4864 by 3072 campus view')
    out=np.asarray(atlas)
    reference=Image.new('RGB',atlas.size)
    overview=atlas.copy()
    ink=ImageDraw.Draw(overview)
    cells=[]
    for x,y in CELLS:
        u=x*SIZE
        v=y*SIZE
        name=f'{U+u//TILE}-{V+v//TILE}.png'
        with Image.open(cache/'19'/name) as src:
            a=src.convert('RGB').crop((u%TILE,v%TILE,u%TILE+SIZE,v%TILE+SIZE))
        i,j=u-1024,v-2048
        reference.paste(a,(i,j))
        values=difference(np.asarray(a),out[j:j+SIZE,i:i+SIZE])
        s=sum(values)/len(values)
        result={'cell':f'{x}-{y}', 'u':i,'v':j,'score':s,'scales':values, 'passed':s>=threshold}
        cells.append(result)
        color=(255,71,28) if s<threshold else (69,221,132)
        ink.rectangle((i+1,j+1,i+SIZE-2,j+SIZE-2),outline=color,width=2)
        ink.text((i+8,j+5),f'{x}-{y} {100*s:.1f}',fill=color,stroke_width=1,stroke_fill='black',font_size=16)
    cells.sort(key=lambda c:c['score'])
    stats={'version':GRID['version'],'campus':GRID['campus'],'zoom':GRID['zoom'],'threshold':threshold,
           'count':len(cells),'passed':sum(c['passed'] for c in cells),'min':cells[0]['score'],
           'mean':sum(c['score'] for c in cells)/len(cells),
           'nativeMean':sum(c['scales'][0] for c in cells)/len(cells),
           'nativeMin':min(c['scales'][0] for c in cells),
           'nativePassed':sum(c['scales'][0]>=threshold for c in cells)}
    report.mkdir(parents=True,exist_ok=True)
    (report/'results.json').write_text(json.dumps({**stats,'cells':cells},indent=2)+'\n')
    overview.save(report/'coverage.jpg',quality=92)
    reference.save(report/'reference.png')
    comparison=Image.new('RGB',(3040,960))
    for i,im in enumerate((reference,atlas)):
        comparison.paste(im.resize((1520,960),Image.Resampling.LANCZOS),(1520*i,0))
    comparison.save(report/'compare.jpg',quality=95)
    print(json.dumps(stats))
    print('Lowest cells:',', '.join(f"{c['cell']} ({c['u']},{c['v']}) {c['score']:.4f}" for c in cells[:12]))
    return stats['passed']==len(cells)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('cache',type=Path)
    parser.add_argument('render',type=Path)
    parser.add_argument('report',type=Path)
    parser.add_argument('--threshold',type=float,default=GRID['threshold'])
    args=parser.parse_args()
    if not score(args.cache,args.render,args.threshold,args.report):
        raise SystemExit(1)
