import * as T from "three";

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
        (mesh.frustumCulled && !clip.intersectsObject(mesh))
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
  };
}
