import * as T from "three";
import { planar } from "./planar";
import { lakeShader, type lake } from "./lake";
import { lakeLevel } from "./landform";
import type { Light } from "./light";

const optics = {
  waves: `
   uniform mat4 uMirrorMatrix;
   uniform sampler2D uMirror;
   uniform float uReflection;
   // Normal-only waves on a sheltered lake. Fade unresolved capillary bands
   // before they reach the Fresnel term, including at grazing view angles.
   vec3 wave(vec2 d,float k,float a,float t){
    d=normalize(d);
    float phase=dot(p.xz,d)*k-t*sqrt(9.81*k);
    // Sample-space angular frequency along this wave. A glancing ray
    // loses detail along its depth axis before the crosswind direction.
    float footprint=length(vec2(dFdx(phase),dFdy(phase)));
    float fade=1.-smoothstep(.48,2.98,footprint);
    float slope=a*k;
    return vec3(d*(fade*slope*cos(phase)),.5*slope*slope*(1.-fade*fade));
   }
`,
  finish: `
    float t=uTime*.84;
    vec3 waves=wave(vec2(.8,.6),2.4,.0081,t)+wave(vec2(.94,-.341),4.83,.0045,t)
      +wave(vec2(.524,.852),11.17,.0024,t)+wave(vec2(.963,.269),15.6,.0019,t)
      +wave(vec2(-.68,.733),30.6,.00113,t)+wave(vec2(.88,.475),52.2,.00079,t)
      +wave(vec2(.31,-.95),71.6,.00051,t);
    float breeze=(.72+.46*noise(p.xz*.175-vec2(.18,.093)*t)) * (.41+.59*smoothstep(.2,4.4,bank));
    vec2 slope=waves.xy*breeze;
    float variance=waves.z*breeze*breeze;
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 v=normalize(cameraPosition-p);
    vec3 r=reflect(-v,n);
    float mu=sat(dot(n,v));
    float fresnel=.02037+.97963*pow(1.-mu,5.);
    vec3 reflected=skyColor(r);
    if(uReflection>.01){
     vec4 uv=uMirrorMatrix*vec4(p,1.);
     vec2 tc=uv.xy/uv.w*.5+.5;
     vec3 flatRay=reflect(-v,vec3(0.,1.,0.));
     // Project the angular change in the reflected ray into the *cached*
     // mirror camera. It rotates with the real view including portrait cuts.
     vec4 bending=uMirrorMatrix*vec4((r-flatRay)*(.39*distance(p,cameraPosition)),0.);
     vec2 sampleAt=(uv.xy+bending.xy)/max(.001,uv.w+bending.w)*.5+.5;
     vec2 edge=smoothstep(vec2(.0),vec2(.164),min(sampleAt,1.-sampleAt));
     vec2 stable=mix(tc,sampleAt,edge);
     vec2 valid=smoothstep(vec2(-.01),vec2(.032),min(tc,1.-tc));
     vec2 blur=vec2(.043,.081)*sqrt(variance);
     vec3 image=texture2D(uMirror,stable).rgb*.46;
     image+=.18*texture2D(uMirror,stable+blur*vec2(.35,1.)).rgb;
     image+=.18*texture2D(uMirror,stable+blur*vec2(-1.,-.58)).rgb;
     image+=.18*texture2D(uMirror,stable+blur*vec2(.65,-.42)).rgb;
     reflected=mix(reflected,image,uReflection*valid.x*valid.y);
    }
    vec3 refracted=refract(-v,n,.75019);
    float depth=clamp(.64*bank,.04,4.);
    float path=depth/max(.6,-refracted.y);
    vec3 transmission=exp(-vec3(1.38,.74,.99)*path);
    vec3 sediment=vec3(.498,.469,.283)*(.62+.78*noise(p.xz*1.6+refracted.xz*path));
    float shade=shadow(p,n);
    // The surveyed bed is shallow at the grass line. Here the absorption
    // distance is a terrain estimate, with no screen-colour refraction.
    vec3 scatter=mix(vec3(.189,.274,.137),vec3(.33,.399,.164),noise(p.xz*.063));
    vec3 body=mix(scatter,sediment,transmission)*(.54+.46*shade)*(1.-uNight*.77);
    vec3 halfway=normalize(v+uSun);
    float cos2=max(.001,pow(sat(dot(halfway,n)),2.));
    float width=.00116+1.3*variance;
    float slopeDensity=exp(-(1.-cos2)/(cos2*width))/(width*cos2*cos2);
    float glint=min(3.,slopeDensity*.0021)*shade*(1.-uNight);
    // Components are display-referred throughout the forward renderer.
    // Perform the energy mix in approximate linear light.
    vec3 color=sqrt(mix(body*body,reflected*reflected,fresnel)+vec3(1.,.86,.55)*glint);
    if(uLayer>=8){
      vec3 debug=uLayer==8?.5+.5*n:uLayer==9?reflected:uLayer==10?vec3(fresnel):
        uLayer==11?transmission:uLayer==12?vec3(glint):vec3(variance*100.);
      gl_FragColor=vec4(debug,1.);return;
    }
    if(uLayer==1)color=body;
    if(uLayer==2||uLayer==3)color=vec3(.42)*(.42+.58*shade);
    if(uLayer==4)color=vec3(shade);
    gl_FragColor=vec4(haze(color,p),1.);
`,
};

// Install once on the existing basin. The reflection camera, its target
// and the visible shore cells are only used from ground level.
export function lakeReflection(light: Light, surface: ReturnType<typeof lake>, small: boolean) {
  const projection = planar("Lake reflection", small ? 480 : 896, small);
  const matrix = new T.Matrix4(),
    frustum = new T.Frustum();
  const center = new T.Vector3(0, lakeLevel, 0),
    normal = new T.Vector3(0, 1, 0);
  const uniforms = {
    uMirror: { value: projection.texture },
    uMirrorMatrix: { value: projection.transform },
    uReflection: { value: 0 },
  };
  Object.assign(surface.material.uniforms, uniforms);
  surface.material.fragmentShader = lakeShader(optics);
  surface.material.needsUpdate = true;

  // Bounds of the indexed surface rather than the whole untrimmed grid.
  // A single bounding box covered dry land behind the library and D6.
  const cells = new Map<number, T.Box3>();
  const ids = surface.geometry.getIndex()!;
  const points = surface.geometry.getAttribute("position");
  const point = new T.Vector3();
  for (let i = 0; i < ids.count; i++) {
    point.fromBufferAttribute(points, ids.getX(i));
    const id = Math.floor(point.x / 21) + 32 * Math.floor(point.z / 21);
    if (!cells.has(id)) cells.set(id, new T.Box3());
    cells.get(id)!.expandByPoint(point);
  }
  // Cover the rest of a grid triangle across cell edges. Waves vary only
  // the normal, so padding Y would put the lake above its actual surface.
  const margin = new T.Vector3(1.75, 0, 1.75);
  const boxes = Array.from(cells.values(), (b) => b.expandByVector(margin));
  function reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    now: number,
  ) {
    uniforms.uReflection.value = 0;
    const range = small ? 67 : 87;
    const layer = light.uniforms.uLayer.value;
    if (
      camera.position.y <= lakeLevel ||
      (layer !== 0 && layer !== 7 && layer !== 9 && layer !== 5)
    )
      return;
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    let dist = range;
    for (const box of boxes) {
      const d = box.distanceToPoint(camera.position);
      if (d < dist && frustum.intersectsBox(box)) dist = d;
    }
    if (dist >= range) return;
    uniforms.uReflection.value = Math.min(1, (range - dist) / 37);
    surface.visible = false;
    try {
      projection.capture(renderer, scene, camera, now, light, center, normal);
    } finally {
      surface.visible = true;
    }
  }
  return {
    reflect,
    get nearby() {
      return uniforms.uReflection.value > 0;
    },
  };
}
