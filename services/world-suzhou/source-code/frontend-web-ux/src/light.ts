import * as T from "three";
import { contact } from "./contact";
import { grain, skyLightGLSL, surfaces } from "./finishes";

export const sunVector = new T.Vector3(-0.72, 1, 0.51).normalize();
export function daylight(scene: T.Scene, renderer: T.WebGLRenderer, lightweight: boolean) {
  const noise = grain(),
    ground = contact();
  const sun = new T.DirectionalLight(0xffe4b7, 2.86);
  const skyLight = new T.HemisphereLight(0xe5f2ff, 0xcda278, 1.72);
  const color = new T.Color(0xe2e6dc);
  const skyUniforms = {
    evening: { value: 0 },
    sun: { value: sunVector },
    paper: { value: noise },
    mist: { value: color },
  };
  const material = surfaces(skyUniforms, ground);
  scene.background = color;
  scene.fog = new T.FogExp2(color, 0.0096);
  scene.add(sun, sun.target, skyLight);
  const sky = new T.Mesh(
    new T.SphereGeometry(520, 30, 18),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
   ${skyLightGLSL}
   void main(){
    gl_FragColor=vec4(suzhouSky(normalize(ray)),1.);
    #include <colorspace_fragment>
   }`,
    }),
  );
  sky.name = "江南晴空";
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  const reach = lightweight ? 21 : 29,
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
  function update(eye: T.Vector3, force = false, groundY = 0) {
    sky.position.copy(eye);
    if (force || anchor.distanceToSquared(eye) > 16) {
      anchor.copy(eye);
      sun.target.position.set(
        Math.round(eye.x / 2) * 2,
        Math.round(groundY),
        Math.round(eye.z / 2) * 2,
      );
      sun.position.copy(sun.target.position).addScaledVector(sunVector, 77);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  return { noise, material, update, sky, sun, skyLight, ground };
}
