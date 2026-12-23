import * as T from "three";
export function surface(model) {
  model.updateMatrixWorld(true);
  // Index static triangles in XZ cells. Share the original vertex buffers and
  // preserve mesh and triangle order for equal-height intersections.
  const size = 32;
  const ready = new Map<string, T.Mesh[]>();
  const sources: { mesh: T.Mesh; bounds: T.Box3; groups?: Map<string, number[]> }[] = [];
  model.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.visualProxy) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    sources.push({ mesh, bounds: bounds.expandByScalar(1e-6) });
  });
  const point = new T.Vector3();
  const box = new T.Box3();
  function partition(mesh: T.Mesh) {
    const { index, attributes } = mesh.geometry;
    const count = index?.count ?? attributes.position.count;
    const groups = new Map<string, number[]>();
    for (let i = 0; i < count; i += 3) {
      box.makeEmpty();
      for (let j = i; j < i + 3; j++) {
        const vertex = index ? index.getX(j) : j;
        point.fromBufferAttribute(attributes.position, vertex).applyMatrix4(mesh.matrixWorld);
        box.expandByPoint(point);
      }
      box.expandByScalar(1e-6);
      for (let u = Math.floor(box.min.x / size); u <= Math.floor(box.max.x / size); u++) {
        for (let v = Math.floor(box.min.z / size); v <= Math.floor(box.max.z / size); v++) {
          const id = u + "," + v;
          if (!groups.has(id)) groups.set(id, []);
          const indices = groups.get(id)!;
          for (let j = i; j < i + 3; j++) indices.push(index ? index.getX(j) : j);
        }
      }
    }
    return groups;
  }
  // Only partition a mesh when a visited cell overlaps its world bounds.
  function candidatesFor(u: number, v: number) {
    const id = u + "," + v;
    const cached = ready.get(id);
    if (cached) return cached;
    const meshes: T.Mesh[] = [];
    for (const source of sources) {
      const { mesh, bounds } = source;
      if (
        bounds.max.x < u * size ||
        bounds.min.x >= (u + 1) * size ||
        bounds.max.z < v * size ||
        bounds.min.z >= (v + 1) * size
      )
        continue;
      const count = mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
      if (count <= 120) {
        meshes.push(mesh);
        continue;
      }
      source.groups ??= partition(mesh);
      const indices = source.groups.get(id);
      if (!indices) continue;
      source.groups.delete(id);
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", mesh.geometry.attributes.position);
      geometry.setIndex(indices);
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      geometry.boundingSphere = mesh.geometry.boundingSphere;
      const part = new T.Mesh(geometry, mesh.material);
      part.name = mesh.name;
      part.matrixWorld.copy(mesh.matrixWorld);
      meshes.push(part);
    }
    ready.set(id, meshes);
    return meshes;
  }
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const floor = (x: number, z: number) => {
    ray.ray.origin.set(x, 140, z);
    const candidates = candidatesFor(Math.floor(x / size), Math.floor(z / size));
    if (!candidates.length) return null;
    const hit = ray
      .intersectObjects<T.Mesh<T.BufferGeometry, T.Material>>(candidates, false)
      // Painted center lines are raised for visibility in the GLB, not physical steps.
      .find((o) => !o.object.name.startsWith("EastLintel") && o.object.material.name !== "fff9db");
    if (
      !hit ||
      hit.object.name === "GateMarker" ||
      hit.object.material.name === "51baba" ||
      hit.object.name.startsWith("BridgeRail")
    )
      return null;
    const h = hit.point.y;
    if (hit.object.name.startsWith("XA01") && h > 10 && Math.abs(z - 310) < 6) {
      if ([306, 329, 367, 432, 470, 493].some((a) => Math.abs(x - (a - 500) / 2) < 3)) return null;
      return 0.4 + (model.userData.elevation?.(x, z) ?? 0);
    }
    return h;
  };

  // Cast the centre and both shoulders of the chase camera. A centre ray
  // alone can slip into a recessed window and leave its frame over the player.
  const sight = new T.Raycaster();
  const shoulder = new T.Vector3();
  const hits: T.Intersection[] = [];
  const padding = 0.26;
  function clearance(anchor: T.Vector3, end: T.Vector3) {
    const { direction, origin } = sight.ray;
    direction.subVectors(end, anchor);
    let limit = direction.length();
    if (!limit) return 0;
    direction.normalize();
    shoulder.set(direction.z, 0, -direction.x).setLength(padding);
    // Each offset ray may enter an adjacent cell even on a short orbit.
    for (let side = -1; side <= 1; side++) {
      origin.copy(anchor).addScaledVector(shoulder, side);
      const x = end.x + shoulder.x * side;
      const z = end.z + shoulder.z * side;
      for (
        let u = Math.floor(Math.min(origin.x, x) / size);
        u <= Math.floor(Math.max(origin.x, x) / size);
        u++
      )
        for (
          let v = Math.floor(Math.min(origin.z, z) / size);
          v <= Math.floor(Math.max(origin.z, z) / size);
          v++
        ) {
          sight.far = limit + padding;
          hits.length = 0;
          const hit = sight.intersectObjects(candidatesFor(u, v), false, hits)[0];
          if (hit) limit = Math.min(limit, Math.max(0, hit.distance - padding));
          if (!limit) return 0;
        }
    }
    return limit;
  }
  return Object.assign(floor, { clearance });
}
