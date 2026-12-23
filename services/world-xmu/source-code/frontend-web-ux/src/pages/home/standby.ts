import * as T from "three";
import type { Game } from "./game";
import { terrainHeight, tunnelFloor } from "./relief";

// The crowd and buses still advance while the camera stays put. A passing
// actor can enter the picture, or shorten the chase camera, without input.
export function standby(camera: T.PerspectiveCamera, game: Game, high: boolean) {
  const eye = new T.Vector3();
  const look = new T.Quaternion();
  const clip = new T.Matrix4();
  const frustum = new T.Frustum();
  const bounds = new T.Sphere();
  let fov = 0;
  let redraw = false;
  return (settled: boolean, photo: boolean, height: number) => {
    if (!settled) {
      fov = 0;
      return false;
    }
    if (
      eye.distanceToSquared(camera.position) > 1e-6 ||
      look.angleTo(camera.quaternion) > 1e-5 ||
      Math.abs(fov - camera.fov) > 0.0001
    ) {
      eye.copy(camera.position);
      look.copy(camera.quaternion);
      fov = camera.fov;
      camera.updateMatrixWorld();
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(clip);
      return false;
    }
    // Draw the last frame after an actor stops or leaves the picture.
    const final = redraw;
    redraw = false;
    const crowd = game.crowd;
    if (!crowd) return true;
    // Match the rendering ranges in pedestrians and transit. Photograph
    // mode holds pedestrians in place but keeps the traffic moving.
    if (!photo) {
      const range = Math.max(
        high ? 346 : 260,
        height * camera.projectionMatrix.elements[5] * 0.375,
      );
      bounds.radius = 1.6;
      for (const p of crowd.people) {
        if ((eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 > range * range) continue;
        bounds.center.set(p.x, p.tunnel ? tunnelFloor + 1 : terrainHeight(p.x, p.z) + 0.87, p.z);
        if (frustum.intersectsSphere(bounds)) {
          redraw = true;
          return false;
        }
      }
    }
    const range = high ? 650 : 365;
    bounds.radius = 8;
    for (const bus of crowd.buses ?? []) {
      if (bus.away || (bus.speed === 0 && bus.previous === bus.s)) continue;
      const { x, y, z } = bus.pose;
      if ((eye.x - x) ** 2 + (eye.z - z) ** 2 > range * range) continue;
      bounds.center.set(x, y + 1.65, z);
      if (frustum.intersectsSphere(bounds)) {
        redraw = true;
        return false;
      }
    }
    return !final;
  };
}
