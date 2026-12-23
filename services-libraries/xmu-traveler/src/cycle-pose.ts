import { Vector3 } from "three";
import type { Journey } from "./journey";

export function steering(j: Journey) {
  return -j.bikeSteer * (0.43 - 0.28 * Math.min(1, j.speed / 13));
}
export function lean(j: Journey) {
  return -0.058 * j.bikeSteer * Math.min(1, j.speed / 8);
}
// Shared anchor points in the bicycle frame, forward along -Z.
export function pedal(side: number, angle: number, output: Vector3) {
  return output.set(
    side * 0.162,
    0.325 + side * 0.158 * Math.cos(angle),
    0.06 + side * 0.158 * Math.sin(angle),
  );
}
export function grip(side: number, angle: number, output: Vector3) {
  const x = side * 0.279,
    z = 0.044;
  return output.set(
    x * Math.cos(angle) + z * Math.sin(angle),
    1.214,
    z * Math.cos(angle) - x * Math.sin(angle) - 0.555,
  );
}
