import * as T from "three";
import { leaf, fineLeaf, frond } from "./plants";
import { distantShapes } from "./detail-shapes";

// Build a separate render batch for the distant view. A landing or a
// collision probe still sees the original mesh and its stable instance IDs.
function distantBatch(mesh: T.InstancedMesh, shape: T.BufferGeometry) {
  if (!mesh.parent) return;
  const filter = mesh.count >= 32 && (mesh.userData.trim || mesh.userData.kind === "block");
  const keep: number[] = [];
  if (filter) {
    const full = mesh.geometry;
    if (!full.boundingBox) full.computeBoundingBox();
    const size = full.boundingBox!.getSize(new T.Vector3());
    const m = new T.Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      const e = m.elements;
      const x = size.x * Math.sqrt(e[0] ** 2 + e[1] ** 2 + e[2] ** 2);
      const y = size.y * Math.sqrt(e[4] ** 2 + e[5] ** 2 + e[6] ** 2);
      const z = size.z * Math.sqrt(e[8] ** 2 + e[9] ** 2 + e[10] ** 2);
      // Keep all long lines and large surfaces, including flat roofs.
      if (Math.max(x, y, z) > 5 || Math.max(x * y, y * z, x * z) > 0.24) keep.push(i);
    }
  }
  const reduce = filter && keep.length < mesh.count;
  if (!reduce && mesh.geometry === shape) return;
  const proxy = new T.InstancedMesh(shape, mesh.material, reduce ? keep.length : 0);
  if (reduce) {
    const matrix = new T.Matrix4(),
      color = new T.Color();
    for (let i = 0; i < keep.length; i++) {
      mesh.getMatrixAt(keep[i]!, matrix);
      proxy.setMatrixAt(i, matrix);
      if (mesh.instanceColor) {
        mesh.getColorAt(keep[i]!, color);
        proxy.setColorAt(i, color);
      }
    }
  } else {
    proxy.count = mesh.count;
    proxy.instanceMatrix = mesh.instanceMatrix;
    proxy.instanceColor = mesh.instanceColor;
  }
  proxy.position.copy(mesh.position);
  proxy.quaternion.copy(mesh.quaternion);
  proxy.scale.copy(mesh.scale);
  proxy.castShadow = mesh.castShadow;
  proxy.receiveShadow = mesh.receiveShadow;
  proxy.visible = false;
  return proxy;
}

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
  const batches = new Map<
    T.InstancedMesh,
    {
      mesh: T.InstancedMesh;
      full: T.BufferGeometry;
      far: T.BufferGeometry;
      cast: boolean;
      proxy?: T.InstancedMesh;
      bounds: T.Sphere;
    }
  >();
  const proxies = new WeakSet<T.InstancedMesh>();
  // Gate batches retire when the district takes over. Their proxies own
  // instance resources but share geometry and materials with the scene.
  function release({ target }: T.Event<"dispose", T.InstancedMesh>) {
    const proxy = batches.get(target)?.proxy;
    batches.delete(target);
    target.removeEventListener("dispose", release);
    proxy?.removeFromParent();
    proxy?.dispose();
  }
  function add(mesh: T.InstancedMesh) {
    if (
      batches.has(mesh) ||
      proxies.has(mesh) ||
      !mesh.visible ||
      !mesh.count ||
      mesh.instanceMatrix.usage !== T.StaticDrawUsage
    )
      return;
    const shape = mesh.geometry;
    const small =
      mesh.userData.kind === "window" ? pane : shape === leaf || shape === fineLeaf ? palm : null;
    const proxy = small ? undefined : distantBatch(mesh, distantShapes.get(shape) ?? shape);
    if (!small && !proxy) return;
    if (proxy) proxies.add(proxy);
    mesh.addEventListener("dispose", release);
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    mesh.updateWorldMatrix(true, false);
    batches.set(mesh, {
      mesh,
      full: shape,
      far: small ?? shape,
      proxy,
      cast: mesh.castShadow,
      bounds: mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld),
    });
  }
  function update(camera: T.PerspectiveCamera, height: number) {
    // Project the ~15 cm frame detail using the actual lens, including
    // telephoto and 4K capture. Hysteresis prevents flicker on a boundary.
    const pixels = height * 0.5 * camera.projectionMatrix.elements[5];
    for (const { mesh, full, far, cast, bounds, proxy } of batches.values()) {
      if (proxy) {
        if (!mesh.parent) {
          proxy.removeFromParent();
          if (proxy.visible) {
            proxy.visible = false;
            mesh.visible = true;
          }
          continue;
        }
        const threshold = proxy.visible
          ? Math.max(195, pixels * 0.28)
          : Math.max(220, pixels * 0.34);
        const use = bounds.distanceToPoint(camera.position) > threshold;
        // A batch made entirely of small trim has no distant instances.
        // Attaching it would compile the masonry shader without its colour attribute.
        if (use && proxy.count && proxy.parent !== mesh.parent) mesh.parent.add(proxy);
        if (proxy.visible !== use) {
          proxy.visible = use;
          mesh.visible = !use;
        }
        continue;
      }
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
