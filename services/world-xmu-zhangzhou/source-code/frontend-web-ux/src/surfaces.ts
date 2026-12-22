// Finish details in metres. Preserve the solid's own axes on oblique wings.
// Glass details are clipped to the pane and filter away below one pixel.
export const finishesCode = `
flat varying vec2 roomOrigin;
uniform sampler2D facade;
uniform vec3 facadePlane;
uniform mat4 facadeMatrix;
uniform float facadeWeight;
float seed2(vec2 p) {
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float lineAt(float delta, float width, float px){
 return (1.-smoothstep(max(0.,width-px*.55),width+px*.55,abs(delta)))*min(1.,2.*width/max(.0001,px));
}
vec3 runningBond(vec2 p, float grain){
 vec2 px=max(fwidth(p),vec2(.0001));
 float course=floor(p.y/.084);
 vec2 pitch=vec2(.248,.084);
 vec2 q=vec2(p.x+.124*mod(course,2.),p.y)/pitch;
 vec2 edge=abs(fract(q+.5)-.5)*pitch;
 float mortar=max(lineAt(edge.x,.005,px.x),lineAt(edge.y,.005,px.y));
 float id=seed2(floor(q));
 vec3 clay=mix(vec3(.73,.69,.62),vec3(1.23,1.28,1.3),id);
 vec3 tile=clay*(1.+.71*grain);
 vec3 joints=mix(vec3(.61,.57,.48),vec3(1.36,1.49,1.55),smoothstep(.001,.004,max(edge.x,edge.y)));
 return mix(vec3(1.),mix(tile,joints,mortar),1.-smoothstep(.022,.162,max(px.x,px.y)));
}
vec3 glazing(vec3 ray,vec3 N,vec3 colour,vec2 surface,float coarse,float viewRange) {
 vec3 dir=reflect(-ray,N);
 float edge=1.-clamp(dot(ray,N),.0,1.);
 float f=.067+.53*edge*edge*edge*edge*edge;
 vec3 sky=skyLight(dir);
 float near=1.-smoothstep(32.,153.,viewRange);
 float shimmer=.006*(texture2D(slate,surface*.14).r-.5);
 vec3 reflected=mix(vec3(.039,.058,.051)*(1.+shimmer*68.),
      sky*vec3(.79,.94,1.),smoothstep(-.11,.19,dir.y+shimmer));
 // A repeated glass wall is subdivided before computing the room ray. Small
 // panes retain their own frames. The metre-based mask also works on doors.
 vec3 an=abs(localNormal);
 vec2 wh=vec2(an.z>an.x?partInfo.y:partInfo.w,partInfo.z);
 vec2 local=vec2(an.z>an.x?unitPosition.x:unitPosition.z,unitPosition.y)+.5;
 vec2 count=max(vec2(1.),floor(wh/vec2(3.35,3.55)+.5));
 vec2 size=wh/count,uv=local*count,cell=floor(uv);
 vec2 st=fract(uv);
 vec2 px=max(fwidth(uv)*size,vec2(.0001));
 vec2 d=(.5-abs(st-.5))*size;
 vec2 key=cell+floor(roomOrigin*2.);
 float code=seed2(key);
 if(facadeWeight>0.&&dot(N.xz,facadePlane.xy)>.986){
  float delta=dot(landPosition.xz,facadePlane.xy)+facadePlane.z;
  float amount=facadeWeight*(1.-smoothstep(.62,1.61,abs(delta)));
  vec4 view=facadeMatrix*vec4(landPosition,1.);
  vec2 at=view.xy/max(.01,view.w);
  // Each fitted pane is subtly bowed. Fade at the reflection frustum.
  at+=.0019*(st-.5)*sin(3.14*st.yx)+.0013*(code-.5);
  float margin=min(min(at.x,at.y),min(1.-at.x,1.-at.y));
  amount*=smoothstep(0.,.021,margin);
  vec3 outside=texture2D(facade,at).rgb*vec3(.74,.92,.96);
  reflected=mix(reflected,outside,amount);
  f+=amount*(.132+.044*code);
 }
 vec3 through=colour*.129+vec3(.006,.011,.012);
 // Inside a recess, the back wall and blinds shift independently of the
 // glass as the viewer walks past. Rooms light up individually at dusk.
 vec3 tangent=normalize(vec3(N.z+.0001,0.,-N.x));
 vec2 slope=vec2(dot(-ray,tangent),-ray.y)/max(.21,dot(ray,N));
 vec2 back=st+slope*.79/size;
 vec2 corner=min(back,1.-back);
 float wall=smoothstep(-.06,.025,min(corner.x,corner.y));
 float blind=step(.52,code)*smoothstep(.82-code*.35,.86-code*.35,st.y-.036*ray.y);
 float slat=(.65+.35*cos((st.y*size.y-.045*ray.y)*119.)*(1.-smoothstep(.01,.035,px.y)));
 float lit=smoothstep(.64,.92,dusk)*smoothstep(.69,.75,seed2(key+3.7));
 vec3 lamp=vec3(.74,.41,.156)*lit;
 through*=.67+code*.34+wall*.47;
 through+=lamp*(.134+.46*wall);
 through=mix(through,vec3(.085,.084,.078)*slat+lamp*.75,blind);
 float frame=max(lineAt(d.x,.034,px.x),lineAt(d.y,.038,px.y));
 float mid=abs(fract(uv.x*max(1.,floor(size.x/.96+.34))+.5)-.5)*size.x/max(1.,floor(size.x/.96+.34));
 frame=max(frame,max(lineAt(mid,.015,px.x),lineAt((st.y-.769)*size.y,.017,px.y)));
 float reveal=.55+.45*smoothstep(.0,.11,min(d.x,d.y));
 vec3 glass=mix(through*mix(1.,reveal,near),reflected,f);
 vec3 frameTint=mix(vec3(.073,.077,.074),vec3(.21,.226,.211),code)*(.71+.29*coarse);
 return mix(glass,frameTint,frame*near);
}
`;
