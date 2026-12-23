import { canopy, d6, d6Apron, ly3, type Pose } from "./survey";

// Keep the openings in metres, in each building's own frame. A point
// below a slab sees only part of the sky hemisphere through its edge.
function axes(base: Pose) {
  const c = Math.cos(base.yaw).toFixed(8),
    s = Math.sin(base.yaw);
  return `mat2(${c},${s.toFixed(8)},${(-s).toFixed(8)},${c})`;
}
function localXZ(base: Pose) {
  return `(${axes(base)}*(p.xz-vec2(${base.x.toFixed(6)},${base.z.toFixed(6)})))`;
}

export const shelterLight = `
 // Tour 162. Five courses of pale cut stone span the front of the
 // circular drive. More fit where the striped ellipse curves away.
 void apronStone(vec3 p, inout vec3 albedo, inout vec3 n){
   vec2 d=p.xz-vec2(${d6.x.toFixed(6)},${d6.z.toFixed(6)});
   float r=length(d);
   vec2 radial=d/r, tangent=vec2(radial.y,-radial.x);
   const float slabs=288., pitch=slabs/6.28318530718;
   const float outer=${(d6Apron.radius - d6Apron.lip).toFixed(3)};
   const float depth=(outer-${d6Apron.inlay})/5.;
   vec2 tile=vec2(pitch*atan(d.x,d.y),(outer-r)/depth);
   // A one-pixel footprint on the continuous tangent plane keeps
   // the cut lines stable across the angle wrap and at grazing views.
   vec2 dx=dFdx(d),dy=dFdy(d);
   mat2 local=transpose(mat2(tangent*pitch/r,-radial/depth));
   vec2 span=abs(local*dx)+abs(local*dy);
   vec2 edge=fract(tile+.5)-.5;
   vec2 band=max(vec2(.008),.72*span);
   vec2 cut=smoothstep(-band,band,.005-abs(edge))-smoothstep(-band,band,-.005-abs(edge));
   cut=mix(cut,vec2(.010),smoothstep(vec2(.32),vec2(.7),span));
   float joint=cut.x+cut.y-cut.x*cut.y;
   float detail=1.-smoothstep(.17,.66,max(span.x,span.y));
   float age=grain(vec2(mod(floor(tile.x),slabs),floor(tile.y)))-.5;
   vec2 lip=1.-smoothstep(vec2(.004),vec2(.034),abs(edge));
   float wear=(max(lip.x,lip.y)*.034-.046*age)*detail;
   albedo*=vec3(1.,.987,.934)*(1.-wear-.238*joint);
   vec2 bevel=lip*(.5-smoothstep(vec2(-.009),vec2(.009),edge))*(.096*detail);
   n=normalize(n+vec3(tangent.x*bevel.x-radial.x*bevel.y,0.,tangent.y*bevel.x-radial.y*bevel.y));
 }
 float openSky(float recess,float clearance){
   // Projected solid angle outside a long horizontal eave.
   return .5-.5*recess*inversesqrt(recess*recess+clearance*clearance+.001);
 }
 float colonnadeLight(vec3 p,vec3 n){
   if(p.y>${canopy.underside})return 1.;
   if(p.z> -241.){
     // Pale paving in full sun just beyond the A3 portico reflects into
     // the shaded recess. Its apparent width grows with height above the
     // ground. Use the same curved canopy edge as the architectural sweep.
     if(abs(p.x)>${canopy.halfWidth}||p.z< -3.1||p.z>${canopy.depth}||n.z<=0.)return 1.;
     float reach=${canopy.depth}-${canopy.curve}*p.x*p.x-p.z;
     float h=max(p.y,0.);
     float floorView=h*inversesqrt(h*h+reach*reach+.01);
     float opening=smoothstep(-3.1,.4,p.z)*(1.-smoothstep(8.,${canopy.halfWidth},abs(p.x)));
     float face=n.z*(1.-abs(n.y));
     return 1.+.56*face*opening*floorView*smoothstep(.2,2.,reach)*(1.-uNight);
   }
   vec2 a=${localXZ(ly3)};
   if(abs(a.x)<22.&&a.y>19.&&a.y<36.&&p.y<5.1){
    float vis=openSky(30.36-a.y,max(.27,5.1-p.y));
    float side=smoothstep(14.,17.,abs(a.x));
    float edge=smoothstep(19.,21.,abs(a.x));
    float access=mix(vis,vis*.62,side);
    float reflected=.112+.061*(1.-n.y);
    return mix(min(1.,reflected+.89*access),1.,edge);
   }
   vec2 d=${localXZ(d6)}*vec2(1.,1./.93);
   float r=length(d);
   if(r>13.&&r<32.&&p.y<10.15){
    float gallery=openSky(21.85-r,max(.24,4.8-p.y));
    float upper=openSky(28.62-r,max(.24,10.15-p.y));
    float access=mix(upper,min(upper,gallery),1.-smoothstep(4.5,4.85,p.y));
    float side=dot(normalize(d),${axes(d6)}*n.xz);
    float exposure=max(0.,side)*(1.-abs(n.y));
    float irradiance=.124+access*1.06+.41*exposure+.11*abs(n.y);
    float covered=mix(min(1.,irradiance),1.,smoothstep(27.,31.,r));
    if(r<=19.6||uNight>=1.)return covered;
    // The outward screen sees sky below the eave and light returning
    // from the pale apron. Project that opening on a vertical plane.
    float recess=max(0.,28.6-r),height=10.15-p.y;
    float horizon=height*inversesqrt(height*height+recess*recess+.04);
    // The 1.81 m deep blades stand 25.44 m out. The next blade
    // masks the sky in a reveal, increasingly towards its inner end.
    // The 2.3 m gap is the mean bay pitch minus a blade width.
    float opening=openSky(max(0.,25.44+.905-r),2.3);
    float face=mix(opening,1.,max(0.,side))*(1.+min(0.,side));
    // Indirect light is relative to the general campus ambient term.
    // Let bounce raise it above one on pale surfaces facing the apron.
    float vertical=(.5+1.13*horizon)*face*(1.-abs(n.y));
    float wall=vertical*smoothstep(19.6,25.44,r);
    float landing=1.28*upper*max(0.,n.y)*smoothstep(21.85,25.44,r);
    float facing=max(0.,dot(n,uSun));
    return covered+(1.-uNight)*(wall*(1.-.70*facing)+landing);
   }
   return 1.;
 }
`;
