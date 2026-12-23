import * as T from "three";
import { noise } from "./noise";

// Coordinates are in metres along and across the segment. The same paint
// covers clipped triangles at different grades. Fade fine joints below a
// pixel, including at a grazing angle in the walking camera.
export const pathFinish = new T.MeshLambertMaterial({
  vertexColors: true,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});
pathFinish.onBeforeCompile = (shader) => {
  shader.uniforms.grain = { value: noise };
  shader.vertexShader =
    "attribute vec4 survey; varying vec4 course; varying vec2 plan;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
    #include <begin_vertex>
    course=survey;
    plan=position.xz;
    `,
    );
  shader.fragmentShader =
    "uniform sampler2D grain; varying vec4 course; varying vec2 plan;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
    #include <color_fragment>
    vec2 p=course.xy;
    float span=course.z;
    float distEdge=span-abs(p.y);
    vec2 pixel=max(fwidth(p),vec2(.0004));
    float footprint=max(pixel.x,pixel.y);
    float closeup=1.-smoothstep(.04,.31,footprint);
    float dust=texture2D(grain,plan*.006).r;
    float grainy=texture2D(grain,plan*.38).r;
    float stone=texture2D(grain,plan*.071).r;
    float seamNoise=texture2D(grain,p*.025).r;
    float blotch=texture2D(grain,p*vec2(.0019,.015)).r;
    float patina=texture2D(grain,plan*.0012).r;
    float edgeAA=clamp(pixel.y,.001,.13);
    vec3 paint=diffuseColor.rgb;
    if(course.w>1.5) {
      // Coarser shoulders, slightly polished wheel tracks and worn paint.
      float chip=.52*grainy+.29*stone+.19*seamNoise;
      float wheel=abs(abs(abs(p.y)-span*.48)-.87);
      float rolled=(1.-smoothstep(.05,.41,wheel))*(.58+.43*blotch);
      float repair=smoothstep(.55,.728,.54*patina+.24*dust+.22*blotch);
      float tar=.94+.20*blotch+.097*dust+.53*(chip-.5)-.25*rolled-.19*repair;
      paint*=tar*(.71+.29*smoothstep(0.,.77,distEdge));
      paint+=vec3(.027,.024,.019)*max(0.,.35-distEdge)*chip;
      if(course.w<2.5) {
        float dash=smoothstep(.12,.16+min(pixel.x,.62),min(mod(p.x,8.),3.56-mod(p.x,8.)));
        float yellow=(1.-smoothstep(.048,.069+edgeAA,abs(p.y)))*dash;
        float border=1.-smoothstep(.038,.067+edgeAA,abs(distEdge-.51));
        float wear=.68+.26*smoothstep(.32,.54,chip);
        paint=mix(paint,vec3(.864,.599,.134),yellow*wear);
        paint=mix(paint,vec3(.757,.749,.624),border*wear);
      }
    } else if(course.w>.5) {
      // Stagger the stone lengths. Use an independent darker header course
      // on each side, coping with paths that are only two stones across.
      float edge=1.-smoothstep(.122,.132+edgeAA,distEdge);
      vec2 moduleSize=vec2(.794,max(.319,(2.*span-.26)/max(1.,floor(2.*span/.416))));
      vec2 q=vec2(p.x,p.y+span-.13)/moduleSize;
      q.x+=.5*mod(floor(q.y),2.);
      vec2 seam=(.5-abs(fract(q)-.5))*moduleSize;
      vec2 cut=1.-smoothstep(vec2(.0008),pixel+vec2(.0067),seam);
      float coping=1.-smoothstep(.001,.009+pixel.x,abs(fract(p.x/1.02)-.5));
      float joint=mix(max(cut.x,cut.y),coping,edge);
      joint=max(joint,1.-smoothstep(.002,.01+edgeAA,abs(distEdge-.13)));
      float shade=texture2D(grain,(floor(q)+.5)/256.,-3.).r;
      float light=1.+.23*(shade-.5)+.25*(dust-.5)+.35*(grainy-.5)+.26*(stone-.5);
      paint*=light*(1.-.48*joint*closeup)*(1.-.22*edge);
      paint=mix(paint,paint*vec3(.69,.81,.68),.65*(1.-smoothstep(.13,.38,distEdge))*patina);
    } else {
      paint*=.77+.17*dust+.16*grainy+.14*stone;
    }
    diffuseColor.rgb=paint;
    `,
    );
};
