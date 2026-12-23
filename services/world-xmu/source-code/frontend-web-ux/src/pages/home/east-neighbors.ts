import { walks } from "./walk-surfaces";
import { approach, gradeAt } from "./campus-approaches";
import { BoxGeometry, ExtrudeGeometry, Shape, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import survey from "../../../../../data/survey/east-neighbors/footprints.json" with { type: "json" };
import { type Campus, roof } from "./campus";
import { terrainHeight } from "./relief";

type House = (typeof survey.buildings)[number];
const stone = "#918d86",
  trim = "#ede8dc",
  metal = "#4c575a",
  panes = ["#435b64", "#596d73", "#405668", "#697d84"];
const shell = 0.32,
  recess = 0.68;

// Place the landing on the uphill street. A continuous stepped-site foundation
// must reach below the lowest point, even in the middle of a long facade.
function plan(c: Campus, b: House) {
  const { width: w, depth: d } = b;
  const small = b.type === "villa",
    dorm = b.type === "dormitory",
    variant = Number(b.id.slice(1)) + b.id.charCodeAt(0);
  const story = small ? 3.28 : dorm ? 3.15 : 3.08;
  const h = b.floors * story;
  const grade = (x: number, z: number) => {
    const at = c.project(x, z);
    return terrainHeight(at.x, at.z);
  };
  const floor = grade(0, -d / 2) + 0.23;
  let bottom = floor;
  const nx = Math.ceil(w / 2),
    nz = Math.ceil(d / 2);
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++)
      bottom = Math.min(bottom, grade(w * (i / nx - 0.5), d * (j / nz - 0.5)));
  const wall = dorm ? "#ebdcc6" : ["#e0d6c7", "#e9e4da", "#d6c4b3", "#dad5c9"][variant % 4]!;
  const accent = dorm ? "#b26e54" : ["#b57b66", "#99796b", "#b49e86", "#b7836d"][variant % 4]!;
  const rise = b.roof === "gable" ? d * 0.19 : small ? 1.98 : 2.76;
  return {
    w,
    d,
    h,
    story,
    floor,
    bottom: bottom - floor - 0.55,
    small,
    dorm,
    wall,
    accent,
    variant,
    rise,
  };
}
type Plan = ReturnType<typeof plan>;

// Shared by all balcony bays in the offline Blender kit. The solid lower
// screen carries a short metal guard, with its handrail just above 1 m.
function guard() {
  return mergeGeometries([
    new BoxGeometry(1, 0.065, 0.07).translate(0, 0.46, 0),
    new BoxGeometry(1, 0.04, 0.04).translate(0, 0.21, 0),
    ...Array.from({ length: 6 }, (_, i) =>
      new BoxGeometry(0.012, 0.46, 0.043).translate((i - 2.5) / 5.2, 0.23, 0),
    ),
  ]);
}
let rail: ReturnType<typeof guard> | undefined;
let gable: ExtrudeGeometry | undefined;

function balcony(c: Campus, u: number, y: number, span: number, color: string) {
  c.box(u, y, 0.57, span, 0.16, 1.3, trim);
  c.box(u, y + 0.37, 1.12, span, 0.62, 0.155, color);
  c.add((rail ??= guard()), u, y + 0.66, 1.12, span, 1, 1, metal);
}

// Each face owns a single row of piers. Spandrels stop at the glazing,
// leaving real openings for the recessed sash and transom kit in model.py.
function facade(c: Campus, b: House, p: Plan, side: number) {
  const { w, d, h, floor, variant, story, dorm, small, wall, accent } = p;
  const front = side === 0,
    back = side === 2,
    end = side % 2 === 1;
  const len = end ? d - recess - 2 * shell : w;
  const angle = (side * Math.PI) / 2;
  const run = end ? w / 2 : d / 2 - recess / 2;
  c.place(b.x, b.z, b.yaw);
  const origin = c.project(Math.sin(angle) * run, Math.cos(angle) * run - recess / 2);
  c.place(origin.x, origin.z, b.yaw + angle);
  // Odd bay count keeps the entry and stair landing aligned. Sparse end
  // windows leave the corners solid for the returns and balcony screens.
  const count = end
    ? Math.max(1, Math.round(len / 5.7))
    : 2 * Math.max(1, Math.round((len / (dorm ? 3.5 : 3.86) - 1) / 2)) + 1;
  const pitch = len / count;
  let cursor = -len / 2;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * pitch - len / 2;
    const stair = back && i === (count - 1) / 2;
    const open = front && (dorm || (small ? i === variant % count : i % 3 !== 1));
    const clear = Math.min(
      stair ? 1.96 : end ? 1.78 : open ? 2.92 : 2.32,
      pitch * (open ? 0.76 : 0.6),
    );
    const left = u - clear / 2;
    c.box((left + cursor) / 2, h / 2, -shell / 2, left - cursor, h, shell, wall);
    cursor = u + clear / 2;
    if (stair) {
      for (const s of [-1, 1]) c.box(u + s * (clear / 2 + 0.16), h / 2, 0.08, 0.3, h, 0.23, trim);
      c.box(u, 2.78, 0.32, clear + 1.07, 0.18, 0.87, trim);
      c.box(u, -0.12, 0.15, clear + 0.54, 0.24, 0.49, stone);
      c.box(u, -0.3, 0.5, clear + 0.74, 0.36, 0.36, stone);
    }
    if (open) {
      for (const sign of [-1, 1]) {
        if (sign === -1 && i > 0 && !small && (dorm || (i - 1) % 3 !== 1)) continue;
        const outer = (i === 0 && sign === -1) || (i === count - 1 && sign === 1);
        c.box(
          u + sign * (pitch / 2 - (outer ? 0.07 : 0)),
          h / 2,
          0.57,
          outer ? 0.14 : 0.22,
          h,
          1.18,
          trim,
        );
      }
    }
    // The upper half of a sloping lot can meet the first-storey sill.
    const edge = c.project(u, 0);
    const ground = terrainHeight(edge.x, edge.z) - floor;
    let last = 0;
    for (let j = 0; j < b.floors; j++) {
      const y = j * story;
      const entry = stair && j === 0;
      const terrace = open && j > 0;
      const sill = Math.max(
        y + (entry ? 0.01 : terrace ? 0.08 : stair ? 0.48 : 0.83),
        entry ? 0 : ground + 0.24,
      );
      const head = y + (entry ? 2.56 : stair ? 2.66 : 2.49);
      if (head - sill < 1.21) continue;
      const paint = stair || (front && !open && !small) ? accent : wall;
      if (sill > last) c.box(u, (sill + last) / 2, -shell / 2, clear, sill - last, shell, paint);
      const tint = panes[(variant + i * 7 + j * 3 + side) % panes.length]!;
      c.box(u, (sill + head) / 2, -0.14, clear, head - sill, 0.18, tint);
      if (terrace) balcony(c, u, y, pitch - 0.21, dorm || small ? accent : trim);
      else if (!entry) c.box(u, sill - 0.035, 0.045, clear + 0.19, 0.1, 0.27, trim);
      last = head;
    }
    c.box(u, (last + h) / 2, -shell / 2, clear, h - last, shell, stair ? accent : wall);
  }
  c.box((len / 2 + cursor) / 2, h / 2, -shell / 2, len / 2 - cursor, h, shell, wall);
}

function roofline(c: Campus, b: House, p: Plan) {
  const { w, h, d, small, rise, accent, wall, variant } = p;
  const tile = ["#a5604b", "#ae6046", "#ac7051"][variant % 3]!;
  c.box(0, h + 0.08, 0.21, w + 0.42, 0.22, d + 0.89, trim);
  if (b.roof === "hip") {
    c.add(roof, 0, h + rise * 0.5 + 0.17, 0.2, w / 2 + 0.31, rise, d / 2 + 0.48, tile);
  } else if (b.roof === "gable") {
    // A closed triangular end beneath the two sloping clay-tile decks.
    gable ??= new ExtrudeGeometry(
      new Shape([new Vector2(-0.5, 0), new Vector2(0, 1), new Vector2(0.5, 0)]),
      { depth: 1, bevelEnabled: false },
    )
      .translate(0, 0, -0.5)
      .rotateY(Math.PI / 2);
    const half = d / 2 + 0.52;
    c.add(gable, 0, h + 0.17, 0.2, w, rise, 2 * half, wall);
    for (const sign of [-1, 1])
      c.box(
        0,
        h + 0.2 + rise / 2,
        0.2 + (sign * half) / 2,
        w + 0.76,
        0.14,
        Math.hypot(half, rise),
        tile,
        0,
        0,
        sign * Math.atan2(rise, half),
      );
    c.box(0, h + rise + 0.28, 0.2, w + 0.88, 0.19, 0.32, accent);
  } else {
    c.box(0, h + 0.19, 0, w - 0.16, 0.09, d - 0.16, "#98928a");
    for (const s of [-1, 1]) {
      c.box(s * (w / 2 - 0.1), h + 0.46, 0, 0.22, 0.56, d, wall);
      c.box(0, h + 0.46, s * (d / 2 - 0.1), w - 0.42, 0.56, 0.22, wall);
    }
    // Landing enclosure follows the stair bay on the north side. Long
    // apartment blocks have a second roof service enclosure near an end.
    const sw = small ? 2.95 : 3.48,
      sd = small ? 3.12 : 4.1;
    const center = (sd - d) / 2 + 0.47;
    c.box(0, h + rise / 2 + 0.16, center, sw, rise, sd, wall);
    c.box(0, h + rise + 0.16, center, sw + 0.4, 0.16, sd + 0.35, p.dorm ? tile : trim);
    c.box(0, h + 0.94, center + sd / 2, 1.05, 1.48, 0.13, metal);
    if (w > 28) {
      const dx = (variant % 2 ? 1 : -1) * w * 0.31;
      c.box(dx, h + 0.9, 0.4, 3.38, 1.46, 2.18, accent);
      c.box(dx, h + 1.71, 0.4, 3.6, 0.19, 2.4, tile);
    }
  }
}

export function eastNeighbors(c: Campus) {
  for (const b of survey.buildings) {
    c.place(b.x, b.z, b.yaw);
    c.lot = (b.name ?? "海滨周边住宅") + " · " + b.id;
    const p = plan(c, b);
    c.base = p.floor;
    c.solid(0, 0, p.w, p.d, p.h + p.rise + 0.4);
    if (!c.scene.userData.recordLot) {
      // These six rear bays face the next wall across an impassable gap.
      // Fit a side porch to the alley instead of building into the neighbour.
      const side = ["R05", "R06", "R11", "R12", "R18", "R23"].includes(b.id);
      const door = side ? c.project(-p.w / 2, 0) : c.project(0, -p.d / 2);
      c.place(door.x, door.z, b.yaw + (side ? -Math.PI / 2 : Math.PI));
      c.lot = "";
      // Keep the turn in the 3.9 m alley between V10 and V11 clear.
      const lip = side ? 1.02 : b.id === "V11" ? 0.59 : 0.76;
      const front = lip + 1.05;
      const width = Math.min(2.5, p.w * 0.5);
      const top = Math.max(
        side ? gradeAt(c, 0, 0.4) + 0.12 : p.floor,
        gradeAt(c, 0, front) + 0.23,
        gradeAt(c, 0, front + 1.1) + 0.1,
      );
      if (side) {
        c.base = top;
        c.box(0, 1.25, 0.14, 2.19, 2.5, 0.39, trim);
        c.box(0, 1.17, 0.356, 1.9, 2.34, 0.05, metal);
        c.box(0, 2.62, 0.48, 2.7, 0.21, 1.26, stone);
        for (const u of [-0.45, 0.45]) c.box(u, 1.56, 0.39, 0.73, 1.16, 0.04, "#607781");
        c.solid(0, 0.16, 2.14, 0.43, 2.69);
      }
      approach(c, 0, lip, front, width, top, 2, stone);
      // Continue the upper tread all the way to the wall. The side doors
      // stand further out and need space for the player's collision radius.
      c.support(0, top - c.base - 0.105, lip / 2, width, 0.21, lip, stone);
      walks(c).landing(c, 0, lip / 2, width, lip, top);
      continue;
    }
    c.box(0, p.bottom / 2, 0, p.w + 0.12, -p.bottom, p.d + 0.12, stone);
    c.box(0, 0.04, 0, p.w + 0.16, 0.12, p.d + 0.16, trim);
    for (let side = 0; side < 4; side++) facade(c, b, p, side);
    c.place(b.x, b.z, b.yaw);
    roofline(c, b, p);
  }
  c.lot = "";
  c.base = undefined;
  c.place();
}
