import { Campus, post } from "./campus";
import { canopy } from "./plants";
import { type Outline } from "./geography";
import { frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { walks } from "./walk-surfaces";
import { approach } from "./campus-approaches";

// Missing façade surveys use a small family of approximate campus entrances.
// Choose the longest wall per footprint and derive its outward normal from winding.
export function frontage(c: Campus, outline: Outline, height: number, pitch: number, id: number) {
  const authoring = !!c.scene.userData.recordLot;
  if (height < 6 || (authoring && !c.high)) return;
  for (const face of frontagePlan(outline, pitch, authoring ? undefined : id)) {
    const { x, z, width, yaw, bays } = face;
    const door = authoring ? (face.entry ? face.door : undefined) : publicPorch(id, face);
    const entry = door !== undefined;
    if (c.lot === "OSM 154987224" && Math.hypot(x + 514.65, z + 80.7) < 0.1) continue;
    c.place(x, z, yaw);
    if (!authoring && entry) {
      const { base, lot } = c;
      c.lot = "";
      c.base = porchLevel({ ...face, door });
      // Two uphill doorways face a rising approach. Keep the last
      // riser out of the bank by narrowing the stair below the landing.
      const width = id === 560033595 || id === 560033597 ? 3.3 : 4.2;
      approach(c, door, 1.4, 2.65, width, c.base + 0.31, 3, "#a79b8b");
      c.support(door, 0.14, 0.96, 4.2, 0.34, 0.88, "#a79b8b");
      walks(c).landing(c, door, 0.96, 4.2, 0.88, c.base + 0.31);
      c.solid(door, 0.4, 4.07, 0.6, 3.42);
      if (!face.entry || door !== face.door) porch(c, door, 0);
      c.lot = lot;
      c.base = base;
    }
    if (!c.high) continue;
    const variant = Math.abs(Math.trunc(x - z)) % 3;
    if (authoring && entry) porch(c, door, variant);
    c.box(0, -0.047, 0.85, width, 0.095, 1.68, "#998c7e");
    for (const s of [-1, 1]) {
      c.add(post, s * (width * 0.5 - 0.37), height * 0.497, 0.336, 0.068, height, 0.068, "#726c63");
      for (let j = 2; j < height - 1; j += 3.62)
        c.box(s * (width * 0.5 - 0.37), j, 0.343, 0.191, 0.096, 0.194, "#514e48");
    }
    for (let i = 0; i < bays; i++) {
      const px = ((i + 0.5) * width) / bays - width * 0.5;
      if (entry && Math.abs(px - door) < 2.67) continue;
      sideBay(c, px, height, i + variant);
    }
  }
  c.place();
}
function porch(c: Campus, x: number, style: number) {
  const frame = style === 1 ? "#854534" : "#b8aa96";
  c.box(x, 1.74, 0.307, 4.07, 3.48, 0.29, frame);
  c.box(x, 1.71, 0.494, 3.47, 3.21, 0.13, "#222323");
  for (const s of [-1, 1]) {
    c.box(x + s * 0.655, 1.56, 0.588, 1.26, 2.36, 0.085, "#1e3038");
    c.box(x + s * 0.139, 1.55, 0.664, 0.04, 0.67, 0.069, "#bead8d");
    c.box(x + s * 1.81, 1.72, 0.677, 0.372, 3.45, 0.468, "#d1c4af");
    c.box(x + s * 1.81, 0.449, 0.67, 0.509, 0.873, 0.561, "#897663");
    c.box(x + s * 1.829, 2.627, 0.97, 0.186, 0.339, 0.136, "#ffebc4");
  }
  c.box(x, 2.91, 0.591, 3.26, 0.33, 0.135, "#263037");
  c.box(x, 3.388, 1.041, 4.648, 0.284, 2.13, frame);
  c.box(x, 3.57, 1.16, 4.87, 0.114, 2.392, "#e6d6bd");
  if (style === 1) c.box(x, 3.78, 1.06, 4.86, 0.176, 2.54, "#a94d34", 0, 0, 0.16);
  if (!c.scene.userData.recordLot) return;
  for (let k = 0; k < 3; k++)
    c.box(x, 0.049 + k * 0.101, 1.343 - k * 0.306, 4.26 - k * 0.13, 0.095, 0.94, "#aea49b");
  c.box(x, -0.02, 4.17, 3.62, 0.035, 4.95, "#b9b3a5");
}
function sideBay(c: Campus, x: number, h: number, i: number) {
  if (i % 3 === 2) {
    for (let y = 4.46; y < h - 2; y += 7.24) {
      c.box(x + 1.28, y, 0.43, 0.793, 0.527, 0.43, "#b9b9af");
      c.box(x + 1.28, y, 0.661, 0.66, 0.397, 0.038, "#5d6866");
      for (let j = 0; j < 3; j++)
        c.box(x + 1.28, y - 0.145 + j * 0.128, 0.689, 0.685, 0.033, 0.03, "#c9c6b4");
    }
  }
  c.box(x, 1.15, 0.26, 2.16, 0.116, 0.515, "#cabfaa");
  c.box(x, 2.97, 0.26, 2.127, 0.099, 0.439, "#c6b9a4");
  if (i % 4 === 1) return;
  c.box(x, 0.143, 0.72, 3.44, 0.274, 0.954, "#897b6b");
  for (let j = -1; j <= 1; j++) {
    c.add(
      canopy,
      x + 1.01 * j,
      0.594 + 0.053 * Math.sin(i + x),
      0.72,
      2.16,
      1.51,
      1,
      i % 2 ? "#788253" : "#56693c",
      j * 0.43,
      0.124,
      0.11,
    );
  }
}
