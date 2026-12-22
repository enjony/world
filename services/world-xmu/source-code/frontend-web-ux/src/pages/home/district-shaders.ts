import * as T from "three";
import { prepareSign } from "./signs";

// Prime only the materials in the player's view. The renderer still handles
// other shader variants when the camera moves or a different mesh uses them.
export function prepareDistrict(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  renderer: T.WebGLRenderer,
  target: T.WebGLRenderTarget | null = null,
) {
  return (district: T.Scene) => {
    if (renderer.getContext().isContextLost()) return;
    camera.updateMatrixWorld();
    const clip = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    district.updateMatrixWorld();
    const materials = new Set<T.Material | T.Material[]>();
    const visible = new T.Group();
    district.traverseVisible((mesh) => {
      if (
        !(mesh instanceof T.Mesh) ||
        mesh.children.length ||
        materials.has(mesh.material) ||
        !mesh.layers.test(camera.layers) ||
        (mesh.frustumCulled && !mesh.intersectsFrustum(clip))
      )
        return;
      materials.add(mesh.material);
      // compile() only traverses this short-lived list. Calling add() here
      // would take the real mesh away from its parent in the staged district.
      visible.children.push(mesh);
    });
    if (!visible.children.length) return;

    // The desktop pass draws to a linear target. Compiling for the default
    // framebuffer instead creates a different program for the same material.
    const previous = renderer.getRenderTarget();
    try {
      if (previous !== target) renderer.setRenderTarget(target);
      renderer.compile(visible, camera, scene);
    } finally {
      if (previous !== target) renderer.setRenderTarget(previous);
    }
    return visible;
  };
}

// Use the same visible materials for linking and painting. Yield after mesh
// registration and again before uploading textures so the gate can still draw.
export function stageDistrict(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  renderer: T.WebGLRenderer,
  target: T.WebGLRenderTarget | null = null,
) {
  const compile = prepareDistrict(scene, camera, renderer, target);
  return async (district: T.Scene) => {
    await new Promise(requestAnimationFrame);
    const visible = compile(district);
    if (!visible) return;
    await new Promise(requestAnimationFrame);
    if (renderer.getContext().isContextLost()) return;
    const uploaded = new Set<T.Texture>();
    let last = performance.now();
    for (const mesh of visible.children) {
      if (!(mesh instanceof T.Mesh)) continue;
      prepareSign(mesh, camera, renderer.domElement.height);
      const texture = mesh.material.map;
      if (!(texture instanceof T.CanvasTexture) || uploaded.has(texture)) continue;
      uploaded.add(texture);
      renderer.initTexture(texture);
      if (performance.now() - last > 4) {
        await new Promise(requestAnimationFrame);
        if (renderer.getContext().isContextLost()) return;
        last = performance.now();
      }
    }
  };
}
