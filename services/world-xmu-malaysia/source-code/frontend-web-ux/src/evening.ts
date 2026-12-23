import { bridge, bridgeLength, bridgeWidth, island } from "./landform";
import { type Pose, gate, checkpoint, nameStone, rise, library, blocks } from "./survey";

function frame(base: Pose) {
  const c = Math.cos(base.yaw),
    s = Math.sin(base.yaw);
  return `mat2(${c},${s},${-s},${c})*(p.xz-vec2(${base.x},${base.z}))`;
}

// The four galleries are splayed out around the hall. Use the same
// local coordinates as the solids, including the two end elevations.
const wingFrames = blocks.map(
  ({ base, width, d }) => `vec4(abs(${frame(base)}),${width * 0.5},${d * 0.5})`,
);

// Wall washers in the academic court. Only the architectural material
// receives this term, so it also appears in the true lake reflection.
// The metal ridges and reveals take the light independently of the tiles.
export const academicLighting = `
 vec3 academicLamps(vec3 p,vec3 n,vec3 albedo,int kind){
  if(p.y<.35||p.z< -66.||p.z>32.||abs(p.x)>170.)return vec3(0.);
  bool hall=abs(p.x)<36.;
  vec4 frame=hall?vec4(abs(p.xz-vec2(${library.x.toFixed(1)},${library.z})),33.3,30.9):
   p.x< -106.?${wingFrames[0]}:p.x<0.?${wingFrames[1]}:p.x<106.?${wingFrames[2]}:${wingFrames[3]};
  vec2 extra=frame.xy-frame.zw;
  bool side=extra.x>extra.y;
  float edge=max(extra.x,extra.y);
  if(edge>2.7)return vec3(0.);
  float station=side?frame.y:frame.x;
  float halfSpan=side?frame.w:frame.z;
  // The rhythm of the bays is different on the hall's side walls.
  float start=hall?4.81:2.27;
  float last=hall?halfSpan-5.62:halfSpan*.582;
  float count=hall&&side?4.:5.;
  float pitch=(last-start)/count;
  float at=clamp(floor((station-start)/pitch+.5),0.,count);
  float gap=abs(station-start-at*pitch);
  float y=p.y;
  float lip=hall?39.54:25.55;
  float sill=hall?9.55:5.19;
  float recess=smoothstep(-1.36,.16,edge);
  float wall=1.-smoothstep(.3,.85,abs(n.y));
  float shaft=1./(1.+gap*gap*2.45);
  float area=smoothstep(sill-1.,sill+.45,y)*(1.-smoothstep(lip-.1,lip+1.,y));
  float upward=1./(1.+.082*max(0.,y-sill));
  float downward=1./(1.+.126*max(0.,lip-y));
  float beam=shaft*(3.4*upward+1.56*downward)*recess*area*wall;
  float row=.22+.78*shaft;
  float pool=exp(-1.15*abs(y-lip))*(.35+2.67*row);
  float facing=mix(.29,1.,wall);
  vec3 amber=vec3(1.,.558,.258);
  vec3 blue=vec3(.017,.049,1.);
  vec3 light=amber*albedo*(beam+recess*area*.16+pool*facing);
  if(hall){
   // Blue light runs under the lower lantern, with a much warmer
   // light inside the ridge and around the upper eaves.
   float belt=smoothstep(39.87,40.6,y)*(1.-smoothstep(44.5,45.53,y));
   float high=exp(-1.1*abs(y-49.68))*2.2+exp(-.89*abs(y-60.03))*4.;
   light+=blue*(.5+albedo)*belt*2.32+amber*albedo*high;
  }else{
   // Recessed spots along the cornice wash the two tall gable ends.
   float gable=smoothstep(25.8,27.4,y)*(1.-smoothstep(35.,36.56,y))*wall*recess;
   float slope=36.56-10.75*station/(halfSpan*.682);
   float rake=1.-smoothstep(.27,.92,abs(y-slope));
   light+=amber*albedo*gable*(.31+3.1*rake+.74*shaft);
   light+=blue*5.6*shaft*exp(-2.8*abs(y-24.97))*recess;
  }
  return light*(kind==3?.34:kind==5?.5:1.);
 }
`;

// Inverse square falloff with a finite radius at each inset lamp. Only the
// two adjacent fittings in the near rail affect a deck fragment appreciably.
export const evening = `
 vec3 nightLight(vec3 p,vec3 n,vec3 view,vec3 base,bool timber){
  vec3 glow=vec3(0.);
  vec3 warm=vec3(1.,.546,.224);
  // Four inset lamps beneath each gatehouse canopy. Use the nearest
  // fitting and its mirrored partner on the other side of the walkway.
  if(p.z>104.&&p.z<144.&&abs(p.x)<28.&&p.y<.89){
    vec3 q=vec3(abs(p.x)-${checkpoint.house},p.y+${rise},p.z-${gate.z});
    vec3 normal=vec3(sign(p.x)*n.x,n.y,n.z);
    vec3 lamp=vec3(sign(q.x)*3.37,3.91,sign(q.z)*1.88);
    vec3 toLight=lamp-q;
    float r2=dot(toLight,toLight);
    float irradiance=(.16+.84*max(0.,dot(normal,normalize(toLight))))/(.74+r2);
    float pool=1.-smoothstep(9.,43.,r2);
    glow+=base*warm*irradiance*pool*3.2;
    vec3 signLamp=vec3(abs(p.x)-2.14,q.y-.4,p.z-${nameStone.z + 1.35});
    glow+=base*warm*(.67/(.54+dot(signLamp,signLamp)));
  }
  vec2 deck=${frame(bridge)};
  if(abs(deck.x)<20.4&&abs(deck.y)<2.9&&p.y>-.34){
   float pitch=${bridgeLength / 14};
   float u=clamp(deck.x/pitch,-7.,6.);
   float row=clamp(floor(u),-7.,5.);
   float c=${Math.cos(bridge.yaw)},s=${Math.sin(bridge.yaw)};
   bool boards=timber&&n.y>.85;
   float lens=${(0.93 * bridgeWidth) / 2};
   float crossDeck=lens-abs(deck.y);
   for(int i=0;i<2;i++){
    float x=(row+float(i))*pitch;
    float height=.08+1.48*cos(3.14159265*x/${bridgeLength})+.106;
    vec2 planar=mat2(c,-s,s,c)*vec2(x-deck.x,sign(deck.y)*lens-deck.y);
    vec3 l=vec3(planar.x,height-p.y,planar.y);
    float d2=dot(l,l);
    l*=inversesqrt(d2+.00001);
    float nl=max(dot(n,l),0.);
    vec3 halfway=normalize(view+l);
    float glint=pow(sat(dot(n,halfway)),37.);
    if(boards){
     // The narrow, hooded shoes throw a beam across the planks. Sum
     // both ends so the wash is continuous at the crown of the bridge.
     float beam=0.;
     for(int j=0;j<2;j++){
      float reach=abs(crossDeck-2.*lens*float(j));
      float angle=(x-deck.x)/(.052+.093*reach);
      beam+=exp2(-angle*angle)/(.21+reach*reach);
     }
     // The clear coat stretches reflections along the timber grain.
     // Only the upper surface of the deck receives the grazing glint.
     float slope=dot(halfway-n*dot(n,halfway),vec3(s,0.,c));
     float gloss=glint*exp2(-54.*slope*slope);
     glow+=warm*(base*(.06+.48*nl)+1.11*gloss)/(.14+d2);
     glow+=warm*base*beam*1.34*smoothstep(-.025,.08,crossDeck);
    }else{
     glow+=warm*(base*(.26+1.35*nl)+glint*1.45)/(.111+d2);
    }
   }
  }
  // The arched stage is lit from the two spring lines.
  vec2 stage=${frame(island)};
  // Blend out across the circular apron before reaching the lawn.
  float radius=length(stage);
  if(radius<19.){
    float pool=1.-smoothstep(12.,19.,radius);
    vec3 delta=vec3(abs(stage.x)-11.4,p.y-.5,stage.y*.31);
    glow+=pool*warm*base*(4.6/(3.1+dot(delta,delta))+.093*max(0.,-n.y));
  }
  // Warm pools below the arcades also fall onto the paving.
  if(p.y>-.5&&p.z>-65.&&p.z<33.&&abs(p.x)<169.){
   vec2 xy=abs(p.xz-vec2(0.,-30.9));
   float hall=1.-smoothstep(33.5,35.6,max(xy.x,xy.y));
   float wash=.59*exp(-.47*abs(p.y-mix(5.73,9.43,hall)));
   float foot=exp(-.166*abs(p.y-1.))*smoothstep(-2.,.52,p.y);
   float band=.8+.2*cos(1.42*(abs(n.z)>abs(n.x)?p.x:p.z));
   glow+=base*warm*(1.03*wash+.22*foot)*band;
   if(abs(p.x)<12.&&abs(p.z)<8.)glow+=base*warm*(.44*exp(-.23*abs(p.y-11.4))+.084);
  }
  return glow;
 }
`;
