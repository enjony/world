// Building centres are distinct from the playable arrival points. Keep the
// map and the five sky projections independent of the street geometry.
import type { Place } from "../geography";

export const axes = {
  "ms-25": { x: 9520.77, z: 5466.89, angle: -0.349 },
  "ms-26": { x: 9651.48, z: 5421.07, angle: -0.345 },
  zhongmeng: { x: 9456.84, z: 6965.33, angle: Math.PI / 2 - 0.48 },
};
export function officeAxis(id: string) {
  return Object.hasOwn(axes, id) ? axes[id as keyof typeof axes] : undefined;
}
export function mapCentre(place: Place) {
  const centre = place.id === "creative-park" ? { x: 9003.25, z: 5593.875 } : officeAxis(place.id);
  return centre ? { ...place, x: centre.x, z: centre.z } : place;
}
