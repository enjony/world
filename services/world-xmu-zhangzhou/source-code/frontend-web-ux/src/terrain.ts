import { athleticGround, borders } from "./borders";
import type { Plant } from "./plantings";
import * as T from "three";
import { water } from "./water";
import { type Light } from "./daylight";
import { terrainIndices, across, down, height, width, resolution, Land, xMin, zMin } from "./land";

export function terrain(land: Land, uniforms: Light, small: boolean, trees: readonly Plant[]) {
  const { map: edges, patches } = borders(land, trees);
  const site = new T.DataTexture(land.data, width, height, T.RedFormat);
  site.magFilter = T.NearestFilter;
  site.minFilter = T.NearestFilter;
  site.needsUpdate = true;
  const plane = new T.PlaneGeometry(width * resolution, height * resolution, across, down);
  plane.rotateX(-Math.PI / 2);
  plane.translate(xMin + (width * resolution) / 2, 0, zMin + (height * resolution) / 2);
  const pos = plane.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, land.heights[i]!);
  plane.computeVertexNormals();
  plane.setIndex(terrainIndices(land.heights));
  const mat = new T.MeshStandardMaterial({ roughness: 0.84 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { site: { value: site }, edges: { value: edges } });
    shader.vertexShader =
      "varying vec3 turf;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
  #include <begin_vertex>
  turf=position;
  `,
      );
    shader.fragmentShader =
      `
   varying vec3 turf;
   uniform sampler2D site;
   uniform sampler2D edges;
   uniform sampler2D meadow;
   uniform sampler2D paving;
   uniform sampler2D asphalt;
   uniform sampler2D slate;
   uniform float mapMode;
   uniform float inspectLayer;
   float trace(float v, float width){
    float dx=max(fwidth(v),.001);
    return (1.-smoothstep(0.,width+dx,abs(v)))*(1.-smoothstep(width,20.*width,dx));
   }
   float interval(float v,float d,float w){return trace(mod(v+d*.5,d)-d*.5,w);}
   ${athleticGround}
   vec3 pavingColor(vec2 p){
     float u=texture2D(paving,p*vec2(.265,.265)).r;
     float grain=texture2D(slate,p*.564).r;
     float light=texture2D(asphalt,p/18.).r;
     float energy=.63*u+.41*grain+.25*light+.328;
     vec2 offset=p+vec2(.47*mod(floor(p.y/.61),2.),.0);
     vec2 cell=floor(offset/vec2(1.08,.61));
     float stone=fract(sin(dot(cell,vec2(1.46,5.73)))*437.22);
     float close=1.-smoothstep(.2,.96,length(fwidth(p)));
     float joint=max(interval(offset.x,1.08,.005),interval(p.y,.61,.005));
     vec3 hue=vec3(.443,.401,.36)*(1.+(.16*stone-.08)*close-.34*joint);
     energy*=.82+.32*light+.17*(grain-.37);
     if(abs(p.x)<45. && p.y<169. && p.y>0.){
       vec2 cell=mod(p+4.,8.)-4.;
       float band=max(trace(cell.x,.27),trace(cell.y,.26));
       float edge=max(trace(abs(cell.x)-.405,.027),trace(abs(cell.y)-.405,.027));
       float border=trace(abs(p.x)-22.,1.1);
       float joint=max(interval(p.x,1.,.003),interval(p.y,1.,.003));
       hue=mix(vec3(.614,.587,.548),vec3(.21,.193,.175),max(max(.52*band,.78*edge),.83*border));
       hue*=1.+.045*(stone-.5)*close-.31*joint;
       if(p.y>151.)hue=mix(hue,vec3(.42,.379,.337),.36);
     }
     return hue*energy;
   }
  ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    vec2 p=turf.xz;
    vec2 at=(p+vec2(1536.,1152.))/vec2(3072.,1536.);
    int type=int(texture2D(site,at).r*255.+.5);
    vec4 coverage=texture2D(edges,at);
    float rock=texture2D(slate,p*.5).r;
    float f=texture2D(asphalt,p*.19).r;
    float fine=texture2D(asphalt,p*1.13).r;
    float grain=.035*(f-.5)+.036*(fine-.5);
    float pitch=length(fwidth(p));
    float aa=clamp(.011+.34*pitch,.011,.25);
    float wet=coverage.b;
    if(wet>.49||type==10)discard;
    vec3 a=texture2D(meadow,p/6.).rgb,b=texture2D(meadow,(p.yx+vec2(-p.x,p.y)*.36)*.039).rgb;
    float macro=texture2D(asphalt,p*.009).r;
    vec3 grass=(a*.64+b*.36)*mix(vec3(.44,.62,.34),vec3(.89,1.03,.59),smoothstep(.21,.73,macro));
    if(type==12||type==0)grass*=vec3(.44,.59,.48);
    float built=coverage.r+grain;
    float tarmac=coverage.g+grain*.32;
    vec3 col=grass;
    if(built>.14){
      vec3 path=pavingColor(p);
      float edge=smoothstep(.39-aa,.48+aa,built);
      float lip=smoothstep(.46-aa,.59+aa,built);
      path=mix(vec3(.21,.206,.19)*(.46+rock),path,lip);
      col=mix(grass*(1.-.45*edge),path,edge);
      if(tarmac>.18){
       vec3 road=vec3(.102,.106,.118)*(.14+1.46*f+.25*texture2D(asphalt,p*.033).r+.12*(fine-.52));
       float kerb=1.-smoothstep(.06,.18+aa,abs(tarmac-.45));
       col=mix(col,vec3(.44,.327,.259)*(.46+rock),kerb);
       col=mix(col,road,smoothstep(.45-aa,.45+aa,tarmac));
       float seam=trace(tarmac-.59,.04);
       col*=1.-.21*seam;
       if(p.y>173.&&p.y<196.&&p.x>-364.&&p.x<440.){
        float yellow=max(trace(p.y-184.,.13),trace(p.y-184.35,.13));
        float white=max(trace(abs(p.y-184.)-6.,.126),trace(abs(p.y-184.)-2.9,.105)*step(.37,fract(p.x*.161)));
        col=mix(mix(col,vec3(.77,.5,.065),yellow),vec3(.77),white);
       }
      }
    }
    if(type==0&&p.y>201.){
     vec2 q=abs(p-vec2(0.,230.));
     float road=1.-smoothstep(5.8-aa,6.1+aa,q.y);
     road=max(road,(1.-smoothstep(7.5-aa,7.8+aa,q.x))*step(p.y,230.));
     float stripe=trace(q.y-.14,.122)*step(9.,q.x);
     vec3 lane=mix(vec3(.103,.109,.114),vec3(.875,.484,.08),stripe)*(.46+f+.16*fine);
     col=mix(col,lane,road);
     if(p.y>266.&&p.y<365.&&abs(p.x)>118.&&abs(p.x)<1215.){
       float block=abs(mod(p.x+24.5,49.)-24.5);
       float paved=smoothstep(17.,21.,block);
       float yard=smoothstep(2.,9.,abs(p.y-317.))*(1.-smoothstep(13.,21.,abs(p.y-311.)));
       float inner=1.-smoothstep(5.-aa,6.+aa,abs(p.y-311.));
       float front=max(inner,.38*yard+.51*paved);
       col=mix(col,mix(pavingColor(p)*.72,vec3(.103,.101,.096)*(.55+f),inner),front);
     }
    }
    if(type==11)col=vec3(.50,.369,.206)*(.45+f);
    else if(type==7)col=vec3(.345,.209,.114)*(.45+f);
    else if(type==8||type==9)col=(type==8?vec3(.446,.079,.041):vec3(.058,.291,.23))*(.7+.57*f);
    vec2 spot=p-(p.x>0.?vec2(724.,-219.):vec2(-564.,79.));
    float r=length(vec2(max(0.,abs(spot.x)-(p.x>0.?42.:34.)),spot.y));
    if(r<(p.x>0.?42.4:31.4))col=stadium(p,p.x>0.,f);
    if(wet>.03){
     float shore=smoothstep(.065,.39,wet);
     col=mix(col,mix(vec3(.132,.116,.079),vec3(.319,.291,.262),built)*(.24+rock+fine*.52),shore);
     col*=1.-.59*smoothstep(.38,.5,wet);
    }
    col*=1.-.84*coverage.a;
    diffuseColor.rgb=col;
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
    if(inspectLayer==1.)outgoingLight=diffuseColor.rgb;
    #include <opaque_fragment>
  `,
        );
  };
  const ground = new T.Mesh(plane, mat);
  ground.name = "Campus terrain";
  ground.receiveShadow = true;
  const wet = water(uniforms, small, edges, patches);
  const root = new T.Group();
  root.add(ground, ...wet.planes);
  return { root, ground, update: wet.update };
}
