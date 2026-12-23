import * as T from "three";
import { planar } from "./planar";
import {
  origin,
  offset,
  canteens,
  inverse,
  distance,
  type Canteen,
  type Point,
  type Pose,
} from "./survey";
import type { Kit } from "./kit";
import type { Light } from "./light";

export { walkFacades } from "./walk-facades";
export { lakeReflection } from "./lake-reflection";

// A local tangent plane for the entrance bays of each façade. The curved
// D6 arcade fades back to the distant sky reflection outside the centre.
function portal(base: Pose, z: number, halfWidth: number) {
  const center = offset(base, 0, z + 0.056);
  const position = new T.Vector3(center.x, 2.75, center.z);
  const normal = new T.Vector3(Math.sin(center.yaw), 0, Math.cos(center.yaw));
  const bounds = new T.Sphere(position, halfWidth);
  return { position, normal, bounds };
}
const doors = [
  portal(origin, -3.055, 11),
  ...canteens.map((h) => portal(h.base, h.front, h.code === "D6" ? 8.8 : 19)),
];

type Eye = Point & { y: number };
function reveal(site: Canteen, eye: Eye) {
  if (eye.y >= 10) return 0;
  let depth: number;
  if (site.code === "D6") depth = 42 - distance(site.base, eye);
  else {
    const { x, z } = inverse(site.base, eye);
    depth = Math.min(
      12 * (z - site.front + 1),
      27 - Math.hypot(Math.max(0, Math.abs(x) - 20), z - site.front),
    );
  }
  return T.MathUtils.smoothstep(depth, 0, 12) * (1 - T.MathUtils.smoothstep(eye.y, 5, 10));
}

export function entrances(
  light: Light,
  small: boolean,
  parts: Kit,
  buildings: T.Group,
  exterior: T.Group,
  redraw: () => void,
) {
  // The round hall has a window on every side. Only the front of
  // Ling Yun opens onto the steps. Keep each shell until its own
  // room is ready. A failed request can be retried on re-entry.
  const dining = canteens.map((site) => {
    const shell = buildings.getObjectByName(site.code + " shell");
    if (!(shell instanceof T.Mesh)) throw Error("Missing shell for " + site.code);
    let room: ReturnType<typeof import("./canteen").canteen> | undefined;
    let pending: Promise<void> | undefined;
    let failed = false;
    return {
      approach(eye: Eye) {
        if (room) return;
        if (!reveal(site, eye)) {
          failed = false;
          return;
        }
        if (failed) return;
        return (pending ??= import("./canteen")
          .then(({ canteen }) => {
            room = canteen(site, parts, light, shell);
            exterior.add(room.group);
          })
          .catch((error) => {
            failed = true;
            console.warn("Could not show " + site.code + " interior", error);
          })
          .finally(() => {
            pending = undefined;
            redraw();
          }));
      },
      show(eye?: Eye) {
        room?.show(eye ? reveal(site, eye) : 0);
      },
    };
  });
  function approach(eye: Eye) {
    for (const hall of dining) {
      const load = hall.approach(eye);
      if (load) return load;
    }
  }
  function show(eye?: Eye) {
    for (const hall of dining) hall.show(eye);
  }
  const projection = planar("Glass reflection", small ? 396 : 736, small);
  const { uPane, uPanePlane, uPaneMatrix, uPaneAmount, uLayer } = light.uniforms;
  const fallback = uPane.value;
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4();
  const delta = new T.Vector3();
  function reset() {
    show();
    uPaneAmount.value = 0;
    uPane.value = fallback;
  }
  function reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    now: number,
  ) {
    if (uLayer.value !== 0 && uLayer.value !== 7 && uLayer.value !== 5) return;
    const reach = small ? 20 : 38;
    for (const { position, normal, bounds } of doors) {
      const d = delta.subVectors(camera.position, position).length();
      if (d >= reach || delta.dot(normal) < 0.1) continue;
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!frustum.setFromProjectionMatrix(matrix).intersectsSphere(bounds)) continue;
      projection.capture(renderer, scene, camera, now, light, position, normal);
      uPane.value = projection.texture;
      uPanePlane.value.set(normal.x, normal.y, normal.z, -normal.dot(position));
      uPaneAmount.value = 1 - T.MathUtils.smoothstep(d, reach * 0.6, reach);
      uPaneMatrix.value.copy(projection.transform);
      return;
    }
  }
  return { reset, reflect, approach, show };
}
