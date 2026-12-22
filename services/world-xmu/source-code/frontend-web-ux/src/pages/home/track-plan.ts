import { map, span } from "./geography";

// The survey records the pitch. The six rubber lanes extend beyond its
// outline. Use the same straights and semicircles for rendering and steps.
function oval(id: number, north: boolean) {
  const { x, z } = span(map.fields.find(([way]) => way === id)![1]);
  const angle = north ? -1.12 : 0.19;
  const length = north ? 41 : 55;
  const radius = north ? 31 : 34;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return {
    x,
    z,
    north,
    angle,
    length,
    radius,
    point(forward: number, lateral: number) {
      return { x: x + cos * forward - sin * lateral, z: z + sin * forward + cos * lateral };
    },
    ground(px: number, pz: number) {
      const u = px - x,
        v = pz - z;
      const along = Math.abs(u * cos + v * sin);
      const across = v * cos - u * sin;
      const r = Math.hypot(Math.max(0, along - length), across);
      if (r < radius) return "grass";
      if (r <= radius + lanes * laneWidth) return "track";
    },
  };
}
export const lanes = 6,
  laneWidth = 1.16;
export const shangxian = oval(1485932619, false);
export const tracks = [shangxian, oval(1485989280, true)];
