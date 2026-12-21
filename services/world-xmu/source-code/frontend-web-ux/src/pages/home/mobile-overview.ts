import * as T from "three";

// The island-wide map is rendered at a very different scale to street views.
// Cull sub-pixel trim from static batches once. Never rewrite the matrices or
// triangles used by roof landings, and leave moving meshes alone.
export function mobileOverview(scene: T.Scene, sun: T.DirectionalLight) {
  const originals: T.InstancedMesh[] = [];
  const groups = new Map<T.Object3D, T.Group>();
  const windowPane = new T.BoxGeometry();
  windowPane.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      new Float32Array(windowPane.getAttribute("position").count * 3).fill(0.59),
      3,
    ),
  );
  const bounds = new T.Vector3();
  const matrix = new T.Matrix4();
  const color = new T.Color();
  const batch = (mesh: T.InstancedMesh) => {
    if (
      !mesh.visible ||
      mesh.count < 24 ||
      mesh.instanceMatrix.usage !== T.StaticDrawUsage ||
      !mesh.parent
    )
      return;
    const kind = mesh.userData.kind;
    const shape = mesh.geometry;
    if (!shape.boundingBox) shape.computeBoundingBox();
    shape.boundingBox!.getSize(bounds);
    const keep: number[] = [];
    const pane = kind === "window";
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const e = matrix.elements;
      const x = bounds.x * Math.hypot(e[0], e[1], e[2]);
      const y = bounds.y * Math.hypot(e[4], e[5], e[6]);
      const z = bounds.z * Math.hypot(e[8], e[9], e[10]);
      // Long painted court lines, roofs and all larger wall faces survive.
      if (pane || Math.max(x * y, y * z, x * z) >= 1.5 || Math.max(x, y, z) > 11) keep.push(i);
    }
    if (!pane && keep.length === mesh.count) return;
    originals.push(mesh);
    if (!keep.length) return;
    const proxy = new T.InstancedMesh(pane ? windowPane : shape, mesh.material, keep.length);
    proxy.position.copy(mesh.position);
    proxy.quaternion.copy(mesh.quaternion);
    proxy.scale.copy(mesh.scale);
    proxy.receiveShadow = mesh.receiveShadow;
    proxy.castShadow = !pane && mesh.castShadow;
    for (const [j, i] of keep.entries()) {
      mesh.getMatrixAt(i, matrix);
      proxy.setMatrixAt(j, matrix);
      if (mesh.instanceColor) {
        mesh.getColorAt(i, color);
        proxy.setColorAt(j, color);
      }
    }
    if (!groups.has(mesh.parent)) groups.set(mesh.parent, new T.Group());
    groups.get(mesh.parent)!.add(proxy);
  };
  scene.traverseVisible((m) => {
    if (m instanceof T.InstancedMesh) batch(m);
  });
  for (const [parent, group] of groups) {
    group.visible = false;
    parent.add(group);
  }
  const light = new T.Vector3();
  let far = false;
  let radius = 0;
  return (range: number) => {
    const use = range > 0;
    if (use !== far) {
      for (const mesh of originals) mesh.visible = !use;
      for (const group of groups.values()) group.visible = use;
      far = use;
      sun.shadow.autoUpdate = !use;
    }
    // Orbiting around a fixed target does not move the sun's projection.
    if (range !== radius || !light.equals(sun.position) || !sun.shadow.map) {
      radius = range;
      light.copy(sun.position);
      sun.shadow.needsUpdate = true;
    }
  };
}
