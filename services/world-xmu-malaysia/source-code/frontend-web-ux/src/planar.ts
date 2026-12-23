import * as T from "three";
import type { Light } from "./light";

// One clipped view per reflector. Project the very same view that populated
// the texture, even when we can reuse its pixels for a few stationary frames.
export function planar(name: string, width: number, small: boolean, clipOffset = 0.016) {
  const camera = new T.PerspectiveCamera();
  camera.name = name;
  const transform = new T.Matrix4();
  const target = new T.WebGLRenderTarget(width, Math.round(width * 0.625), { depthBuffer: true });
  const eye = new T.Vector3(),
    facing = new T.Vector3(),
    up = new T.Vector3();
  const previousEye = new T.Vector3(Infinity, 0, 0),
    previousFacing = new T.Vector3();
  const plane = new T.Plane(),
    clip = new T.Vector4(),
    corner = new T.Vector4();
  let last = -Infinity,
    aspect = 0,
    lastVersion = -1,
    lastDusk = -1,
    lastFov = 0;
  function capture(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    source: T.PerspectiveCamera,
    now: number,
    light: Light,
    origin: T.Vector3,
    normal: T.Vector3,
  ) {
    const dusk = light.uniforms.uNight.value;
    source.getWorldDirection(facing);
    const moved = source.position.distanceToSquared(previousEye);
    const rotated = facing.distanceToSquared(previousFacing);
    // A stopped clock still needs a fresh view of newly loaded details.
    const cut =
      lastVersion !== light.reflectionVersion ||
      aspect !== source.aspect ||
      lastFov !== source.fov ||
      Math.abs(lastDusk - dusk) > 0.04 ||
      now < last ||
      moved > 2.25 ||
      rotated > 0.0064;
    if (
      !cut &&
      (now - last < 1 / (small ? 20 : 35) ||
        (moved < 0.0004 && rotated < 0.000001 && now - last < 0.2))
    )
      return;
    lastVersion = light.reflectionVersion;
    aspect = source.aspect;
    lastFov = source.fov;
    lastDusk = dusk;
    last = now;
    previousEye.copy(source.position);
    previousFacing.copy(facing);
    plane.setFromNormalAndCoplanarPoint(normal, origin);
    eye.copy(source.position).addScaledVector(normal, -2 * plane.distanceToPoint(source.position));
    facing.reflect(normal);
    up.set(0, 1, 0).applyQuaternion(source.quaternion).reflect(normal);
    camera.position.copy(eye);
    camera.up.copy(up);
    camera.lookAt(facing.add(eye));
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(source.projectionMatrix);
    transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // Oblique near plane. Geometry beyond the reflecting plane cannot leak
    // through from the lake bed or the inside of a building.
    plane.constant += clipOffset;
    plane.applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = camera.projectionMatrix.elements;
    corner.set(
      (Math.sign(clip.x) + e[8]!) / e[0]!,
      (Math.sign(clip.y) + e[9]!) / e[5]!,
      -1,
      (1 + e[10]!) / e[14]!,
    );
    clip.multiplyScalar(2 / clip.dot(corner));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(prev);
    }
  }
  return { texture: target.texture, transform, capture };
}
