import * as T from "three";
import { leaf, fineLeaf, frond } from "./plants";

// A window in the campus export uses 100 triangles, mostly for mullions.
// Choose detail per existing spatial batch. Only the GPU geometry changes.
// Instance transforms, colours, roof indices and collision data stay intact.
export function distanceDetail() {
  const pane = new T.BoxGeometry();
  pane.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      new Float32Array(pane.getAttribute("position").count * 3).fill(0.59),
      3,
    ),
  );
  const palm = frond(8);
  const batches: {
    mesh: T.InstancedMesh;
    full: T.BufferGeometry;
    far: T.BufferGeometry;
    cast: boolean;
    bounds: T.Sphere;
  }[] = [];
  const known = new WeakSet<T.InstancedMesh>();
  function add(mesh: T.InstancedMesh) {
    if (
      known.has(mesh) ||
      !mesh.visible ||
      !mesh.count ||
      mesh.instanceMatrix.usage !== T.StaticDrawUsage
    )
      return;
    const shape = mesh.geometry;
    const small =
      mesh.userData.kind === "window" ? pane : shape === leaf || shape === fineLeaf ? palm : null;
    if (!small) return;
    known.add(mesh);
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    mesh.updateWorldMatrix(true, false);
    batches.push({
      mesh,
      full: shape,
      far: small,
      cast: mesh.castShadow,
      bounds: mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld),
    });
  }
  function update(camera: T.PerspectiveCamera, height: number) {
    // Project the ~15 cm frame detail using the actual lens, including
    // telephoto and 4K capture. Hysteresis prevents flicker on a boundary.
    const pixels = height * 0.5 * camera.projectionMatrix.elements[5];
    for (const { mesh, full, far, cast, bounds } of batches) {
      const detail = mesh.geometry === full ? 0.19 : 0.15;
      const threshold = Math.max(mesh.geometry === full ? 190 : 170, pixels * detail);
      const useFar = bounds.distanceToPoint(camera.position) > threshold;
      if (useFar === (mesh.geometry === far)) continue;
      mesh.geometry = useFar ? far : full;
      mesh.castShadow = cast && !(useFar && far === pane);
    }
  }
  return { add, update };
}
