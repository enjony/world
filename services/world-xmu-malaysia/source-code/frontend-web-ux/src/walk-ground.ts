import { d6, d6Entrance, local, ly3, flags, type Pose } from "./survey";
import { landing, plaza, plazaFinish } from "./plaza";
import { evening } from "./evening";
import { courtPaint, pitchPaint } from "./sports-paint";

// Align the entrance paving to each surveyed dining hall.
function localFrame(base: Pose) {
  const c = Math.cos(base.yaw),
    s = Math.sin(base.yaw);
  return `mat2(${c},${s},${-s},${c})*(uv-vec2(${base.x},${base.z}))`;
}

// The left arrow in panorama 162 consists of pale blocks in the
// existing diagonal bond. The two inspection covers sit flush with it.
const arrowTip = local(d6Entrance, -1.18, 33.4);

const arrowPavers = `
    // Sum and difference follow the two diagonals of the square grid.
    float paleBlock(vec2 t){
      float u=-t.x-t.y,v=abs(t.x-t.y);
      bool head=v<=7.&&(u==v||(v<=5.&&u==v+2.));
      bool stem=u>=0.&&u<=19.&&v<=1.;
      return (head||stem)?1.:0.;
    }
    float arrowCoverage(vec2 block,vec2 span){
      vec2 tile=floor(block)-floor(vec2(${arrowTip.x},${arrowTip.z})/.2);
      // Blend each edge with its immediate neighbour only over a pixel.
      vec2 edge=fract(block)-.5;
      vec2 d=sign(edge);
      vec2 weight=clamp(.5-(.5-abs(edge))/max(span*1.12,vec2(.001)),0.,.5);
      float a=mix(paleBlock(tile),paleBlock(tile+vec2(d.x,0.)),weight.x);
      float b=mix(paleBlock(tile+vec2(0.,d.y)),paleBlock(tile+d),weight.x);
      return mix(a,b,weight.y)*(1.-smoothstep(.72,1.65,max(span.x,span.y)));
    }
`;
const furongDrive = `
      if(dropoff>0.){
        vec2 at=${localFrame(d6Entrance)};
        if(abs(at.x)<2.0&&abs(at.y-33.4)<1.5){
          float white=arrowCoverage(block,span);
          fired*=1.+white*vec3(.075,.52,.895);
        }
        // Two distinct concrete surrounds. The left follows the kerb.
        bool left=at.x<0.;
        vec2 d=at-(left?vec2(-16.84,24.94):vec2(11.69,29.19));
        if(max(abs(d.x),abs(d.y))<.84){
          if(left)d=mat2(.833,-.553,.553,.833)*d;
          float r=length(d),w=max(.001,.108*max(span.x,span.y));
          float edge=max(abs(d.x),abs(d.y));
          vec3 cement=(left?vec3(.644,.339,.273):vec3(.833,.786,.711))*(.97+1.45*sand-.2*runoff);
          cement*=.77+.23*(1.-smoothstep(.48-w,.498+w,edge));
          fired=mix(fired,cement,1.-smoothstep(.50-w,.50+w,edge));
          float lip=1.-smoothstep(w,2.*w+.012,abs(r-.355));
          vec2 hatch=abs(fract(mat2(.8,.6,-.6,.8)*d/.049)-.5);
          float tread=(smoothstep(.36,.427,max(hatch.x,hatch.y))-.43)*(1.-smoothstep(.004,.019,w));
          float metal=.853+(asphalt.b-.48)*.47+lip*.91+tread*.22;
          metal*=.36+.64*smoothstep(.007-w,.014+w,abs(r-.333));
          vec2 key=abs(vec2(abs(d.x)-.261,d.y));
          metal*=.34+.66*smoothstep(-w,w,max(key.x-.019,key.y-.032));
          fired=mix(fired,vec3(.253,.219,.203)*metal,1.-smoothstep(.365-w,.365+w,r));
        }
      }
`;

// The lower quad in the gate panorama is more exposed and straw-coloured
// than the lawns beside the water. Keep the blades and ground continuous
// as the nearest two strips of grass leave the camera's detail range.
// A coarse rotated grass sample preserves tufts at coarse mip levels.
// Flagstones reveal grass in their joints on foot. At the stadium (155)
// the short pile looks lighter across the field. Resolve individual cuts
// near the eye and recover only a faint mowing pattern from the plan.
export const lawnField = `
 float quad(vec2 p){
   return (1.-smoothstep(39.,64.,abs(p.x)))*smoothstep(49.,57.,p.y)*(1.-smoothstep(88.,99.,p.y));
 }
 float flagEdge(vec2 p){
   vec2 q=vec2(abs(abs(p.x)-${flags.x}),p.y-${flags.z.toFixed(1)});
   q.y-=clamp(round(q.y/${flags.pitch}),0.,${flags.rows - 1}.)*${flags.pitch};
   return max(q.x-${flags.interval + flags.width / 2},abs(q.y)-${flags.depth / 2});
 }
 vec3 sunBleach(vec3 turf,vec2 p,float dryness){
   float dry=quad(p)*smoothstep(-.41,1.14,.62*dryness+.383);
   return mix(turf,turf*vec3(1.052,.865,1.036)+vec3(.216,.186,.278),dry);
 }
`;

// The atlas uses the same terrain and projection. Leave these close-up
// materials with the walking scene, along with the grass that grows on it.
export const walkSurface = {
  functions: evening + landing + plaza + lawnField + arrowPavers + pitchPaint + courtPaint,
  sample: `if(uMap<.5){
     vec2 delta=uv-uTileCenter;
     float nearWeight=(1.-smoothstep(13.,20.,length(uv-cameraPosition.xz)))*(1.-smoothstep(38.,42.,max(abs(delta.x),abs(delta.y))));
     c=mix(c,texture2D(uClose,.5+delta*vec2(1.,-1.)/84.).rgb,nearWeight);
    }`,
  finish: `
    // Panorama 162 shows brick on the circular drop-off lane. The campus
    // illustration uses the same dark road symbol as for the ring road.
    float circle=length(uv-vec2(${d6.x.toFixed(5)},${d6.z.toFixed(5)}));
    // Both road colours under the entrance must give full brick coverage.
    float forecourt=smoothstep(.11,.81,road)*(1.-smoothstep(3.08,3.18,abs(circle-32.78)));
    c=mix(c,vec3(.786,.547,.437),forecourt);
    road*=1.-forecourt;
    pink=max(pink,forecourt);
    vec3 floorColor=.818*mix(c,c*vec3(1.072,1.051,.978),.67);
    floorColor*=.43+1.165*stone.b+stain*.12;
    vec2 slab=uv*1.28;
    float joint=max(abs(fract(slab.x)-.5),abs(fract(slab.y)-.5));
    float top=1.-smoothstep(.05,.22,max(fwidth(slab.x),fwidth(slab.y)));
    floorColor*=1.+top*((grain(floor(slab))-.5)*.09-.15*smoothstep(.489,.50,joint));
    vec2 turfCell=abs(fract(uv/.251)-.5);
    float inside=1.-smoothstep(.263,.347,max(turfCell.x,turfCell.y));
    floorColor=mix(floorColor,mix(floorColor*1.31,grass*.79,inside),gridMask*top);
    vec2 paver=uv/vec2(.294,.159);
    paver.x+=mod(floor(paver.y),2.)*.5;
    vec2 seam=abs(fract(paver)-.5);
    float gaps=smoothstep(.43,.494,max(seam.x,seam.y));
    float clarity=1.-smoothstep(.14,.77,length(fwidth(uv)/vec2(.294,.159)));
    vec3 path=c*vec3(.912,.938,.951)*(.35+1.27*rough.b+stain*.22);
    path*=1.+clarity*((grain(floor(paver))-.5)*.167-gaps*.211);
    // Tours 166/174 and 162 show diagonal square clay bricks on the dining
    // walks. The curved kerb follows raisedBorder. D6 faces 135 degrees.
    vec2 terrace=${localFrame(ly3)};
    float offset=terrace.x-5.16;
    float kerb=52.12+.00675*offset*offset-terrace.y;
    float lane=smoothstep(35.,38.,terrace.y)*smoothstep(-.8,.0,kerb)
              *(1.-smoothstep(25.,34.,abs(terrace.x-4.)));
    float dropoff=smoothstep(.0,.72,forecourt)*smoothstep(29.7,29.79,circle);
    float closeUp=1.-smoothstep(24.,44.,length(p-cameraPosition));
    float dining=max(lane,dropoff)*closeUp;
    vec2 block=(circle<40.?uv:mat2(.707107,.707107,-.707107,.707107)*terrace)/.2;
    vec2 span=fwidth(block);
    if(uMap<.5&&pink>0.&&dining>0.){
      // The scan has its own coarse rectangular joints on a six-row grid.
      // Fill just those seams from the fine aggregate already sampled above.
      vec2 scan=abs(fract(uv*(.338*6.))-.5);
      float sand=mix(rough.b,asphalt.b,smoothstep(.436,.483,max(scan.x,scan.y)))-.489;
      float detail=1.-smoothstep(.11,.50,max(span.x,span.y));
      float variation=(grain(floor(block))-.5)*detail;
      // Filter both sides of each joint. Unresolved axes approach average
      // coverage without suppressing lines along the other direction.
      vec2 edge=abs(fract(block+.5)-.5);
      float lip=1.-smoothstep(.022,.091,max(edge.x,edge.y));
      float width=max(.009,.025+detail*(lip*.021-.055*sand+.009*variation));
      vec2 band=sqrt(vec2(.00088)+span*span*1.27);
      vec2 joint=smoothstep(-band,band,width-edge)-smoothstep(-band,band,-width-edge);
      joint=mix(joint,vec2(.050),smoothstep(vec2(.29),vec2(.67),span));
      float groove=joint.x+joint.y-joint.x*joint.y;
      float dust=.44*dt+.56*noise(uv*1.07)+.33*stain+.155*variation+.95*sand;
      float wear=smoothstep(.38,.86,dust);
      float rim=1.-smoothstep(.027,.097,min(edge.x,edge.y));
      float runoff=1.-smoothstep(.05,.69,dropoff>0.?circle-29.65:kerb-.22);
      vec3 fired=c*vec3(.942,.927,.885)*(.974+1.075*sand+stain*.19);
      fired*=1.+.135*variation-(.428-.11*wear)*groove+(.042+.078*wear)*rim*detail;
      fired*=1.+vec3(.096,.172,.218)*wear-runoff*(.261-.135*wear);
      ${furongDrive}
      path=mix(path,fired,dining);
    }
    // Resolve the kerb slots already dashed at .084 + .24 m in the plan.
    // Integrate the border slope from x = -22 m to within 1 mm per run.
    float pixel=.2*max(span.x,span.y);
    if(uMap<.5&&closeUp>0.&&abs(kerb)<.30&&abs(terrace.x-6.)<28.&&pixel<.065){
      float slope=.0135*offset,sq=slope*slope;
      float across=kerb*inversesqrt(1.+sq);
      float station=offset*(1.+sq*(1./6.-sq/40.))+27.71429-across*slope;
      float split=abs(mod(station+.162,.324)-.162);
      float slot=length(vec2(split,max(0.,abs(across)-.04)));
      float w=max(.003,pixel*1.06);
      float hole=1.-smoothstep(.022-w,.022+w,slot);
      float seamLine=(1.-smoothstep(.0,.006+w,split))*.006/(.006+w);
      float wet=smoothstep(.21,.79,noise(uv*4.67)+1.9*(asphalt.b-.48)+1.74*(rough.b-.49));
      float slabTone=grain(vec2(floor(station/.324),.42))-.5;
      float side=abs(across);
      float crack=1.-smoothstep(.0,.011+.046*wet+w,abs(side-.18));
      vec3 channel=mix(vec3(.531,.508,.476),vec3(.771,.757,.691),smoothstep(.17,.19,side));
      channel*=1.+1.05*(asphalt.b-.48)+.134*slabTone-.163*wet-max(hole*.88,seamLine*.54);
      channel*=1.-crack*(vec3(.35)+wet*vec3(.32,.257,.423));
      floorColor=mix(floorColor,channel,closeUp*(1.-smoothstep(.214,.276,side))*(1.-smoothstep(.023,.065,pixel)));
    }
    // The map uses a strong blue for roads. On foot see the nearly
    // neutral aggregate and paint of the entrance apron in panorama 0.
    // Paint follows the road relief instead of inheriting paving joints.
    float whiteMark=smoothstep(.861,.914,min(c.r,c.g))*smoothstep(.762,.854,c.b);
    float yellowMark=smoothstep(.853,.93,c.r)*smoothstep(.728,.82,c.g)
                    *(1.-smoothstep(.57,.67,c.b));
    float marking=max(whiteMark,yellowMark);
    road=max(road,marking);
    vec2 coarseUV=mat2(.109,-.057,.057,.109)*uv;
    float coarse=texture2D(uTarmac,coarseUV).b-.483;
    float grit=asphalt.b-.483;
    float wear=.43*stain+.117*(dt-.5)+.752*coarse;
    vec3 binder=mix(vec3(.341,.343,.353),c,.176)+.37*(min(c.g,.39)-.343);
    vec3 tar=binder*(1.+1.49*grit+wear);
    float faded=smoothstep(.039,.227,-grit-.54*coarse+stain*.22);
    vec3 stripe=mix(vec3(.888,.877,.831),vec3(.941,.806,.396),yellowMark);
    tar=mix(tar,stripe*(.981+.97*grit+.32*wear),marking*(1.-.46*faded));
    vec3 shortCut=texture2D(uGrass,mat2(.805,-.593,.593,.805)*uv*.87).rgb;
    float dry=clamp(.31+stain+noise(uv*.73)*.42,0.,1.);
    vec3 turf=mix(grass,shortCut,.17+.41*dry)*(.63+c.g*.48)*(1.+stain*.63);
    turf+=.67*(shortCut-vec3(dot(shortCut,vec3(.25,.7,.05))))*vec3(.26,.15,.13);
    turf=mix(turf,turf*vec3(1.21,1.02,1.16),.64*dry*dry);
    turf*=mix(vec3(.815,.91,.82),vec3(1.2,1.05,1.014),smoothstep(.18,.78,grainB));
    vec3 tufts=texture2D(uGrass,mat2(.060,-.047,.047,.060)*uv).rgb;
    float tussock=tufts.g-.534;
    float dryness=.32*(dt-.5)+.48*(noise(uv*1.76)-.5)+1.3*tussock;
    float ledge=flagEdge(uv);
    if(uStones>.5&&ledge<.2&&uv.y>53.58){
      green=1.; turf*= (.63+.467*.48)/(.63+c.g*.48);
      float scuff=1.-smoothstep(.0,.047+.052*noise(uv*9.4),ledge);
      turf*=mix(vec3(1.),vec3(.861,.739,.791),scuff);
    }
    turf=sunBleach(turf,uv,dryness)*(1.+.49*tussock+.33*(grass.g-.534));
    vec3 base=(.32+.68*contact)*mix(mix(mix(floorColor,path,pink),tar,road),turf,green);
    n=relief(n,mix(mix(stone,rough,pink),asphalt,road),.46*(1.-green));
    mat2 screen=mat2(dFdx(uv),dFdy(uv));
    ${plazaFinish}
    if(sportsGround(uv)){
      vec2 centre,bounds,span;
      bool hoops;
      if(uv.y< -8.&&courtAt(uv,screen,centre,span,bounds,hoops)){
        float grit=(asphalt.b-.5)+.68*(stone.b-.5);
        float scuff=.56*(noise(uv*1.23)-.5)+.34*(noise(uv*3.58)-.5)+.29*(dt-.5);
        scuff+=top*(.21*(noise(uv*11.5)-.5)+grit);
        base=courtFinish(centre,span,bounds,hoops,scuff,stain);
        base*=(.32+.68*contact)*(1.+.32*grit+.47*stain+.18*scuff);
        n=relief(normalize(vNormal),asphalt,.55);
        green=0.;
      }
      if(uv.y> -9.){
        vec2 point=pitchFrame(uv);
        vec2 q=trackFrame(point);
        vec2 curve=trackTurn(q);
        float radius=length(curve);
        bool sprint=q.y>32.1&&q.y<39.98&&abs(q.x)<64.85;
        bool apron=q.y>39.4&&q.y<51.4&&abs(q.x+2.5)<35.2&&c.r-c.g>.17;
        if(radius<39.86||sprint||apron){
          mat2 pitchPixel=toPitch*screen;
          mat2 trackPixel=toTrack*pitchPixel;
          vec2 footprint=abs(trackPixel[0])+abs(trackPixel[1]);
          float across=radialSpan(curve,footprint);
          float field=extent(radius-pitchRadius,across);
          float lane=runningLines(radius,across,.075);
          if(q.y>31.9&&abs(q.x)<64.85)lane=max(lane,runningLines(q.y,footprint.y,.075));
          vec3 granules=vec3(.555,.213,.183)*(1.+.86*(asphalt.b-.5)+.67*stain+.13*(dt-.5));
          vec3 paint=vec3(.787,.762,.712)*(1.+.73*(asphalt.b-.5)+.12*stain);
          vec3 coat=mix(granules,paint,lane);
          if(field>0.){
            float line=football(point,abs(pitchPixel[0])+abs(pitchPixel[1]));
            float strip=abs(mod(q.x+2.372,4.744)-2.372);
            float blade=mix(.533,.714,chalk(strip,2.372,footprint.x));
            vec3 night=turf*vec3(.693,.77,1.11)*(.764+.345*blade)*(.63+.48*blade)/(.63+.48*c.g);
            vec3 ray=p-cameraPosition;
            float fine=1.-smoothstep(2.5,10.,length(ray));
            float fleck=(shortCut.g-.534)+.63*(grass.g-.534);
            vec3 chalkTint=fieldChalk*(.976+.149*stain+(.37+.57*fine)*fleck);
            float v=abs(normalize(ray).y);
            float nap=1.096-v*(.306+.139*fine)+.17*(blade-.62)+.42*stain+.4*tussock;
            vec3 roll=mix(grass,shortCut,.78)*vec3(.676,.77,1.);
            vec3 cut=mix(roll*max(.16,nap+4.*fine*v*v*v*(shortCut.g-.534)),night,uNight);
            coat=mix(coat,mix(cut,chalkTint,line),field);
          }
          base=coat*(.32+.68*contact)*(1.+.19*(rough.b-.5));
          n=relief(normalize(vNormal),asphalt,mix(.57,.24,field));
          green=field;
        }
      }
    }
    float tram=1.-smoothstep(0.,6.,abs(p.y+1.12));
    float ao=1.-.17*tram*green*step(p.y,-.3);
    vec3 rgb=finishLight(base,p,n,ao,sunlit,.088*(1.-green),0.);
    if(uLayer==0||uLayer==5||uLayer==7){
      // The far edge of the finite terrain must disappear into the same
      // air as the sky, including in a flight looking towards a corner.
      vec3 ray=p-cameraPosition;
      if(uNight>.001){
        vec3 lamps=nightLight(p,n,normalize(-ray),base,false);
        lamps+=base*base*vec3(.655,.428,.214)*lighting.g*(1.-region)*max(.0,n.y);
        vec3 flux=lamps*uNight*exp(-.0021*length(ray));
        rgb=sqrt(rgb*rgb+flux/(1.+flux));
      }
      // In the extended world the visitor can stand a kilometre from
      // campus. Fade by sight distance to meet the lowlands shader.
      float horizon=uSepang>.5?smoothstep(1390.,2300.,length(ray))
        :smoothstep(475.,945.,max(abs(p.x+45.),abs(p.z+132.)));
      if(horizon>.001)rgb=mix(rgb,skyColor(normalize(ray)),horizon);
    }
    gl_FragColor=vec4(rgb,1.);
`,
};
