import * as T from "three";
import { contact } from "./contact";
import { grain, surfaces } from "./finishes";

export const sunVector = new T.Vector3(0.83, 1, 0.57).normalize();
export function daylight(scene: T.Scene, renderer: T.WebGLRenderer, lightweight: boolean) {
  const noise = grain(),
    ground = contact(),
    material = surfaces(noise, ground);
  const sun = new T.DirectionalLight(0xffecd3, 2.64);
  const skyLight = new T.HemisphereLight(0xe2f0ff, 0xcda67c, 1.89);
  const color = new T.Color(0xe2e8ea);
  scene.background = color;
  scene.fog = new T.FogExp2(color, 0.000947);
  scene.add(sun, sun.target, skyLight);
  const sky = new T.Mesh(
    new T.SphereGeometry(2650, 30, 18),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      uniforms: {
        evening: { value: 0 },
        sun: { value: sunVector },
        noise: { value: noise },
        mist: { value: color },
      },
      vertexShader: `varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
   uniform vec3 sun,mist;
   uniform float evening;
   uniform sampler2D noise;
   void main(){
    vec3 r=normalize(ray);
    float up=clamp(r.y,0.,1.);
    float glow=max(dot(r,sun),0.);
    vec2 q=r.xz/max(.04,r.y+.16)*.4;
    vec4 clouds=texture2D(noise,q*.19);
    float p=dot(clouds,vec4(.6,.27,.12,.05))+.12*texture2D(noise,q*.64).r;
    vec3 day=mix(mist,vec3(.24,.53,.78),smoothstep(.0,.72,pow(up,.7)));
    day=mix(day,vec3(1.06,1.,.9),smoothstep(.56,.82,p)*smoothstep(.0,.25,up)*.84);
    vec3 dusk=mix(vec3(1.,.41,.18),vec3(.088,.105,.30),smoothstep(0.,.68,up));
    dusk=mix(dusk,vec3(1.,.68,.44),smoothstep(.53,.81,p)*smoothstep(.04,.23,up)*.55);
    day=mix(day,dusk,evening);
    gl_FragColor=vec4(day+vec3(1.,.73,.4)*(.52*pow(glow,18.)+.7*pow(glow,390.)+3.*smoothstep(.99991,.99998,glow)),1.);
    #include <colorspace_fragment>
   }`,
    }),
  );
  sky.name = "湘江晴空";
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  const reach = lightweight ? 34 : 43,
    map = lightweight ? 1024 : 2048;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.mapSize.set(map, map);
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    bottom: -reach,
    top: reach,
    near: 8,
    far: 146,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00022;
  sun.shadow.normalBias = 0.033;
  sun.shadow.radius = 2.16;
  const anchor = new T.Vector3(1e4, 1e4, 1e4);
  function update(eye: T.Vector3, force = false) {
    sky.position.copy(eye);
    if (force || anchor.distanceToSquared(eye) > 25) {
      anchor.copy(eye);
      sun.target.position.set(Math.round(eye.x / 2) * 2, 0, Math.round(eye.z / 2) * 2);
      sun.position.copy(sun.target.position).addScaledVector(sunVector, 77);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  return { noise, material, update, sky, sun, skyLight, ground };
}
