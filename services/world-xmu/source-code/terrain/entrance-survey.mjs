// Fit only the kit's door and canopy, not the main walls. Matching all three
// course centres in the Blender master excludes towers with bespoke fronts.
import { map } from "../frontend-web-ux/src/pages/home/geography";
import {
  bayWidth,
  frontagePlan,
  porchLevel,
  publicPorch,
} from "../frontend-web-ux/src/pages/home/porch-plan";

export function entranceSurvey(groups, origins) {
  const kits = new Map();
  const fronts = new Map();
  for (const [id, h, outline] of map.buildings) {
    if (id === 1289670438 || h < 6 || id === 152570634 || id === 560033648) continue;
    const name = "OSM " + id;
    const faces = frontagePlan(outline, bayWidth(id)).filter((f) => f.entry);
    fronts.set(
      name,
      faces.map((f) => ({
        ...f,
        active: publicPorch(id, f) === f.door,
        co: Math.cos(f.yaw),
        si: Math.sin(f.yaw),
        count: 0,
      })),
    );
  }
  const uv = (f, x, z) => [
    (x - f.x) * f.co - (z - f.z) * f.si - f.door,
    (x - f.x) * f.si + (z - f.z) * f.co,
  ];
  const tread = (u, v, h) => {
    if (Math.abs(u) > 0.006) return false;
    for (let j = 0; j < 3; j++)
      if (Math.abs(v - 1.343 + j * 0.306) < 0.006 && Math.abs(h - 0.049 - j * 0.101) < 0.006)
        return true;
    return false;
  };
  for (const group of groups)
    for (const [name, [x, y, z]] of group) {
      for (const f of fronts.get(name) ?? []) {
        const [u, v] = uv(f, x, z);
        if (tread(u, v, y - origins.get(name))) f.count++;
      }
    }
  let doors = 0;
  for (const [name, faces] of fronts) {
    const matches = faces.filter((f) => f.count === 3);
    if (matches.length) {
      doors += matches.length;
      kits.set(
        name,
        matches.map((f) => ({ ...f, shift: porchLevel(f) - origins.get(name) })),
      );
    }
  }
  console.log("Fitted entrance kits", doors, "in lots", kits.size);
  return function doorway(name, x, z, y) {
    for (const f of kits.get(name) ?? []) {
      const [u, v] = uv(f, x, z);
      const h = y - origins.get(name);
      if (
        tread(u, v, h) ||
        (Math.abs(u) < 0.006 && Math.abs(v - 4.17) < 0.006 && Math.abs(h + 0.02) < 0.006)
      )
        return null;
      if (Math.abs(u + f.door) < 0.006 && Math.abs(v - 0.85) < 0.006 && Math.abs(h + 0.047) < 0.006)
        return null;
      if (Math.abs(u) < 1.9 && v > 0.298 && v < 1.22 && h > 0.39 && h < 3.81)
        return f.active ? f.shift : null;
    }
  };
}
