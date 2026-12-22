import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { sunVector } from "./light";

import { riverLevel } from "./geography";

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
  uniform float t;
  vec2 wave(vec2 d,float k,float slope,float footprint,float phase){
   float resolved=1.-smoothstep(.7,3.,k*footprint);
   return d*(resolved*slope*cos(dot(d,p.xz)*k-sqrt(9.81*k)*t*.47+phase));
  }
  void main(){
   vec3 V=normalize(cameraPosition-p);
   float pixel=max(length(dFdx(p.xz)),length(dFdy(p.xz)));
   vec4 ruffle=texture2D(noise,p.xz*.042+vec2(.003,-.006)*t);
   vec2 s=wave(vec2(.71,-.705),1.24,.035,pixel,0.)+wave(vec2(-.21,-.978),2.43,.029,pixel,1.)+wave(vec2(.25,-.968),5.3,.022,pixel,0.)+
     wave(vec2(-.9,.436),11.4,.018,pixel,1.)+
     wave(vec2(.69,.724),19.4,.016,pixel,ruffle.g*3.)+
     wave(vec2(-.45,.893),43.9,.018,pixel,ruffle.b*4.)+
     wave(vec2(.38,.925),77.,.014,pixel,ruffle.g*6.);
   s+=(texture2D(noise,p.xz*vec2(.18,.42)-vec2(.02,.035)*t).gb-.5)*.062;
   vec3 n=normalize(vec3(-s.x,1.,-s.y));
   float nv=clamp(dot(n,V),0.,1.);
   float fresnel=.02037+.97963*pow(1.-nv,5.);
   vec3 transmitted=refract(-V,n,1./1.333);
   vec3 pass=exp(-vec3(1.6,1.01,1.44)*2.13/max(.22,-transmitted.y));
   vec3 body=vec3(.06,.191,.195);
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
   lit=mix(lit,vec3(.74,.804,.826),1.-exp(-.0000016*dot(cameraPosition-p,cameraPosition-p)));
   gl_FragColor=vec4(lit,1.);
   #include <colorspace_fragment>
  }`,
  });
  const previous = new T.Matrix4(),
    eye = new T.Vector3(),
    lens = new T.Matrix4();
  let stamp = -1e5;
  return function reflect(water: T.Mesh, time: number, force: boolean) {
    water.material = material;

    uniforms.t.value = time;

    camera.updateMatrixWorld();
    // Reuse the same projective image at rest. Wind ripples continue independently.
    if (
      !force &&
      previous.equals(camera.matrixWorld) &&
      lens.equals(camera.projectionMatrix) &&
      time - stamp < 0.84
    )
      return;
    if (!force && mobile && time - stamp < 0.046 && eye.distanceToSquared(camera.position) < 0.055)
      return;
    eye.copy(camera.position);
    previous.copy(camera.matrixWorld);
    lens.copy(camera.projectionMatrix);
    mirror.position.y = riverLevel;
    mirror.updateMatrixWorld();
    water.visible = false;
    try {
      mirror.onBeforeRender(renderer, scene, camera, mirror.geometry, mirrorMaterial, group);
      matrix
        .copy(mirrorMaterial.uniforms.textureMatrix!.value)
        .multiply(inverse.copy(mirror.matrixWorld).invert());
      stamp = time;
    } finally {
      water.visible = true;
    }
  };
}
