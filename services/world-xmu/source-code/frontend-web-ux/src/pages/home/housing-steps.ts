import type { Block } from "./east-plan";
import type { Campus } from "./campus";
import { approach, entranceArea, gradeAt } from "./campus-approaches";
import { walks } from "./walk-surfaces";

// Local +Z points from the wall to the street. Keep the sill high enough
// for the uphill end of the paving, and continue the support down to grade.
// The same threshold feeds both the closed entrance and the last tread.
function sill(
  c: Campus,
  u: number,
  lip: number,
  front: number,
  width: number,
  top: number,
  minimum: number,
) {
  const h = Math.max(
    top,
    gradeAt(c, u, lip) + 0.095,
    gradeAt(c, u, front) + 0.14,
    gradeAt(c, u, front + 1.1) + 0.065,
  );
  const y = h - c.base!;
  const landing = lip - 0.08;
  c.support(u, y - 0.1, lip - landing / 2, width, 0.2, landing, "#ab9c89");
  walks(c).landing(c, u, lip - landing / 2, width, landing, h);
  approach(c, u, lip, front, width, h, minimum, "#afa28e");
  return y;
}

export function dormSteps(c: Campus, x: number, z: number, yaw: number, d: number) {
  const { lot, base, axis, ox, oz } = c;
  // The sheltered doorway stands proud of the dormitory wall. Retain the
  // 4.4 m clear aisle between the two garden beds and the canopy posts.
  c.lot = "";
  c.place(x, z, yaw);
  c.base = gradeAt(c, 0, 0);
  const v = d / 2;
  const door = c.project(0, v + 0.96);
  c.place(door.x, door.z, yaw);
  const y = sill(c, 0, 0.76, 3.71, 4.34, c.base + 0.165, 2);
  c.solid(0, -0.03, 4.41, 0.31, 3.1);
  c.box(0, y + 0.038, 0.19, 4.32, 0.076, 0.26, "#827267");
  c.lot = lot;
  c.base = base;
  c.place(ox, oz, axis);
}

export function uphillSteps(c: Campus, back: number, short: boolean) {
  const { axis, ox, oz } = c;
  const door = c.project(0, back);
  c.place(door.x, door.z, axis + Math.PI);
  sill(c, 0, 0.91, short ? 1.54 : 1.8, 2.54, c.base! + 0.235, 2);
  c.place(ox, oz, axis);
}

// In these short alleys the front faces a wall, the water or a road edge.
// Place a side door on the clear return of the same building. The crest
// and original windows of the surveyed block stay in the Blender master.
const returns: Record<string, number> = {
  W02: 2,
  W05: 1,
  W06: -1,
  W09: -1,
  S25: -1,
  S26: -1,
  S33: 2,
  S34: 1,
  S35: -1,
  S36: -1,
  S38: 1,
  S40: 1,
  S42: -1,
  S43: -1,
  S51: 1,
  S54: 1,
  S55: 1,
  S56: -1,
  S57: 1,
};
export function neighborSteps(
  c: Campus,
  id: string,
  x: number,
  z: number,
  yaw: number,
  w: number,
  d: number,
  campus: boolean,
) {
  // The first seven lots have bespoke college façades. The seaward fringe
  // beyond the playable shore has no stable ground for a walking start.
  if (/^N0[1-7]$|^S(28|29|30|31|32)$/.test(id)) return;
  const direction = returns[id] ?? 0;
  const width = direction ? d : w;
  const bays = Math.max(1, Math.floor(width / (campus ? 4.2 : 3.75)));
  const pitch = (width - 0.68) / bays;
  const u = direction || bays % 2 ? 0 : pitch / 2;
  const depth = direction === 1 || direction === -1 ? w : d;
  const axis = yaw + (direction * Math.PI) / 2;
  const old = c.lot;
  c.lot = "";
  c.place(x, z, axis);
  const door = c.project(u, depth / 2);
  c.place(door.x, door.z, axis);
  const clear = direction ? 2.13 : Math.min(pitch * (campus ? 0.79 : 0.62), campus ? 4.12 : 2.48);
  const top = c.base! + 0.133;
  const rise = top - gradeAt(c, 0, 1.6);
  const front = id === "S11" ? 1.83 : Math.min(3.74, Math.max(1.44, 0.62 + rise * 1.82));
  const h = sill(c, 0, 0.59, front, clear + 0.51, top, 1);
  if (direction) {
    c.box(0, h + 1.32, 0.12, clear + 0.24, 2.68, 0.25, "#e8d3b1");
    c.box(0, h + 2.74, 0.36, clear + 0.74, 0.16, 0.93, "#997861");
    c.box(0, h + 1.24, 0.255, clear, 2.48, 0.067, "#42525a");
    c.box(0, h + 1.24, 0.296, 0.065, 2.48, 0.055, "#d5c6af");
  }
  c.lot = old;
}

// The glazed front is a separate piece in the gate lot. Use its frame,
// not the centre of the larger teaching block behind it. Keep the original
// canopy and name board over the two central glass bays.
export function labSteps(c: Campus) {
  const { base, lot } = c;
  c.base = gradeAt(c, 0, 0);
  c.lot = "";
  entranceArea(c, "海韵实验楼", "Haiyun Laboratory", 0, 4.5, 26, 19);
  c.solid(0, 0, 13, 1.85, 5.2);
  const h = sill(c, 0, 2.29, 5.23, 7.69, c.base + 0.19, 4);
  for (const s of [-1, 1]) {
    c.box(s * 0.77, h + 1.61, 0.96, 1.46, 3.22, 0.09, "#385964");
    c.box(s * 0.12, h + 1.34, 1.06, 0.061, 0.66, 0.09, "#d8b97f");
    c.box(s * 1.54, h + 1.61, 1.01, 0.115, 3.22, 0.16, "#d7d5c9");
  }
  c.box(0, h + 1.61, 1.01, 0.065, 3.22, 0.12, "#cdd6cd");
  c.box(0, h + 3.23, 1.01, 3.19, 0.13, 0.16, "#d7d5c9");
  c.base = base;
  c.lot = lot;
}

// Fit one existing window bay between the full-height brick piers. The
// west block faces the upper path. Facing the steep bank on the other
// side would leave the entrance nearly three metres above the road.
export function westLab(c: Campus, [x, z, yaw, w, d]: Block) {
  const { base, lot } = c;
  c.place(x, z, yaw + Math.PI);
  const u = -(w - 3) / Math.round((w - 3) / 6.4) / 2;
  const p = c.project(u, d / 2);
  c.place(p.x, p.z, c.axis);
  c.base = gradeAt(c, -u, -d / 2);
  c.lot = "";
  const h = sill(c, 0, 2.23, 3.9, 4.37, c.base + 0.19, 3);
  c.solid(0, 0.36, 4.64, 0.86, 3.51);
  c.support(0, h + 1.66, 0.42, 4.64, 3.32, 0.72, "#dfd9ca");
  c.box(0, h + 1.52, 0.8, 4.15, 3.04, 0.11, "#344b55");
  for (const sx of [-1, 1]) {
    c.box(sx * 1.12, h + 1.52, 0.88, 0.086, 3.04, 0.08, "#cad2cf");
    c.box(sx * 0.12, h + 1.29, 0.96, 0.056, 0.62, 0.07, "#d7c2a4");
    c.box(sx * 2.21, h + 1.85, 0.84, 0.23, 3.7, 0.93, "#9a5742");
  }
  c.box(0, h + 2.54, 0.88, 4.12, 0.12, 0.09, "#cad2cf");
  c.box(0, h + 3.39, 1.24, 5.26, 0.26, 2.92, "#dad7cd");
  c.box(0, h + 3.61, 1.24, 5.42, 0.18, 3.02, "#ad694b");
  c.lot = lot;
  c.base = base;
  c.place();
}
