import { pitch, pitchChart } from "./athletics";
import { flags } from "./survey";

// The chart shows longitudinal slate bands on both pale courts, with a
// wider center bay at A3. The inlays lean about two degrees in the local
// frame. The twin flagstone rows angle back toward the memorial.
// Use their measured chart spacing and the actual stone pitch, averaging
// the joints below a pixel. The brick edging follows the palm terrace.
// Only the illustrated map uses this finish. The paving canvas still
// defines the walk materials and the planting mask.
const entranceFinish = `
     vec2 span=fwidth(uv);
     float x=abs(uv.x),z=uv.y;
     if(x<19.1&&z>2.&&z<114.6){
       float lightingFactor=(.91+.09*sunlit)*(.97+.03*contact)*(1.+.12*(stone.b-.49));
       vec3 pale=vec3(.812,.814,.855),slate=vec3(.38,.43,.531);
       bool hall=z<42.3&&(z<25.||x<9.76);
       bool apron=z>=93.1&&abs(uv.x-1.05)<9.81;
       if(hall||apron){
         float a=abs(uv.x-(hall?.64+.033*z:1.38+.033*(z-100.)));
         float gap=hall?2.28:1.97;
         float d=a-(hall?2.89:.98);
         float stripe=abs(d-gap*clamp(round(d/gap),0.,hall?7.:2.));
         float crossBand=hall?abs(abs(z-24.38)-3.98):abs(abs(z-110.5)-3.6);
         if(apron)crossBand=min(crossBand,abs(z-110.5)-.23);
         vec2 ink=clamp(.5+(vec2(.144,.17)-vec2(stripe,crossBand))/span,vec2(0.),min(vec2(1.),.34/span));
         vec3 bed=mix(pale*(apron?1.096:1.),slate,max(ink.x,ink.y));
         mapped=mix(mapped,bed*lightingFactor,.94*(1.-green));
       }
       if(x<14.&&z>=53.25&&z<93.1){
         float lane=abs(uv.x-(1.77-.022*(z-61.)));
         float edge=abs(lane-7.96)-1.57;
         float joints=1.-smoothstep(.35,.67,span.y);
         float row=abs(mod(z-${flags.z.toFixed(1)}+${flags.pitch / 2},${flags.pitch})-${flags.pitch / 2});
         float top=mix(.78,sat(.5+(${flags.depth / 2}-row)/span.y),joints)*sat(.5-edge/span.x);
         vec3 lawn=vec3(.345,.57,.041)*(.7+.55*grass.g+.2*stain);
         vec3 pathColor=mix(lawn,pale*1.12,top);
         if(z<55.||z>91.28)pathColor=mix(pathColor,slate,sat(.5+(9.8-lane)/span.x));
         mapped=mix(mapped,pathColor*lightingFactor,1.-smoothstep(11.3,14.,x));
       }
     }
     if(x>=19.1&&x<134.){
       float r=z-.00139*x*x-.007*uv.x;
       if(r>1.&&r<32.){
         // The ground plan already carries the brick edging. Use the
         // blended pigment so granite links still cross the full width.
         float clay=smoothstep(.065,.15,mapped.r-mapped.g);
         mapped=mix(mapped,vec3(.758,.58,.557)*(.94+.06*sunlit+.12*stain),.62*clay);
       }
     }
`;

// Above the static plan's resolution, draw the surveyed strokes
// using the ground footprint of one screen pixel. The chart shows
// both axes and a 3.14 m circle. The walk uses a 9.15 m circle.
const { lane, line, touch, stripe, circle, spot } = pitchChart;
export const mapSurface = {
  functions: `
 vec4 mapSport(vec2 uv,mat2 screen,bool white){
   vec2 centre,span,limits;
   bool hoops;
   if(uv.y< -8.&&courtAt(uv,screen,centre,span,limits,hoops)){
     CourtLines lines=courtLines(centre,span,limits,hoops,hoops?.09:.125,.125);
     vec3 apron=white?vec3(.535,.593,.597):vec3(.153,.224,.447);
     vec3 finish=white?vec3(.637,.702,.683):vec3(.251,.49,.447);
     float key=hoops?max(lines.key,extent(length(centre)-1.51,radialSpan(centre,span))):0.;
     vec3 play=mix(apron,finish,lines.area*(1.-key));
     return vec4(mix(play,white?vec3(.97):vec3(.843,.851,.82),lines.ink),1.);
   }
   vec2 q=trackFrame(pitchFrame(uv));
   mat2 pixel=toTrack*toPitch*screen;
   span=abs(pixel[0])+abs(pixel[1]);
   vec2 curve=trackTurn(q);
   float radius=length(curve);
   float across=radialSpan(curve,span);
   float sprint=extent(abs(q.x)-64.85,span.x)*extent(abs(q.y-36.04)-3.94,span.y);
   float cover=max(extent(radius-39.86,across),sprint);
   if(cover<=0.)return vec4(0.);
   float lanes=mix(runningLines(radius,across,${lane}),runningLines(q.y,span.y,${lane}),sprint);
   vec3 track=white?vec3(.791,.739,.676):vec3(.784,.388,.369);
   vec3 colour=mix(track,vec3(1.,.933,.898),lanes);
   float grass=extent(radius-pitchRadius,across)*extent(abs(q.x)-${pitch.half + touch / 2},span.x);
   if(grass>0.){
     const float band=${stripe};
     float stripe=chalk(abs(mod(q.x+band,2.*band)-band),band,span.x);
     vec3 lawn=white?mix(vec3(.686,.745,.71),vec3(.721,.781,.736),stripe):
                     mix(vec3(.298,.533,.204),vec3(.42,.714,.294),stripe);
     const float width=${line};
     float ink=pitchLines(q,span,width,${touch},${circle},${spot});
     ink=max(ink,max(chalk(q.x,width,span.x),chalk(q.y,width,span.y)));
     colour=mix(colour,mix(lawn,white?vec3(.984):vec3(.945),ink),grass);
   }
   return vec4(colour,cover);
 }
`,
  sample: `
    vec4 sports=vec4(0.);
    if(uMap>.5&&uLayer==0){
      mat2 screen=mat2(dFdx(uv),dFdy(uv));
      vec2 size=vec2(textureSize(uPlan,0));
      float stepSize=min(length(dFdx(st)*size),length(dFdy(st)*size));
      // Whitebox classifies grass by hue. Even before magnification this
      // can turn an entire line green. Blend in as it becomes resolvable.
      float strength=uWhite>.5?1.-smoothstep(.43,1.32,max(length(screen[0]),length(screen[1]))):
                               1.-smoothstep(.55,.97,stepSize);
      if(strength>0.&&sportsGround(uv)){
        sports=mapSport(uv,screen,uWhite>.5);
        sports.a*=strength;
      }
    }`,
  white: "card=mix(card,sports.rgb,sports.a);",
  finish: `
     if(sports.a>0.){
       float lightOnField=(.79+.21*sunlit)*(.51+.49*contact);
       mapped=mix(mapped,sports.rgb*lightOnField*(1.+.24*stain+.27*(grass.g-.5)),sports.a);
     }
     ${entranceFinish}`,
};
