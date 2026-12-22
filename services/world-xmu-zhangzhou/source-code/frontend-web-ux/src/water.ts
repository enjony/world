import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { type Light, skyCode } from "./daylight";
import { pool } from "./survey";

// Surface and scenery are independent. The waves run every frame while a
// short-lived, world-projected mirror can be reused during small camera turns.
export function water(light: Light, small: boolean, edges: T.Texture, patches: T.Box3[]) {
  const basin = surface(light, small, edges, pool.w, pool.d, true);
  basin.position.set(pool.x, 0.425, pool.z);
  const lake = surface(light, small, edges, 1536, 954, false);
  lake.position.set(288, -0.15, -316);
  const planes = [basin, lake];
  const bounds = new T.Box3().setFromObject(basin).expandByScalar(0.06);
  const frustum = new T.Frustum();
  const eyeClip = new T.Matrix4();
  let primary: T.Camera | undefined;
  let chosen: Reflector | undefined;
  for (const item of planes) {
    const renderMirror = item.onBeforeRender;
    const from = new T.Vector3();
    const facing = new T.Vector3(),
      direction = new T.Vector3();
    const lens = new T.Matrix4();
    let stamp = -Infinity,
      dusk = -1;
    item.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
      if (material !== item.material) return;
      const mirror = (material as T.ShaderMaterial).uniforms.mirror!;
      // Mirror cameras must not sample their own render targets.
      mirror.value = Number(chosen === item && camera === primary);
      if (!mirror.value) return;
      const now = light.cloudTime.value;
      camera.getWorldDirection(direction);
      if (
        stamp <= now &&
        now - stamp < (small ? 0.18 : 0.095) &&
        dusk === light.dusk.value &&
        Math.abs(lens.elements[5]! - camera.projectionMatrix.elements[5]!) < 0.012 &&
        Math.abs(lens.elements[0]! - camera.projectionMatrix.elements[0]!) < 0.012 &&
        from.distanceToSquared(camera.position) < (small ? 0.64 : 0.25) &&
        facing.dot(direction) > (small ? 0.9986 : 0.9995)
      )
        return;
      const other = item === basin ? lake : basin;
      const weight = light.facadeWeight.value,
        visible = other.visible;
      light.facadeWeight.value = 0;
      other.visible = false;
      try {
        renderMirror.call(this, renderer, scene, camera, geometry, material, group);
        stamp = now;
        dusk = light.dusk.value;
        from.copy(camera.position);
        facing.copy(direction);
        lens.copy(camera.projectionMatrix);
      } finally {
        other.visible = visible;
        light.facadeWeight.value = weight;
      }
    };
  }
  return {
    planes,
    update(eye: T.Vector3, diagnostic: boolean, camera: T.Camera) {
      primary = camera;
      chosen = undefined;
      if (diagnostic || eye.y > (small ? 36 : 64)) return;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(
        eyeClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      if (bounds.distanceToPoint(eye) < (small ? 44 : 82) && frustum.intersectsBox(bounds)) {
        chosen = basin;
        return;
      }
      const range = (small ? 70 : 145) + eye.y * 2;
      if (patches.some((box) => box.distanceToPoint(eye) < range && frustum.intersectsBox(box)))
        chosen = lake;
    },
  };
}

function surface(
  light: Light,
  small: boolean,
  edges: T.Texture,
  w: number,
  d: number,
  plaza: boolean,
) {
  const obj = new Reflector(new T.PlaneGeometry(w, d), {
    textureWidth: small ? 416 : 896,
    textureHeight: small ? 256 : 512,
    clipBias: 0.00003,
    multisample: 0,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: new T.Matrix4() },
        mirror: { value: 0 },
        isPool: { value: plaza ? 1 : 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec3 world;
        void main(){
          projected=textureMatrix*vec4(position,1.);
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader: skyCode + optics,
    },
  });
  Object.assign((obj.material as T.ShaderMaterial).uniforms, light, { edges: { value: edges } });
  obj.name = plaza ? "礼仪广场镜池" : "栖霞湖与翠湖";
  obj.rotation.x = -Math.PI / 2;
  return obj;
}

const optics = `
uniform sampler2D tDiffuse, edges, slate, asphalt;
uniform float mirror, isPool;
varying vec4 projected;
varying vec3 world;
const float ior=1.3335;

// Normal-only gravity waves. Filter by phase change along both pixel axes,
// avoiding unresolved highlights on thin strips near the horizon.
vec2 wave(vec2 p, vec2 dir, float lengthM, float amplitude, float offset){
  float k=6.28318531/lengthM;
  vec2 axis=normalize(dir);
  float u=k*dot(axis,p);
  float gain=1.-smoothstep(.9,3.08,fwidth(u));
  return axis*(gain*k*amplitude*sin(u-sqrt(9.81*k)*cloudTime+offset));
}

float reflectance(float ci){
  float ct=sqrt(1.-(1.-ci*ci)/(ior*ior));
  vec2 a=vec2(ci,ior*ci), b=vec2(ior*ct,ct);
  vec2 r=(a-b)/(a+b);
  return .5*dot(r,r);
}

float joint(vec2 p){
  vec2 d=abs(fract(p+.5)-.5);
  vec2 fw=max(fwidth(p),vec2(.001));
  vec2 v=(1.-smoothstep(vec2(.003),.009+fw*.6,d))*(1.-smoothstep(vec2(.025),vec2(.22),fw));
  return max(v.x,v.y);
}

void main(){
  vec2 p=world.xz;
  vec2 slope=wave(p,vec2(.92,.37),3.15,.0034,.8)
            +wave(p,vec2(.57,-.82),1.73,.0026,.3)
            +wave(p,vec2(.93,.22),.83,.00194,1.47)
            +wave(p,vec2(-.25,-.96),.48,.00116,2.1)
            +wave(p,vec2(.69,-.71),.22,.00081,1.93)
            +wave(p,vec2(.98,.14),.095,.00032,.1);
  vec2 swim=p-(p.y< -26.5?vec2(750.,-41.):vec2(735.,-12.));
  bool lanes=abs(swim.x)<25.&&abs(swim.y)<11.;
  float wet=texture2D(edges,(p+vec2(1536.,1152.))/vec2(3072.,1536.)).b;
  float deep=smoothstep(.48,.987,wet);
  slope*=mix(.71,1.0,deep)*mix(1.16,.45,isPool);
  vec3 v=normalize(cameraPosition-world);
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  float f=reflectance(clamp(dot(n,v),.0,1.));
  vec3 r=reflect(-v,n);
  vec3 reflection=skyLight(r);
  if(mirror>.5 && projected.w>.0){
    vec2 uv=projected.xy/projected.w;
    vec2 st=uv+vec2(slope.x,-slope.y)*.46;
    vec2 guard=min(st,1.-st);
    float valid=smoothstep(.0,.024,min(guard.x,guard.y));
    reflection=mix(reflection,texture2D(tDiffuse,st).rgb,valid);
  }
  // The camera stays above water. These are estimated bottom depths, not
  // survey bathymetry or a depth-buffer sample from another object.
  vec3 tr=refract(-v,n,1./ior);
  float depth=lanes?1.55:mix(mix(.23,2.46,deep),.425,isPool);
  float path=depth/max(.25,-tr.y);
  vec2 bottom=p+tr.xz*path;
  float grit=texture2D(slate,bottom*.47).r;
  float silt=texture2D(asphalt,bottom*.07).r;
  vec3 bed=vec3(.184,.151,.093)*(.22+.73*grit+.53*silt);
  vec3 ext=vec3(1.51,.85,.92),scatter=vec3(.022,.093,.084);
  float mortar=joint(bottom/.48);
  if(isPool>.5){
    bed=vec3(.115,.248,.224)*(.72+.52*grit-.32*mortar);
    ext=vec3(2.94,1.11,.87);
    scatter=vec3(.027,.118,.136);
  }
  if(lanes){
    vec2 lane=swim+tr.xz*path;
    float across=abs(mod(lane.y,2.5)-1.25);
    float marking=(1.-smoothstep(.092,.164,across))*step(abs(lane.x),21.85);
    marking=max(marking,step(abs(abs(lane.x)-21.85),.18)*step(across,.66));
    bed=mix(vec3(.13,.647,.753),vec3(.018,.082,.104),marking)*(.93+.1*grit-.26*mortar);
    ext=vec3(.79,.126,.084);
    scatter=vec3(.026,.25,.33);
  }
  vec3 through=exp(-ext*path);
  vec3 body=mix(scatter,bed,through)*mix(vec3(1.),vec3(.49,.41,.51),dusk);
  float glint=pow(max(dot(r,sunVector),0.),1900.);
  vec3 c=mix(body,reflection,f)+glint*vec3(1.85,1.49,1.02);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}
`;
