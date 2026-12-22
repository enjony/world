import type { PerspectiveCamera } from "three";
import { fieldLevel } from "./heightmap";
import { terrainHeight } from "./relief";
import { stand } from "./shangxian";

export const detailDistances = {
  "jiannan-eaves": 155,
  "qunxian-carvings": 116,
  "songen-bays": 190,
  "furong-arcade": 118,
} as const;
export const detailHysteresis = 0.08;
export const hallBase = fieldLevel + stand.top - 3.48;

// The aerial map reports its ground target as the visit point. Test the eye
// against the same entry distance as Three's LOD before requesting any bytes.
export function detailInRange(
  camera: Pick<PerspectiveCamera, "position" | "zoom">,
  name: string,
  x: number,
  z: number,
) {
  if (!Object.hasOwn(detailDistances, name)) return true;
  const far = detailDistances[name as keyof typeof detailDistances];
  const y = name === "jiannan-eaves" ? hallBase : terrainHeight(x, z);
  const eye = camera.position;
  return Math.hypot(eye.x - x, eye.y - y, eye.z - z) < far * (1 - detailHysteresis) * camera.zoom;
}
