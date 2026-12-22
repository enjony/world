import { beachLimits, oceanSurface, seaLevel, tideTime } from "./beach-profile";
import { studyLight } from "./light-study";
import { daylight, streamSky, surroundings } from "./daylight";
import { lakeBirds } from "./swans";
import { noise } from "./noise";
import * as T from "three";
import { furongLevel } from "./heightmap";
import { reservoir, lakeLevel } from "./relief";
import { furong, furongIslands } from "./geography";
import { surface, overviewShade } from "./terrain";
import { grid } from "./heightmap";

const uniforms = { ...studyLight, grain: { value: noise }, time: tideTime };
const common = `
uniform sampler2D grain;
uniform float time;
uniform float nightWeight,amberWeight,cloudWeight;
uniform vec3 keyDirection;
varying vec3 pos;
float n(vec2 v) { return texture2D(grain,v/256.).r; }
float fbm(vec2 p) {
 return n(p)*.50+n(p*2.06)*.26+n(p*4.1)*.14+n(p*8.5)*.07+n(p*17.)*.03;
}
`;
const vertexShader = `
 varying vec3 pos;
 varying vec2 coast;
 void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 pos=w.xyz;
 coast=uv;
 gl_Position=projectionMatrix*viewMatrix*w;
 }`;
const output = `
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`;
const clouds =
  common +
  surroundings +
  `
void main(){
 vec3 dir=normalize(pos-cameraPosition);
 float up=max(0.,dir.y);
 vec3 sun=keyDirection;
 float glare=max(0.,dot(dir,sun));
 vec3 col=mix(vec3(.98,.88,.68),vec3(.227,.483,.763),smoothstep(-.03,.24,up));
 col=mix(col,vec3(.028,.265,.68),smoothstep(.15,.79,up));
 vec2 uv=dir.xz/(up+.09)*1.8+vec2(time*.009,0.);
 float field=fbm(uv+vec2(fbm(uv*2.0),0.));
 vec3 vapor=mix(vec3(.61,.82,.98),vec3(1.,.98,.88),smoothstep(.42,.68,field));
 col=mix(col,vapor,smoothstep(.545,.665,field)*smoothstep(.01,.15,up));
 col=skyColor(dir,col);
 col+=vec3(1.,.71,.37)*(.34*pow(glare,6.)+.8*pow(glare,75.)+2.*smoothstep(.9991,.9995,glare));
 vec3 dusk=mix(vec3(1.14,.51,.233),vec3(.135,.174,.35),smoothstep(-.035,.52,up));
 dusk+=vec3(.63,.32,.19)*smoothstep(.53,.7,field)*(1.-up)*smoothstep(-.015,.026,dir.y);
 dusk+=vec3(1.,.61,.24)*(.95*pow(glare,28.)+4.*smoothstep(.9997,.99991,glare));
 col=mix(col,dusk,amberWeight);
 col=mix(col,vec3(.67,.699,.733)+.25*(field-.4),cloudWeight);
 col=mix(col,mix(vec3(.04,.075,.168),vec3(.003,.009,.036),smoothstep(-.005,.37,up))*(.64+.71*field),nightWeight);
` +
  output;
const ripples =
  common +
  `
uniform bool inland;
uniform sampler2D siteMap;
uniform float siteWeight;
uniform vec4 siteExtent;
uniform vec2 beachLimits;
varying vec2 coast;
uniform sampler2D mirror;
uniform mat4 mirrorView;

void main(){
 vec2 p=pos.xz;
 vec3 dir=normalize(cameraPosition-pos);
 vec2 uv=p*vec2(2.62,8.75);
 float f=fbm(uv+vec2(time*.29,time*.54));
 float g=fbm(uv*1.68-vec2(time*.19,time*.49));
 float d=(p.y-coast.x)*coast.y;
 float sandy=smoothstep(beachLimits.x-6.,beachLimits.x+9.,p.x)
           *(1.-smoothstep(beachLimits.y-12.,beachLimits.y+2.,p.x));
 float chop=d+sin(p.x*.42+time)*.28+sin(time*1.7)*.32+f*.85;
 vec3 col=mix(vec3(.098,.212,.197),vec3(.027,.126,.172),smoothstep(0.,57.,chop));
 float fresnel=pow(1.-abs(dir.y),4.);
 // Long swells turn into separate patches of whitewater in the shallows.
 float patchiness=fbm(vec2(p.x*.135,d*.25+time*.25));
 float wave=sin(d*.75+time*1.48+sin(p.x*.064+d*.13)*1.06+patchiness*3.3+g);
 float swell=mix(wave*.034,(patchiness-.5)*.086,smoothstep(6.,40.,abs(d)));
 col+=vec3(.34,.58,.63)*(fresnel*.39+f*.48+g*.28-.37+swell);
 float shore=(1.-smoothstep(.4,2.4,chop+g*.66))*smoothstep(-1.,.32,d);
 float breaking=smoothstep(.70,.99,wave)*smoothstep(.40,.68,patchiness*.76+g*.24);
 float foam=shore*(.46+.48*f)+breaking*.68*(1.-smoothstep(2.,23.,abs(d)));
 col=mix(col,vec3(.87,.96,.95),sandy*min(foam,1.));
 col+=vec3(1.,.95,.76)*smoothstep(.65,.77,(f+g)*.5);
 col=mix(col,col*.56+vec3(.27,.086,.036)*(1.-abs(dir.y)),amberWeight);

 if(inland){
 if (length(cameraPosition.xz-(pos.y>20.?vec2(-32.,-410.):vec2(-628.,-254.)))>260. || cameraPosition.y>100.) {
 float basin=fbm(p*.027+time*.008);
 float shade=1.;
 float depth=.7;
 if(siteWeight>.001){
   vec2 sampleUV=(p-siteExtent.xy)/siteExtent.zw;
   vec3 c=texture2D(siteMap,sampleUV).rgb;
   shade=mix(1.,c.r,siteWeight);
   depth=mix(depth,c.g,siteWeight);
 }
 float wind=fbm(vec2(p.x*.16+p.y*.12, p.y*1.08-p.x*.54+time*.53));
 float light=.79+.26*basin+.18*(f-.5)+.13*(g-.5)+.47*(wind-.5);
 vec3 shallows=vec3(.018,.24,.242);
 vec3 blue=pos.y>20.?vec3(.008,.237,.369):vec3(.012,.276,.406);
 col=mix(shallows,blue,smoothstep(.16,.94,depth))*(.65+.39*depth)*light*shade;
 col+=vec3(.002,.025,.034)*smoothstep(.60,.78,basin);
 col=mix(col,col*.63+vec3(.095,.039,.019),amberWeight);
 } else {
 vec4 coord=mirrorView*vec4(pos,1.);
 vec2 uvw=.5+.5*coord.xy/coord.w;
 uvw+=vec2(f-.5,g-.5)*vec2(.014,.047);
 vec3 reflection=texture2D(mirror,uvw).rgb;
 col=mix(vec3(.027,.112,.064),reflection*.73,.24+.57*fresnel)+vec3(.105,.18,.12)*(f+g-.98);
 }
 }
 float heightFade=smoothstep(70.,350.,cameraPosition.y);
 float haze=smoothstep(170.,2080.,length(pos-cameraPosition))*(1.-.96*heightFade);
 vec3 rim=mix(vec3(.77,.831,.87),vec3(1.06,.49,.245),amberWeight);
 rim=mix(rim,vec3(.68,.71,.74),cloudWeight);
 col=mix(col,rim,haze);
 col=mix(col,col*.079+vec3(.004,.009,.027)+vec3(.002,.005,.025)*haze,nightWeight);
` +
  output;

function water(scene: T.Scene, inland: boolean, target: T.WebGLRenderTarget, view: T.Matrix4) {
  const shape = inland ? surface(furong, furongIslands) : oceanSurface();
  const mat = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: ripples.replace("vec4(col,1.)", "vec4(col,.49)"),
    uniforms: {
      ...uniforms,
      ...overviewShade,
      siteExtent: {
        value: new T.Vector4(grid.x, grid.z, grid.cols * grid.step, grid.rows * grid.step),
      },
      inland: { value: inland },
      beachLimits: { value: beachLimits },
      mirror: { value: inland ? target.texture : null },
      mirrorView: { value: view },
    },
  });
  const mesh = new T.Mesh(shape, mat);
  mesh.position.y = inland ? furongLevel + 0.013 : seaLevel;
  scene.add(mesh);
  return mesh;
}
// Reflect only the lake at reduced resolution. Use the same projection for
// sampling between updates so a moving camera doesn't pull the reflection along.
function reflection(scene: T.Scene, tier: string) {
  const w = tier === "high" ? 1024 : tier === "mobile" ? 256 : 512;
  const target = new T.WebGLRenderTarget(w, w * 0.625);
  const mirror = new T.PerspectiveCamera(),
    view = new T.Matrix4();
  const lake = water(scene, true, target, view);
  const valley = new T.Mesh(surface(reservoir), lake.material);
  valley.position.y = lakeLevel + 0.018;
  scene.add(valley);
  water(scene, false, target, view);
  const frustum = new T.Frustum(),
    clip = new T.Matrix4();
  const lakeBounds = new T.Box3().setFromObject(lake);
  const valleyBounds = new T.Box3().setFromObject(valley);
  const forward = new T.Vector3();
  const hidden: T.Object3D[] = [];
  let last = -1,
    lastLake: T.Mesh | undefined;
  return (t: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) => {
    const { x, y, z } = camera.position;
    // Match the shader's inclusive radius. A camera jump to the other
    // lake must refresh the shared mirror even inside the frame interval.
    const upper = Math.hypot(x + 32, z + 410) <= 260;
    const current = upper ? valley : lake;
    if (
      y > 100 ||
      (!upper && Math.hypot(x + 628, z + 254) > 260) ||
      (lastLake === current &&
        t - last < (tier === "high" ? 0.032 : tier === "mobile" ? 0.125 : 0.075))
    )
      return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    if (!frustum.intersectsBox(upper ? valleyBounds : lakeBounds)) return;
    mirror.position.set(x, 2 * current.position.y - y, z);
    camera.getWorldDirection(forward);
    forward.y *= -1;
    mirror.lookAt(forward.add(mirror.position));
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.updateMatrixWorld();
    view.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const autoUpdate = renderer.shadowMap.autoUpdate;
    const previousTarget = renderer.getRenderTarget();
    for (const mesh of scene.children) {
      if (mesh.visible && (mesh === valley || mesh === lake || mesh.userData.ground)) {
        mesh.visible = false;
        hidden.push(mesh);
      }
    }
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      last = t;
      lastLake = current;
    } finally {
      for (const mesh of hidden) mesh.visible = true;
      hidden.length = 0;
      renderer.shadowMap.autoUpdate = autoUpdate;
      renderer.setRenderTarget(previousTarget);
    }
  };
}
export function atmosphere(scene: T.Scene, tier: string) {
  const mat = new T.ShaderMaterial({
    // Place only the sky at the far plane. The high oblique view can
    // see ground beyond the sphere used to interpolate its directions.
    vertexShader: vertexShader.replace(
      "gl_Position=projectionMatrix*viewMatrix*w;",
      "gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w;",
    ),
    fragmentShader: clouds,
    uniforms: { ...uniforms, ...daylight },
    depthWrite: false,
    side: T.BackSide,
  });
  if (tier === "high") streamSky();
  const sky = new T.Mesh(new T.SphereGeometry(2240, 32, 20), mat);
  sky.renderOrder = 2;
  scene.add(sky);
  const draw = reflection(scene, tier),
    birds = lakeBirds(scene);
  // Soften the distant edge of the four entrance tiles. Clear the haze
  // over the first second with the full campus, including after a fast lift.
  let clearAt: number | undefined;
  return (t: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) => {
    sky.position.copy(camera.position);
    if (scene.userData.streamingGate) clearAt = t + 1;
    const haze = clearAt === undefined ? 0 : T.MathUtils.smoothstep(clearAt - t, 0, 1);
    if (scene.fog instanceof T.FogExp2)
      scene.fog.density =
        haze * 0.006 + 0.00073 - 0.00061 * T.MathUtils.smoothstep(camera.position.y, 45, 340);
    birds(t);
    draw(t, camera, renderer);
    uniforms.time.value = t;
  };
}

// Grain is sampled in world space, keeping its scale consistent on instanced meshes.
export function masonry() {
  const mat = new T.MeshLambertMaterial({ flatShading: true });
  mat.userData.surface = "masonry";
  const plasterShading = `
    #include <color_fragment>
    vec3 p=vStone;
    float pores=texture2D(grain,p.xy*.172).r;
    float runoff=texture2D(grain,vec2(p.x*.036,p.y*.004)).r;
    diffuseColor.rgb*=.945+.028*pores+.042*runoff;
    if (diffuseColor.r>.26) diffuseColor.rgb*=.73+.27*smoothstep(.08,2.1,p.y);
  `;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = uniforms.grain;
    shader.uniforms.nightWeight = studyLight.nightWeight;
    shader.vertexShader =
      "varying vec3 vStone;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 vStone=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #include <project_vertex>
 `,
      );
    shader.fragmentShader =
      "varying vec3 vStone; uniform sampler2D grain; uniform float nightWeight;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          mat.userData.surface === "plaster" ? plasterShading : stoneShading,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
       #include <emissivemap_fragment>
       if(nightWeight>.01){
        float roomHash=texture2D(grain,(floor(vec2((vStone.x+vStone.z)/3.28,vStone.y/3.48))+.5)/256.).r;
        bool windowLit=vStone.y>1. && vColor.b>vColor.r*1.45 && vColor.g<vColor.b*1.24;
        if(windowLit && roomHash>.41)totalEmissiveRadiance+=mix(vec3(.24,.345,.41),vec3(.87,.534,.205),smoothstep(.44,.72,roomHash))*.87;
        if(vStone.y>3. && vColor.r>.63 && vColor.g>.55 && vColor.b>.4){
           totalEmissiveRadiance+=vec3(.61,.335,.132)*(.14+.11*sin(vStone.y*.67));
        }
       }`,
        );
  };
  return mat;
}

const stoneShading = `
 #include <color_fragment>
 vec3 p=vStone;
 vec2 uv=vec2(p.x+.71*p.z,p.y+p.z*.42);
 float speck=texture2D(grain,uv*.26).r;
 float cloud=texture2D(grain,uv*.007).r;
 diffuseColor.rgb*=.81+.23*speck+.15*cloud;
 if(p.y>.125 && diffuseColor.r>.26 && diffuseColor.b>.09){
 float course=fract(p.y*1.68);
 float block=fract((p.x+p.z)*.894 + .5*floor(p.y*1.68));
 float edge=max(fwidth(p.y),fwidth(p.x+p.z));
 float line=1.-smoothstep(.01,.05,min(course,block));
 diffuseColor.rgb*=1.-.13*line*(1.-smoothstep(.06,.32,edge));
 diffuseColor.rgb*=.68+.32*smoothstep(.1,2.6,p.y);
 }
 if(p.y<.02 && diffuseColor.r<.255 && diffuseColor.b>.083){
 float stain=texture2D(grain,p.xz*.00134).r;
 float pits=texture2D(grain,p.xz*.236).r;
 diffuseColor.rgb*=vec3(.91,.94,.98)*(.56+.48*stain+.41*pits);
 }
 if(p.y<.035){
 diffuseColor.rgb*=.91+.37*(speck-.5);
 if(diffuseColor.g>diffuseColor.r*1.27) diffuseColor.rgb*=.68+cloud*.59+speck*.19;
 }
 `;
