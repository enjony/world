import { pitch } from "./athletics";

// The tour (155) shows a full-size centre circle and corner arcs on the
// pitch. Use these narrower lines for the grass blades and ground together.
export const pitchPaint = `
 const vec3 fieldChalk=vec3(.663,.659,.734);
 float football(vec2 point,vec2 span){
   const float end=${pitch.half},side=${pitch.side},line=.105;
   vec2 v=abs(point);
   float ink=pitchLines(point,span,line,.115,9.15,.105);
   ink=max(ink,extent(length(point)-.11,max(span.x,span.y)));
   vec2 corner=v-vec2(end,side);
   float turn=length(corner);
   ink=max(ink,chalk(turn-1.,line,radialSpan(corner,span))*extent(corner.x,span.x)*extent(corner.y,span.y));
   return ink;
 }
`;

// Tour 150 shows green at centre, dark paint behind each basket and
// patches of exposed concrete in the free throw lanes.
export const courtPaint = `
 vec3 courtFinish(vec2 point,vec2 span,vec2 limits,bool hoops,float scuff,float stain){
   CourtLines lines=courtLines(point,span,limits,hoops,.056,.056);
   float wear=.095,paint=0.;
   if(hoops){
     paint=1.-smoothstep(-1.65,1.64,lines.arc+scuff);
     float post=1.-smoothstep(-.51,1.43,lines.post+scuff);
     wear+=.245*paint+.596*post;
   }
   vec3 base=mix(vec3(.25,.238,.287),vec3(.349,.386,.372),lines.area*(1.-paint));
   float abrasion=smoothstep(.17,1.12,wear+.79*scuff+.39*stain)*(.76+.21*lines.key);
   base=mix(base,vec3(.692,.63,.658),abrasion);
   return mix(base,vec3(.927,.91,.87),lines.ink*(1.-.65*abrasion));
 }
`;
