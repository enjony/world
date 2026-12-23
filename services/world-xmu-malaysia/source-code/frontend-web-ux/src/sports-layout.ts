import { courts } from "./districts";
import { basket, pitch, pitchChart, track } from "./athletics";

function turn(yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return `mat2(${c},${s},${-s},${c})`;
}

// Invert the canvas transform so the shader can evaluate positions and
// pixel footprints in the same frame as the illustrated plan.
const [a, b, c, d, tx, tz] = pitchChart.transform;
const determinant = a * d - b * c;

// A narrow stripe is the overlap of the projected pixel and a strip of
// paint, in metres. Clamp the maximum coverage when the whole stripe is
// thinner than a pixel. Measure the footprint before folding either axis.
// The illustrated plan uses a slight shear for both the pitch and track.
// On foot the goal lines are square to the goals. Only the track is sheared.
export const pitchLayout = `
 const mat2 toPitch=${turn(track.yaw)};
 const mat2 toTrack=mat2(${d},${-b},${-c},${a})/${determinant};
 const float pitchRadius=31.9;
 bool sportsGround(vec2 p){
   return p.x>207.&&p.x<355.&&p.y> -84.&&p.y<165.;
 }
 vec2 pitchFrame(vec2 uv){
   return toPitch*(uv-vec2(${track.x},${track.z}));
 }
 vec2 trackTurn(vec2 q){
   return vec2(max(0.,abs(q.x)-36.2),q.y);
 }
 vec2 trackFrame(vec2 point){
   return toTrack*(point-vec2(${tx},${tz}));
 }
 float chalk(float d,float width,float span){
   span=max(.007,1.11*span);
   return clamp(.5+(.5*width-abs(d))/span,0.,min(1.,width/span));
 }
 float extent(float d,float span){
   return clamp(.5-d/max(.004,span),0.,1.);
 }
 float rectangleLine(vec2 d,vec2 span,float width){
   return max(chalk(d.x,width,span.x)*extent(d.y-.5*width,span.y),
              chalk(d.y,width,span.y)*extent(d.x-.5*width,span.x));
 }
 float runningLines(float r,float span,float width){
   float nearest=32.1+1.01*clamp(round((r-32.1)/1.01),0.,7.);
   return chalk(r-nearest,width,span);
 }

 float radialSpan(vec2 v,vec2 span){
   return dot(abs(v),span)/max(.001,length(v));
 }
 float pitchLines(vec2 point,vec2 span,float line,float rim,float centre,float penalty){
   const float end=${pitch.half},side=${pitch.side},box=${pitch.box};
   vec2 v=abs(point);
   float r=length(point);
   float ink=rectangleLine(v-vec2(end,side),span,rim);
   ink=max(ink,chalk(point.x,line,span.x)*extent(v.y-side,span.y));
   ink=max(ink,chalk(r-centre,line,radialSpan(point,span)));

   float area=rectangleLine(vec2(box-v.x,v.y-17.22),span,line);
   area=max(area,rectangleLine(vec2(${pitch.goalArea}-v.x,v.y-7.91),span,line));
   ink=max(ink,area*extent(v.x-end,span.x));
   float spot=length(v-vec2(box+4.4,0.));
   float d=radialSpan(v-vec2(box+4.4,0.),span);
   ink=max(ink,extent(spot-penalty,d));
   ink=max(ink,chalk(spot-7.5,line,d)*extent(v.x-box,span.x));
   return ink;
 }
`;

// Use the view footprint before folding by the court spacing. Key
// placement follows the nearest hoop in each set of three courts.
export const courtLayout = `
 bool courtAt(vec2 uv,mat2 screen,out vec2 point,out vec2 span,out vec2 limits,out bool hoops){
   vec2 p;
   mat2 turn;
   ${courts
     .map((f) => {
       return `
   turn=${turn(f.yaw)};
   p=turn*(uv-vec2(${f.x},${f.z}));
   if(all(lessThan(abs(p),vec2(${f.width / 2},${f.depth / 2})))){
     p.x-=round(p.x/${f.spacing})*${f.spacing};
     point=p;
     span=abs(turn*screen[0])+abs(turn*screen[1]);
     limits=vec2(${f.laneWidth / 2},${f.laneDepth / 2});
     hoops=${f.basketball};
     return true;
   }`;
     })
     .join("")}
   return false;
 }

 struct CourtLines {
   float area,ink,key,arc,post;
 };
 CourtLines courtLines(vec2 point,vec2 span,vec2 limits,bool hoops,float width,float edge){
   vec2 a=abs(point),d=a-limits;
   float rim=rectangleLine(d,span,edge);
   float play=extent(d.x,span.x)*extent(d.y,span.y);
   float line=chalk(point.y,edge,span.y)*extent(d.x,span.x);
   float key=0.,arc=0.,post=0.;
   if(hoops){
     float circle=length(a)-1.51;
     float dr=radialSpan(a,span);
     line=max(line*extent(-circle,dr),chalk(circle,width,dr));
     float hoop=limits.y-${basket.rim - basket.baseline};
     float radius=limits.x*.868;
     vec2 basketDelta=vec2(a.x,min(a.y-hoop,0.));
     arc=length(basketDelta)-radius;
     line=max(line,chalk(arc,width,radialSpan(basketDelta,span)));
     vec2 stripe=vec2(a.x,a.y-(limits.y-5.18));
     vec2 lane=vec2(a.x-1.74,-stripe.y);
     float foul=chalk(length(stripe)-1.47,width,radialSpan(stripe,span));
     line=max(line,max(rectangleLine(lane,span,width),foul));
     key=extent(lane.x,span.x)*extent(lane.y,span.y);
     post=max(lane.x,lane.y);
   }else{
     // Doubles sidelines and centre service line on the net courts.
     float singles=a.x-.748*limits.x;
     float service=a.y-.546*limits.y;
     line=max(line,chalk(singles,width,span.x));
     line=max(line,chalk(service,width,span.y)*extent(singles,span.x));
     line=max(line,chalk(point.x,width,span.x)*extent(service,span.y));
   }
   return CourtLines(play,max(rim,line*play),key,arc,post);
 }
`;
