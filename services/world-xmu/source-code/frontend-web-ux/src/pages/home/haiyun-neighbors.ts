import { neighborSteps } from "./housing-steps";
import { footing } from "./graded-paving";
import survey from "../../../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import { type Campus, roof } from "./campus";
import { terrainHeight } from "./relief";

type Building = (typeof survey.buildings)[number];
const trim = "#eee9df",
  concrete = "#998e7d";
const windows = ["#485e69", "#405662", "#627986", "#4c687a"];
const masonry = ["#ddd2c2", "#e3dcd0", "#dfc7ac", "#e5d6c5"];
const tiles = ["#b95f41", "#b46e51", "#be7454", "#ad6046"];

// Gate-facing university buildings and the small coastal houses share a
// floor schedule, but use different opening rhythms and roof profiles.
function wing(c: Campus, b: Building, u: number, v: number, w: number, d: number, turn = 0) {
  c.place(b.x, b.z, b.yaw);
  const p = c.project(u, v);
  const yaw = b.yaw + turn;
  c.place(p.x, p.z, yaw);
  const index = Number(b.id.slice(1));
  const hall = b.form === "hall";
  const campus = ["lab", "court", "cloister", "tile", "hall"].includes(b.form);
  const tiled = ["hip", "tile", "cloister"].includes(b.form);
  const level = hall ? 4.8 : campus ? 3.72 : 3.18;
  const h = b.floors * level;
  const rise = tiled ? Math.min(3.5, Math.min(w, d) * 0.21) : hall ? 1.4 : 2.2;
  c.solid(0, 0, w, d, h + rise + 0.4);
  if (!c.scene.userData.recordLot) {
    footing(c, w + 0.18, d + 0.18, c.base!, 0.665);
    return;
  }
  let bottom = 0;
  for (const i of [-0.5, 0, 0.5])
    for (const j of [-0.5, 0, 0.5]) {
      const at = c.project(i * w, j * d);
      bottom = Math.min(bottom, terrainHeight(at.x, at.z) - c.base!);
    }
  const wall = campus ? (b.form === "lab" ? "#e2e0d8" : "#e9dbc9") : masonry[index % 4]!;
  const brick = tiles[index % 4]!;
  c.box(0, (bottom - 0.41) / 2, 0, w + 0.18, 0.92 - bottom, d + 0.18, concrete);
  c.box(0, h / 2, 0, w, h, d, wall);
  c.box(0, h + 0.07, 0, w + 0.46, 0.24, d + 0.46, trim);
  if (tiled) {
    c.add(roof, 0, h + 0.17 + rise / 2, 0, w / 2 + 0.37, rise, d / 2 + 0.37, brick);
  } else {
    c.box(0, h + 0.2, 0, w - 0.22, 0.11, d - 0.22, hall ? "#c6cbc8" : "#a39c92");
    for (const side of [-1, 1]) {
      c.box(side * (w / 2 - 0.095), h + 0.44, 0, 0.19, 0.61, d, trim);
      c.box(0, h + 0.44, side * (d / 2 - 0.095), w - 0.38, 0.61, 0.19, trim);
    }
    if (hall) {
      // Long ventilated roof strips over the deeper hall bays.
      const n = Math.max(2, Math.floor(d / 8));
      for (let i = 0; i < n; i++) {
        const z = d * ((i + 0.5) / n - 0.5);
        c.box(0, h + 0.49, z, w * 0.76, 0.61, 2.38, "#687f83");
        c.box(0, h + 0.88, z, w * 0.77, 0.18, 2.12, trim);
      }
    } else {
      const x = w * 0.18 * (index % 2 ? 1 : -1),
        z = -d / 2 + 2.54;
      c.box(x, h + 1.17, z, 3.45, 2.1, 3.66, wall);
      c.box(x, h + 2.28, z, 3.76, 0.19, 4, trim);
      c.box(x, h + 1.11, z + 1.85, 0.96, 1.75, 0.1, "#5c645f");
      if (w > 21)
        for (const k of [-1, 0, 1]) {
          c.box(-x + k * 1.7, h + 0.72, 0, 1.36, 0.94, 1.84, concrete);
          c.box(-x + k * 1.7, h + 1.21, 0, 1.19, 0.07, 1.46, "#626b68");
        }
    }
  }
  for (let face = 0; face < 4; face++) {
    const end = face % 2 === 1;
    const length = end ? d : w;
    const a = (Math.PI * face) / 2;
    c.place(p.x, p.z, yaw);
    const pos = c.project((Math.sin(a) * w) / 2, (Math.cos(a) * d) / 2);
    c.place(pos.x, pos.z, yaw + a);
    const bays = Math.max(1, Math.floor(length / (end ? 5.5 : campus ? 4.2 : 3.75)));
    const pitch = (length - 0.68) / bays;
    const clear = Math.min(pitch * (campus ? 0.79 : 0.62), end ? 1.72 : campus ? 4.12 : 2.48);
    const entry = face === 0;
    for (let i = 0; i < bays; i++) {
      const x = pitch * (i - (bays - 1) / 2);
      const stair = entry && i === Math.floor(bays / 2);
      for (let k = 0; k < b.floors; k++) {
        const door = stair && k === 0;
        const height = door ? 2.61 : hall ? 2.48 : campus ? 2.13 : 1.68;
        const y = door ? 0.05 : k * level + (hall ? 1.4 : 0.87);
        c.box(
          x,
          y + height * 0.5,
          0.032,
          clear,
          height,
          0.19,
          windows[(k * 3 + i + face + index) % 4]!,
        );
        if (!campus && !end && !door) c.box(x, y - 0.064, 0.056, clear + 0.21, 0.142, 0.29, trim);
      }
      if (stair) {
        c.box(x, 2.87, 0.4, clear + 0.8, 0.2, 1.08, campus ? trim : brick);
        c.box(x, 0.038, 0.25, clear + 0.51, 0.19, 0.57, concrete);
      }
      if (campus && !end && i % 3 === 0)
        c.box(
          x - pitch * 0.5 + 0.04,
          h / 2,
          0.035,
          0.31,
          h,
          0.26,
          b.form === "tile" ? brick : trim,
        );
    }
    if (campus || b.form === "slab")
      for (let j = 1; j < b.floors; j++)
        c.box(0, j * level + 0.13, 0.033, length - 0.17, 0.32, 0.22, j === 1 ? concrete : trim);
  }
}

export function haiyunNeighbors(c: Campus) {
  const { ox, oz, axis, base, lot, finishKey } = c;
  c.finishKey = "";
  for (const b of survey.buildings) {
    c.lot = "海韵周边 · " + b.id;
    c.base = terrainHeight(b.x, b.z) + 0.12;
    const { width: w, depth: d } = b;
    if (b.form === "court" || b.form === "cloister") {
      // Leave a real light well, including in the collision geometry.
      const band = Math.min(12, d * 0.282);
      for (const side of [-1, 1]) {
        wing(c, b, 0, (side * (d - band)) / 2, w, band);
        wing(c, b, (side * (w - band)) / 2, 0, d - 2 * band, band, Math.PI / 2);
      }
    } else wing(c, b, 0, 0, w, d);
    if (!c.scene.userData.recordLot)
      neighborSteps(
        c,
        b.id,
        b.x,
        b.z,
        b.yaw,
        w,
        d,
        ["lab", "court", "cloister", "tile", "hall"].includes(b.form),
      );
  }
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.place(ox, oz, axis);
}
