import * as T from "three";

// The Blender sash occupies a unit cube before instance scaling. At a
// distance only its outline and the average tint of glass and trim resolve.
function distantSash() {
  // Matched against full sashes across daylight, aerial and night views
  // on both desktop and mobile. Vertex colour multiplies each instance tint.
  const shape = new T.BoxGeometry();
  shape.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(shape.getAttribute("position").count * 3).fill(0.58), 3),
  );
  return shape;
}
export function windowDetail() {
  const distant = distantSash();
  const windows: { mesh: T.InstancedMesh; original: T.BufferGeometry; bounds: T.Box3 }[] = [];
  return {
    add(mesh: T.InstancedMesh, bounds: T.Box3) {
      windows.push({ mesh, original: mesh.geometry, bounds });
    },
    update(camera: T.PerspectiveCamera, height: number, photo: boolean) {
      // Keep every close-up and photo at full resolution. The camera can
      // cross a building block in flight or jump to it in the same frame.
      const limit = Math.max(150, height * camera.projectionMatrix.elements[5] * 0.07);
      for (const { mesh, original, bounds } of windows) {
        mesh.geometry =
          !photo && bounds.distanceToPoint(camera.position) > limit ? distant : original;
      }
    },
  };
}
