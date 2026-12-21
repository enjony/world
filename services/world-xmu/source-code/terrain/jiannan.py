"""Local cut and fill along the Jiannan ridge. See not-code/jiannan-relief.md."""

import numpy as np
import osqp
import shapely as shp
from scipy import sparse
from scipy.interpolate import PchipInterpolator
from survey import CAMPUS, REAL_ROADS, SITES, STEP, TAGS, TRACK, X, Z

# Distances along the mapped roads in metres. These are reconstruction
# controls, not surveyed elevations. Leave the road intersections coupled.
DRIVES = {
    152570658: [(0, 6.05), (15, 6.78), (41, 8.96), (80, 12.1),
                (121, 12.75), (160, 13.42), (196, 13.84), (226, 14.1), (262, 15.24)],
    425103824: [(0, 11.9), (20, 12.6), (49, 13.8), (71, 13.92)],
    425103825: [(0, 6.32), (38, 9.6), (73, 12.55), (104, 13.92), (392, 13.92)],
    151338203: [(0, 15.24), (38, 16.25), (68, 16.65), (125, 17.14),
                (154, 17.0), (186, 16.87), (205, 16.31), (218, 15.0), (232, 13.6)],
    152570627: [(0, 6.01), (42, 7.3), (130, 8.35), (167, 8.61),
                (197, 9.25), (241, 9.73), (295, 10.1), (350, 10.08)],
    152570675: [(0, 6.15), (40, 7.1), (102, 8.24), (166, 8.96),
                (229, 9.63), (282, 9.92), (355, 10.3)],
    425104200: [(0, 15), (36.4, 16.03), (65, 16.4), (94, 17.5)],
}
# Treads resolve a steeper interval between flatter landings, with a
# shallow shared surface where a side path crosses a street.
STAIRS = {
    301007738: [(0,15.24),(9,15.05),(27,12.62),(37,12.25),(45,12.08),(63,9.45),(72,9.25)],
    301007740: [(0,13.42),(6,13.36),(18,11.23),(22,11.15),(35,8.49),(40,8.35)],
    301007743: [(0,8.61),(6,8.73),(20,11.08),(24,11.14),(36,13.56),(43,13.78)],
    425104201: [(0,16.03),(4,15.96),(11,15.12),(15,15.04),(23,14.01),(28,13.92)],
    151338236: [(0,11.25),(10,11.46),(20,13.27),(24,13.36),(36,16.69),
                (46,16.88),(60,19.23),(72,19.7),(76,19.79),(99,23.65)],
    301007744: [(0,17.02),(9,16.96),(20,14.21),(24,14.12),(37,11.24),(51,10.76)],
}


def banks(x, z):
    """Inverse of the paired upper / lower sections in shangxian.ts."""
    plan = SITES["jiannan"]
    frame, stand = plan["hall"], plan["stand"]
    co, si = np.cos(frame["yaw"]), np.sin(frame["yaw"])
    u = (x-frame["x"])*co-(z-frame["z"])*si
    v = (x-frame["x"])*si+(z-frame["z"])*co
    station, fraction = np.full_like(u,np.nan),np.full_like(v,np.nan)
    for j,k in zip(plan["sections"],plan["sections"][1:]):
        a, x0, z0, x1, z1 = j
        b, x2, z2, x3, z3 = k
        dx,dz=x1-x0,z1-z0
        sx,sz=x2-x0,z2-z0
        bx,bz=x3-x2-dx,z3-z2-dz
        left=(u-x0)*dz-(v-z0)*dx
        right=(u-x2)*(dz+bz)-(v-z2)*(dx+bx)
        keep=(left>=0)&(right<=0)&(np.hypot(u-x0,v-z0)<(b-a+35))
        t=left[keep]/(left[keep]-right[keep])
        r=np.zeros_like(t)
        for _ in range(5):
            vx,vz=dx+t*bx,dz+t*bz
            wx,wz=sx+r*bx,sz+r*bz
            ex,ez=u[keep]-x0-t*sx-r*vx,v[keep]-z0-t*sz-r*vz
            det=wx*vz-wz*vx
            t+=(ex*vz-ez*vx)/det
            r+=(ez*wx-ex*wz)/det
        station[keep],fraction[keep]=a+t*(b-a),r
    scale=np.clip(1-np.maximum((stand["left"]-station)/stand["westRun"],(station-stand["right"])/stand["eastRun"]),0,1)
    # Leave room for the flight on each 4 m triangle. The visible surface
    # is picked as max(soil, stone), so the rise is counted exactly once.
    cap = TRACK+stand["top"]*scale*np.clip((.78-fraction)*1.19,0,1)
    return u,v,station,fraction,cap


def grade(y):
    """Constrain only this hillside, keeping all unrelated cells identical."""
    trim=np.s_[295:375,339:502]
    x,z=X[trim].astype(float),Z[trim].astype(float)
    old=y[trim]
    pts=shp.points(x,z)
    boundary=shp.Polygon([
        (-978,96),(-957,-3),(-820,-116),(-582,-126),(-483,-124),
        (-379,-92),(-365,-14),(-391,19),(-469,47),(-512,47),
        (-506,101),(-523,135),(-554,157),(-686,148),(-852,120),(-932,130),
    ])
    inside=shp.contains_xy(boundary,x,z)
    edges=shp.distance(pts,boundary.boundary)
    u,v,station,r,cap=banks(x,z)
    crest=TRACK+SITES["jiannan"]["stand"]["top"]
    slab=(r>=-.34)&(r<1.27)
    plane=np.full_like(x,np.nan)
    # Keep the oval and the flats in front of the extended wings level.
    pitch=shp.LineString([(-787.96,86.30),(-679.94,107.1)])
    plane[(shp.distance(pts,pitch)<46.55)&inside]=TRACK
    plane[(r>=.79)&(r<1.48)&inside]=TRACK
    plane[(v>55)&(v<86)&(u>-87)&(u<140)&~slab&inside]=TRACK
    # One high apron, including the road behind the balustrade. Leave
    # the soil beneath the seating lower than the finished walking surface.
    plane[(r>-.55)&(r<=0)&(station>=-155)&(station<=186)]=crest
    plane[(u>=-47)&(u<=69)&(v>=-8)&(v<6.15)]=crest
    plane[(np.abs(u)<33)&(v>-19)&(v<3.9)]=crest
    plane[(u>-55)&(u<65)&(v>=-14)&(v<3.1)]=crest
    target=old.copy()
    weight=np.where(edges<=8,3.0,np.where(edges<17,.55,.1))
    def set_anchor(selection,height,priority):
        nonlocal target,weight
        replace=inside&selection&(priority>weight)
        target=np.where(replace,height,target)
        weight=np.where(replace,priority,weight)
    levels={560033570:13.3,560033572:crest,560033574:crest,560033573:13.4,
                155906957:8.55,154987224:9.76,154987227:9.65,152570691:16.26,
                152570652:16.83,152570697:17.28,152570670:17.16,155906963:14.46}
    for key,_,outline in CAMPUS["buildings"]:
        if key not in levels: continue
        d=shp.distance(pts,shp.Polygon(outline))
        set_anchor(d<3,levels[key],5.0)
        if key in (560033572,560033574):
            plane[(d<2)&inside&(x< -599)&(~slab|(r<-.12))]=crest
        if key in (152570697,152570670,152570652,154987224,152570691):
            set_anchor(d<.15,levels[key],8.0)
    limit=np.full_like(old,np.inf)
    for num,width,bridge,p in REAL_ROADS:
        if bridge:continue
        line=shp.LineString(p)
        if not line.intersects(boundary.buffer(10)):continue
        d=shp.distance(pts,line)
        if num in DRIVES or num in STAIRS:
            control=DRIVES.get(num) or STAIRS[num]
            s=shp.line_locate_point(line,pts)
            xp,fp=np.array(control).T
            h=PchipInterpolator(xp,fp)(np.clip(s,xp[0],xp[-1]))
            set_anchor(d<=width*.5+3.5,h,np.where(d<=width*.5+1.5,67.,25.))
        step=TAGS.get(str(num),{}).get("highway")=="steps"
        grade=.32 if step else (.174 if width<4 else .109)
        land=d<width*.5+3
        limit[land]=np.minimum(limit[land],grade)
    # Preserve the lower landing at the east rim and the upper pad at Lianxing.
    plane[(np.hypot(x+592.1,z-37.6)<4.3)&(x>=-594)]=15.78
    plane[(np.hypot(x+592.2,z-65.3)<5.4)]=crest
    set_anchor(slab&((r>-.115)|((station>-150)&(station<181))),cap,95.)
    set_anchor(np.isfinite(plane),plane,200.)
    fixed=~inside|(edges<3.8)
    # The fitted track and neighbouring road data are locked at the boundary.
    index=np.arange(x.size).reshape(x.shape)
    n=x.size
    terms=[]
    bounds=[]
    floor,ceiling=np.full_like(old,-np.inf),np.full_like(old,np.inf)
    floor[np.isfinite(plane)]=ceiling[np.isfinite(plane)]=plane[np.isfinite(plane)]
    under=slab&~np.isfinite(plane)&((r>-.115)|((station>-150)&(station<181)))
    ceiling[under]=cap[under]+.03
    floor[under]=TRACK
    floor[fixed]=ceiling[fixed]=old[fixed]
    for dr,dc in [(1,0),(0,1),(1,-1),(1,1)]:
        scale=np.hypot(dr,dc)
        start=index[:x.shape[0]-dr,max(0,-dc):x.shape[1]-max(0,dc)]
        j=start.ravel()
        delta=dr*x.shape[1]+dc
        k=j+delta
        a=sparse.coo_matrix((np.r_[-np.ones(j.size),np.ones(j.size)],(np.tile(np.arange(len(j)),2),np.r_[j,k])),shape=(len(j),n)).tocsc()
        terms.append(.95/scale*a)
        strength=5/scale**2
        ix=start[:start.shape[0]-dr,max(0,-dc):start.shape[1]-max(0,dc)].ravel()
        h=np.ones(len(ix))
        terms.append(strength*sparse.coo_matrix((np.r_[h,-2*h,h],(np.tile(np.arange(len(ix)),3),np.r_[ix,ix+delta,ix+2*delta])),shape=(len(ix),n)))
        slopes=np.maximum(limit.ravel()[j],limit.ravel()[k])
        keep=(~fixed.ravel()[j]|~fixed.ravel()[k])&np.isfinite(slopes)
        # The fitted crown and toe bound the bank separately from the road.
        keep&=~((r.ravel()[j]>-.14)&(r.ravel()[j]<1.2)|(r.ravel()[k]>-.14)&(r.ravel()[k]<1.2))
        bounds.append((a[keep],STEP*scale*slopes[keep]))
    penalty=sparse.vstack(terms,format="csc")
    weights=sparse.diags(weight.ravel())
    kernel=sparse.triu(weights+penalty.T@penalty,format="csc")
    matrix=sparse.vstack([sparse.eye(n),*(a for a,b in bounds)],format="csc")
    limits=np.concatenate([b for a,b in bounds])
    solver=osqp.OSQP()
    solver.setup(P=kernel/50,q=-(weights@target.ravel())/50,A=matrix,
        l=np.r_[floor.ravel(),-limits],u=np.r_[ceiling.ravel(),limits],
        eps_abs=.0005,eps_rel=.00001,max_iter=4000,polishing=True,verbose=False)
    solver.warm_start(x=target.ravel())
    result=solver.solve(raise_error=False)
    if not result.info.status.startswith("solved"):raise RuntimeError(result.info.status)
    out=y.copy()
    area=out[trim]
    area[~fixed]=np.round(result.x.reshape(old.shape)[~fixed],2)
    print("Jiannan ridge",result.info.status, np.count_nonzero(area!=old),"adjusted vertices")
    return out
