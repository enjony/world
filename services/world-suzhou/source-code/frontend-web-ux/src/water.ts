import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { sunVector } from "./light";

export type ReflectionMap = {
  reflected: { value: T.Texture };
  projection: { value: T.Matrix4 };
};
export type GlassFront = {
  pane: T.Mesh;
  center: T.Vector3;
  yaw: number;
  capture(
    camera: T.PerspectiveCamera,
    target: T.WebGLRenderTarget,
  ): T.PerspectiveCamera | undefined;
};

// The canal and garden are almost a kilometre apart. Only the visible
// water level needs a reflection. Keep the banks clipped to the actual plane.
export function ripples(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  noise: T.Texture,
  mobile: boolean,
) {
  const mirror = new Reflector(new T.PlaneGeometry(1, 1), {
    textureWidth: mobile ? 400 : 768,
    textureHeight: mobile ? 308 : 496,
    multisample: 0,
    clipBias: 0.00001,
  });
  mirror.rotation.x = -Math.PI / 2;
  const mirrorMaterial = mirror.material as T.ShaderMaterial;
  const matrix = new T.Matrix4(),
    inverse = new T.Matrix4(),
    group = new T.Group();
  const uniforms = {
    reflected: { value: mirror.getRenderTarget().texture },
    projection: { value: matrix },
    t: { value: 0 },
    noise: { value: noise },
    sun: { value: sunVector },
    pond: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
  varying vec3 p;
  varying vec4 projected;
  uniform mat4 projection;
  void main(){
   p=position;
   projected=projection*vec4(p,1.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
    fragmentShader: `
  varying vec3 p;
  varying vec4 projected;
  uniform sampler2D reflected,noise;
  uniform vec3 sun;
  uniform float t,pond;
  vec2 wave(vec2 d,float k,float slope,float footprint,float phase){
   float resolved=1.-smoothstep(.7,3.,k*footprint);
   return d*(resolved*slope*cos(dot(d,p.xz)*k-sqrt(9.81*k)*t*.47+phase));
  }
  void main(){
   vec3 V=normalize(cameraPosition-p);
   float pixel=max(length(dFdx(p.xz)),length(dFdy(p.xz)));
   vec4 ruffle=texture2D(noise,p.xz*.042+vec2(.003,-.006)*t);
   vec2 s=wave(vec2(.25,-.968),5.3,.022,pixel,0.)+
     wave(vec2(-.9,.436),11.4,.018,pixel,1.)+
     wave(vec2(.69,.724),19.4,.016,pixel,ruffle.g*3.)+
     wave(vec2(-.45,.893),43.9,.018,pixel,ruffle.b*4.)+
     wave(vec2(.38,.925),77.,.014,pixel,ruffle.g*6.);
   s+=(texture2D(noise,p.xz*vec2(.18,.42)-vec2(.02,.035)*t).gb-.5)*.062;
   vec3 n=normalize(vec3(-s.x,1.,-s.y));
   float nv=clamp(dot(n,V),0.,1.);
   float fresnel=.02037+.97963*pow(1.-nv,5.);
   vec3 transmitted=refract(-V,n,1./1.333);
   vec3 pass=exp(-vec3(1.6,1.01,1.44)*mix(1.7,1.04,pond)/max(.22,-transmitted.y));
   vec3 body=mix(vec3(.035,.11,.096),vec3(.056,.114,.074),pond);
   body=body*(1.-pass)+vec3(.155,.173,.102)*pass;
   body*=.65+.48*ruffle.r+.23*ruffle.g;
   vec2 uv=projected.xy/projected.w;
   vec2 offset=(s.xy+vec2(.12,-.25)*s.y)*vec2(.14,.38);
   float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
   vec2 pos=mix(uv,uv+offset,smoothstep(.0,.056,edge));
   vec3 mirror=texture2D(reflected,pos).rgb;
   vec3 R=reflect(-V,n);
   vec3 lit=mix(body,mirror,min(.96,fresnel*.81+.18));
   float highlight=pow(max(0.,dot(sun,R)),850.);
   lit+=vec3(1.,.86,.6)*highlight*2.;
   lit=mix(lit,vec3(.72,.78,.73),smoothstep(28.,164.,distance(cameraPosition,p))*.91);
   gl_FragColor=vec4(lit,1.);
   #include <colorspace_fragment>
  }`,
  });
  const previous = new T.Matrix4(),
    eye = new T.Vector3(),
    lens = new T.Matrix4();
  let stamp = -1e5;
  let front: GlassFront | undefined;
  function reflect(water: T.Mesh, time: number, force: boolean, next?: GlassFront) {
    // The museum walls hide both ponds from the forecourt. Lend the
    // water target to its entrance instead of rendering a second mirror.
    if (next !== front) {
      if (front) front.pane.visible = false;
      front = next;
      force = true;
    }
    water.visible = !front;
    water.material = material;
    const park = camera.position.z < -1000 && camera.position.x < -294;
    uniforms.t.value = time;
    uniforms.pond.value = park ? 1 : 0;
    camera.updateMatrixWorld();
    // Reuse the same projective image at rest. Wind ripples continue independently.
    if (
      !force &&
      previous.equals(camera.matrixWorld) &&
      lens.equals(camera.projectionMatrix) &&
      time - stamp < 0.4
    )
      return;
    const motion = eye.distanceToSquared(camera.position);
    if (!force && mobile && time - stamp < 0.046 && motion < 0.055) return;
    // Distant glass covers only a small part of the screen. Reproject
    // its previous view between updates while walking toward the gate.
    if (
      !force &&
      front &&
      time - stamp < 0.09 &&
      lens.equals(camera.projectionMatrix) &&
      motion < Math.max(0, camera.position.distanceTo(front.center) - 10) ** 2 * 0.000105
    )
      return;
    const target = mirror.getRenderTarget();
    const capture = front ? front.capture(camera, target) : camera;
    if (!capture) {
      front!.pane.visible = false;
      stamp = -Infinity;
      return;
    }
    eye.copy(camera.position);
    previous.copy(camera.matrixWorld);
    lens.copy(camera.projectionMatrix);
    if (front) {
      front.pane.visible = false;
      mirror.rotation.set(0, front.yaw, 0);
      mirror.position.copy(front.center);
    } else {
      mirror.rotation.set(-Math.PI / 2, 0, 0);
      mirror.position.set(0, park ? -0.52 : -1.08, 0);
    }
    mirror.updateMatrixWorld();
    water.visible = false;
    try {
      mirror.onBeforeRender(renderer, scene, capture, mirror.geometry, mirrorMaterial, group);
      matrix
        .copy(mirrorMaterial.uniforms.textureMatrix!.value)
        .multiply(inverse.copy(mirror.matrixWorld).invert());
      stamp = time;
    } finally {
      water.visible = !front;
      if (front) {
        front.pane.visible = true;
        target.viewport.set(0, 0, target.width, target.height);
        target.scissorTest = false;
      }
    }
  }
  return Object.assign(reflect, { reflected: uniforms.reflected, projection: uniforms.projection });
}
