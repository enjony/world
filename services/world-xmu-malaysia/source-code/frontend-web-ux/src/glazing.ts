import { hallCurtain } from "./survey";

// Rectangular façade units have an interior anchored to the actual extent
// of the window. Subdivide broad strips at a plausible room pitch. Keep
// angular glass, vehicles and small skylights reflective without rooms.
export const windowVertex = `
 varying vec4 vRoom;
`;
export const windowLayout = `
 vRoom=vec4(0.);
 #ifdef USE_INSTANCING
 if(illustration.w==22.)vWall=vec2(position.x*normal.z*length(m[0].xyz),position.y*length(m[1].xyz)+m[3].y);
 if((illustration.w==2.||illustration.w==15.) && abs(normal.y)<.01){
  bool front=abs(normal.z)>.999;
  bool side=abs(normal.x)>.999;
  vec3 span=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));
  float depth=front?span.z:span.x;
  float width=front?span.x:span.z;
  if((front||side)&&depth<1.7&&width>1.12&&span.y>1.45){
   vec2 size=vec2(width,span.y);
   vec2 bays=max(vec2(1.),floor(size/vec2(3.76,4.04)+.5));
   vec2 uv=vec2(front?position.x*normal.z:-position.z*normal.x,position.y);
   vRoom=vec4((uv+.5)*bays,size/bays);
   vWall=m[3].xz*.83+m[3].y*.13;
  }
 }
 #endif
`;

export const reflectionShader = `
 uniform sampler2D uPane;
 uniform vec4 uPanePlane;
 uniform mat4 uPaneMatrix;
 uniform float uPaneAmount;
 vec4 portalReflection(vec3 p,vec3 normal){
  if(uPaneAmount<=0.)return vec4(0.);
  float d=dot(vec4(p,1.),uPanePlane);
  float weight=(1.-smoothstep(.28,1.45,abs(d)))*smoothstep(.81,.98,dot(normal,uPanePlane.xyz));
  if(weight<=0.)return vec4(0.);
  vec4 q=uPaneMatrix*vec4(p,1.);
  if(q.w<.01)return vec4(0.);
  vec2 tc=q.xy/q.w*.5+.5;
  vec2 guard=smoothstep(vec2(0.),vec2(.12),min(tc,1.-tc));
  return vec4(texture2D(uPane,clamp(tc,.001,.999)).rgb,weight*guard.x*guard.y*uPaneAmount);
 }
`;
// Glazing uses a parallax room for occupied bays. Angular windscreens
// and skylights only reflect the exterior. A deep return shades its pane.
// At the A3 arcade the 4.44 m bays sit 3.19 m behind the front. Project the
// reflected ray onto the middle of the arch to estimate how much sunlit
// court it sees. The pier masks the reflection once the ray and its reverse
// diverge by more than the opening. Keep live planar reflections up close.
export const windowFragment =
  windowVertex +
  reflectionShader +
  `
 vec3 glazing(vec3 p,vec3 n,vec3 v,vec3 tint,float shade,float setback,bool atrium){
  float incidence=max(.001,dot(v,n));
  vec3 reflected=reflect(-v,n);
  vec3 exterior=skyColor(reflected);
  vec3 courtyard=mix(vec3(.16,.19,.171),vec3(.40,.414,.392),smoothstep(-.24,-.08,reflected.y));
  courtyard*=1.-uNight*.71;
  exterior=mix(courtyard,exterior,smoothstep(-.057,.22,reflected.y));
  vec4 local=portalReflection(p,n);
  exterior=mix(exterior,local.rgb,local.a);
  float fresnel=.054+.946*pow(1.-incidence,5.);
  float strength=.097+.15*shade+.113*local.a;
  float insideLight=0.;
  vec3 interior=tint*.588;
  if(atrium){
   const float bay=${hallCurtain.bay};
   vec2 ray=-vec2(dot(cross(vec3(0.,1.,0.),n),v),v.y)/incidence;
   vec2 grid=(vWall-vec2(0.,${hallCurtain.sill}))/bay;
   float row=mod(grid.y-2.,4.);
   float slab=1.-step(1.,row);
   vec2 pane=floor(grid);
   vec2 edge=.5-abs(fract(grid)-.5);
   float seal=smoothstep(.03,.094,min(edge.x,edge.y));
   // Behind the four central lights a fine vertical screen continues
   // across the slab edges. Project through the pane to its own depth.
   float x=(vWall.x+.22*ray.x)/bay;
   float screen=1.-smoothstep(1.98,2.02,abs(x));
   float phase=4.*x;
   float span=max(.003,fwidth(phase));
   float fins=clamp(.5+(.112-abs(fract(phase+.5)-.5))/span,0.,min(1.,.224/span));
   fins=mix(fins,.224,smoothstep(.48,.99,span))*screen;
   // Reflected rays which miss the arch strike warm stone. Allow for
   // absorption in the tinted pane between the sky and the screen.
   vec2 opening=vWall+${-hallCurtain.face}*ray;
   float mouth=(1.-smoothstep(3.9,4.5,abs(opening.x)))*
               (1.-smoothstep(30.4,31.6,opening.y+.055*opening.x*opening.x));
   exterior=mix(vec3(.178,.155,.147)*(1.-.72*uNight),exterior*.48,mouth);
   // The enamel is opaque. Daylight from the head of each clear
   // panel picks out the leading edge of the ceiling behind the glass.
   vec2 inner=vec2(grid.x,row)+.66*ray/bay;
   float y=inner.y;
   float ceiling=(1.-slab)*smoothstep(2.88,3.68,y);
   float light=.946+.064*grain(pane)-.105*smoothstep(3.42,4.48,abs(vWall.x));
   vec3 enamel=vec3(.441,.548,.557);
   vec3 backing=mix(vec3(.76,.672,.632)*tint,enamel,slab+.55*ceiling);
   backing*=mix(vec3(1.),vec3(.92,.755,.745),screen);
   interior=backing*light*(.752+.248*seal)*(1.-.62*fins);
   float width=max(.056,.72*fwidth(grid.y));
   float lamp=clamp(.5+(.043-abs(y-3.74))/width,0.,min(1.,.086/width))*
              (1.-smoothstep(.266,.33,abs(fract(inner.x*.5)-.5)));
   insideLight=(.14+.30*smoothstep(1.,3.9,row)+.29*lamp)*(1.-.87*slab)*(1.-.8*fins)*(.7+.3*seal);
   strength=.038+.028*shade;
  }else if(vRoom.z>0.){
   vec2 id=floor(vRoom.xy)+vWall;
   float choice=grain(id);
   vec2 uv=fract(vRoom.xy);
   vec2 size=vRoom.zw;
   vec3 tangent=normalize(cross(vec3(0.,1.,0.),n));
   vec2 ray=-vec2(dot(tangent,v),v.y)/incidence;
   vec2 toEdge=mix(uv,1.-uv,step(vec2(0.),ray))*size;
   vec2 t=toEdge/max(abs(ray),vec2(.001));
   float depth=3.8+2.4*choice;
   float distance=min(depth,min(t.x,t.y));
   vec2 wall=uv+ray*distance/size;
   vec2 edge=min(uv,1.-uv)*size;
   float opening=.50+.50*smoothstep(0.,.27,min(edge.x,edge.y));
   vec3 lining=mix(vec3(.145,.163,.174),vec3(.271,.241,.212),choice);
   if(distance==t.x)lining*=.61+.26*wall.y;
   if(distance==t.y)lining*=ray.y>0.?.89:.45;
   vec2 cloth=uv+ray*.154/size;
   float textile=.51+.32*choice+.14*grain(id+1.98);
   float closed=smoothstep(textile-.009,textile+.009,cloth.y)*step(.29,choice);
   float blind=cloth.y*size.y/.068;
   float slats=(1.-smoothstep(.16,.59,fwidth(blind)))*sin(blind*6.2832);
   vec3 fabric=vec3(.326,.344,.352)*(.75+.37*choice+.13*slats);
   interior=mix(lining,tint,.36)*mix(.89,.38,distance/depth);
   interior=mix(interior,fabric,closed)*opening;
   insideLight=step(.488,grain(id+24.7))*(.37+.83*choice)*opening*(1.-.44*closed);
   if(distance==t.y&&ray.y>0.){
    float lamp=1.-smoothstep(.038,.059,abs(wall.x-.5));
    insideLight+=lamp*step(.55,distance)*step(distance,2.6)*step(.035,insideLight);
   }
   strength*=.8+.18*choice;
   if(setback>0.&&abs(p.z+3.19)<.02&&abs(size.x-4.44)<.01){
    float gap=sat(2.-abs(mod(p.x+2.78*ray.x+2.22,4.44)-2.22));
    float arc=1.-smoothstep(.29,.61,abs(ray.x));
    float d=ray.x-uSun.x/uSun.z;
    float f=(1.-local.a)*(1.-uNight)*smoothstep(8.,24.,cameraPosition.z);
    exterior=mix(exterior,exterior*(.22+arc*(.89+gap))+sat(1.-31.*d*d)*gap*vec3(1.26,1.1,.93),f);
    interior*=1.-.45*f*(1.-arc);
   }
  }
  float hood=(atrium?0.:setback)*(1.-local.a)*smoothstep(-.05,.24,reflected.y);
  vec3 soffit=vec3(.284,.236,.186)*(1.-uNight*.68);
  exterior=mix(exterior,mix(soffit,exterior,.39),hood);
  strength*=1.-.41*setback;
  if(!atrium)interior*=1.-.16*setback;
  vec3 emission=insideLight*vec3(1.01,.707,.399);
  float incident=atrium?.792+.178*shade:.72+.42*shade;
  vec3 transmitted=interior*incident*(1.-.77*uNight)+uNight*emission;
  float weight=strength+(1.-strength)*fresnel;
  vec3 result=sqrt(mix(transmitted*transmitted,exterior*exterior,weight));
  float spec=pow(sat(dot(reflected,uSun)),326.)*shade;
  return haze(result+vec3(.82,.72,.583)*spec*(1.-uNight),p);
 }
`;
