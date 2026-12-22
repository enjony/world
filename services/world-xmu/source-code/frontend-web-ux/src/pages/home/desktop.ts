import { loadDistrictShaders } from "./draw-scene";
import { distanceDetail } from "./distance-detail";
import { sunVector } from "./light-study";
import * as T from "three";
import { CSM } from "three/addons/csm/CSM.js";
import { screenPass } from "./screen-pass";
import { surfaceMaps } from "./surface-maps";
import { grass } from "./grass";

function shadows(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  sun: T.DirectionalLight,
  renderer: T.WebGLRenderer,
) {
  const csm = new CSM({
    parent: scene,
    camera,
    cascades: 3,
    maxFar: 430,
    shadowMapSize: 2048,
    shadowBias: -0.00012,
    lightMargin: 310,
    lightFar: 2100,
    lightIntensity: sun.intensity,
    lightDirection: new T.Vector3(-14, -43, -49).normalize(),
    mode: "custom",
    customSplitsCallback: (_, near, far, breaks) => {
      breaks.push(near > 10 ? 0.38 : 18 / far, near > 10 ? 0.7 : 92 / far, 1);
    },
  });
  csm.fade = true;
  for (const [i, light] of csm.lights.entries()) {
    light.color.copy(sun.color);
    light.shadow.normalBias = [0.015, 0.063, 0.18][i]!;
  }
  scene.remove(sun, sun.target);
  const detail = prepareMaterials(scene, csm, renderer);
  return { csm, detail };
}

function prepareMaterials(scene: T.Scene, csm: CSM, renderer: T.WebGLRenderer) {
  const detail = distanceDetail();
  const apply = surfaceMaps(renderer);
  // CSM registers each material before compilation. Drop the temporary
  // gate's materials and texture uniforms when the district replaces it.
  function release({ target }: T.Event<"dispose", T.Material>) {
    csm.shaders.delete(target);
    target.removeEventListener("dispose", release);
  }
  const register = (root: T.Object3D) =>
    root.traverse((child) => {
      if (!(child instanceof T.Mesh)) return;
      if (child instanceof T.InstancedMesh) detail.add(child);
      const materials: T.Material[] = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const mat of materials) {
        if (
          csm.shaders.has(mat) ||
          mat instanceof T.ShaderMaterial ||
          mat instanceof T.MeshBasicMaterial
        )
          continue;
        const key = mat.customProgramCacheKey() + String(mat.userData.surface);
        const original = mat.onBeforeCompile.bind(mat);
        csm.setupMaterial(mat);
        mat.addEventListener("dispose", release);
        const setup = mat.onBeforeCompile.bind(mat);
        mat.customProgramCacheKey = () => key;
        mat.onBeforeCompile = (shader, renderer) => {
          original(shader, renderer);
          setup(shader, renderer);
          if (mat.userData.surface) apply(shader, mat.userData.surface);
        };
      }
    });
  register(scene);
  scene.userData.lightAddedMeshes = register;
  return detail;
}
export function desktop(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  sun: T.DirectionalLight,
  renderer: T.WebGLRenderer,
) {
  const { compose, target } = screenPass(renderer, camera);
  if (scene.userData.streamingGate) {
    scene.userData.completeGrass = grass;
    scene.userData.loadDistrictShaders = () => loadDistrictShaders(scene, camera, renderer, target);
  } else grass(scene);
  const { csm, detail } = shadows(scene, camera, sun, renderer);
  // Near shadows follow the player every frame. Reuse the two larger
  // maps briefly on a steady view. Turns, teleports, new meshes and sun
  // changes refresh all three immediately, at their original resolution.
  const projection = new T.Matrix4();
  const view = camera.quaternion.clone();
  const eye = camera.position.clone();
  const direction = new T.Vector3();
  let frame = 0,
    objects = 0;
  const distant = csm.lights.slice(1);
  for (const light of distant) light.shadow.autoUpdate = false;
  return (sky: () => void) => {
    camera.updateMatrixWorld();
    detail.update(camera, renderer.domElement.height);
    const resized = !projection.equals(camera.projectionMatrix);
    if (resized) {
      projection.copy(camera.projectionMatrix);
      csm.maxFar = camera.near > 20 ? 2280 : camera.near > 10 ? 1550 : 430;
      csm.updateFrustums();
    }
    csm.lightDirection.copy(sunVector).negate();
    for (const light of csm.lights) {
      light.color.copy(sun.color);
      light.intensity = sun.intensity;
    }
    const refresh =
      resized ||
      !direction.equals(sunVector) ||
      objects !== scene.children.length ||
      camera.position.distanceToSquared(eye) > 9 ||
      camera.quaternion.angleTo(view) > 0.03;
    if (refresh) {
      direction.copy(sunVector);
      objects = scene.children.length;
      view.copy(camera.quaternion);
      eye.copy(camera.position);
    }
    for (let i = 0; i < distant.length; i++) {
      const shadow = distant[i]!.shadow;
      // Stagger the 18–92 m and 92–430 m ranges. Three keeps each
      // depth map paired with its shadow.matrix until the next render.
      shadow.needsUpdate = refresh || !shadow.map || (i === 0 ? frame % 3 === 1 : frame % 6 === 3);
    }
    frame++;
    csm.update();
    sky();
    compose(scene);
  };
}
