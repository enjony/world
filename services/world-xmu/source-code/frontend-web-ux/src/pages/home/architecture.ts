import { hallLots } from "./furong-plan";
import { schoolLots, teachingHall } from "./teaching-halls";
import { shopLots, shoppingRow } from "./furong-shops";
import { openDiningHall } from "./mapped-lots";
import { bayWidth } from "./porch-plan";
import { lawPortico, scienceWalls } from "./campus-approaches";
import { fengyu } from "./fengyu";
import { campusRoof } from "./campus-roofs";
import { songen } from "./songen";
import { historic } from "./historic";
import { terrainHeight } from "./relief";
import { livingBuilding } from "./living";
import { frontage } from "./frontage";
import { southHall } from "./jiannan";
import { ziqin } from "./ziqin";
import * as T from "three";
import { Campus, post, round, roof } from "./campus";
import { map, span, inside, edgeDistance, type Outline } from "./geography";
import { segments, walls } from "./terrain";
import { libraryId, libraryWalls } from "./library-steps";

const white = "#e8e4d6",
  stone = "#d2c6b4",
  windowBlue = "#41616b",
  red = "#c75231",
  green = "#2b6e60";

function eaves(
  c: Campus,
  id: number,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  paint: string,
) {
  if (campusRoof(c, id, x, y, z, w, d, h)) return;
  c.add(roof, x, y + h * 0.5, z, w * 0.5, h, d * 0.5, paint);
  c.box(x, y - 0.25, z, w, 0.52, d, "#703f2e");
  c.box(x, y + h + 0.13, z, w * 0.356, 0.38, d * 0.276, stone);
  for (const side of [-1, 1]) {
    c.box(x + w * 0.215 * side, y + h + 0.46, z, w * 0.096, 0.42, d * 0.28, white, 0, side * 0.34);
    for (const dir of [-1, 1]) {
      c.box(
        x + side * w * 0.47,
        y + 0.35,
        z + dir * d * 0.462,
        w * 0.103,
        0.56,
        d * 0.116,
        paint,
        0,
        side * 0.39,
      );
      c.box(
        x + side * w * 0.503,
        y + 0.93,
        z + dir * d * 0.482,
        0.39,
        1.47,
        0.42,
        white,
        0,
        -side * 0.42,
      );
    }
  }
}

// Approximate unphotographed elevations. Building use and the OSM ID are
// stable across tile boundaries, camera moves, and high/low render settings.
function facade(c: Campus, p: Outline, h: number, id: number, pitch: number) {
  const use = map.buildingUses[id];
  const housing = use === "apartments" || use === "residential";
  const floors = Math.max(1, Math.round(h / (housing ? 3.15 : use === "university" ? 3.9 : 3.62)));
  const storey = h / floors;
  const winding = T.ShapeUtils.area(p.map(([x, z]) => new T.Vector2(x, z)));

  segments([...p, p[0]!], (x, z, w, a) => {
    if (w < 4) return;
    c.place(x, z, winding > 0 ? a + Math.PI : a);
    const count = Math.max(1, Math.floor(w / pitch));
    for (let i = 0; i < count; i++) {
      const px = ((i + 0.5) * w) / count - w * 0.5;
      const sash = Math.min(w / count - 0.48, housing ? 1.65 : use === "university" ? 2.47 : 1.9);
      const band = (i + id) % 5;
      for (let j = 0; j < floors; j++) {
        const y = (j + 0.55) * storey;
        const glass = (id + i * 31 + j * 7) % 11;
        c.box(
          px,
          y,
          0.081,
          sash,
          storey * 0.57,
          0.24,
          glass < 2 ? "#577179" : glass === 2 ? "#385058" : windowBlue,
        );
        if (housing && w > 12 && j > 0 && band % 2 === 0) {
          const base = j * storey;
          c.box(px, base + 0.04, 0.66, 2.58, 0.2, 1.44, stone);
          c.box(px, base + 0.56, 1.29, 2.48, 0.89, 0.11, "#87999b");
          c.box(px, base + 1.04, 1.29, 2.54, 0.085, 0.15, "#544d47");
          for (const side of [-1, 1])
            c.box(px + side * 1.22, base + storey * 0.49, 0.65, 0.12, storey, 1.3, white);
        }
      }
      if (c.high)
        for (const s of [-1, 1])
          c.box(
            px + s * (sash / 2 + 0.059),
            h * 0.49,
            0,
            0.129,
            h - 1.14,
            0.461,
            i % 2 ? stone : white,
          );
    }
    for (let k = 1; k < floors; k++) {
      c.box(0, k * storey, 0, w + 0.04, 1.33, 0.41, stone);
      c.box(0, k * storey + 0.61, 0, w + 0.07, 0.132, 0.74, white);
    }
    c.box(0, h - 0.12, 0, w + 0.65, 0.42, 0.93, white);
    c.box(0, 0.57, 0, w + 0.13, 1.165, 0.42, "#9e856d");
    c.place();
  });
}

function wing(c: Campus, p: Outline, h: number, color: string, id: number) {
  const size = span(p);
  const points = p.map(([x, z]) => new T.Vector2(x - size.x, -z + size.z));

  const foundation = Math.max(
    0,
    (c.base ?? 0) - Math.min(...p.map(([x, z]) => terrainHeight(x, z))),
  );
  c.scene.userData.recordFootprint?.(c.lot, p, (c.base ?? 0) - foundation, h + foundation, color);
  const pitch = bayWidth(id);
  const row = !c.scene.userData.recordLot && shopLots.get(id);
  const school = !c.scene.userData.recordLot && schoolLots.get(id);
  if (row || school) {
    const { lot, base } = c;
    c.lot = "";
    if (row) shoppingRow(c, row, base!, h);
    else if (school) teachingHall(c, school, base!, h);
    c.place();
    c.lot = lot;
    c.base = base;
  } else {
    facade(c, p, h, id, pitch);
    frontage(c, p, h, pitch, id);
  }
  let length = 0,
    angle = 0;
  segments([...p, p[0]!], (_, __, len, a) => {
    if (len > length) {
      length = len;
      angle = a;
    }
  });
  const b = span(
    points.map(({ x, y }) => [
      x * Math.cos(angle) + y * Math.sin(angle),
      x * Math.sin(angle) - y * Math.cos(angle),
    ]),
  );
  c.place(size.x, size.z, angle);
  if (h < 30 && b.d < 40 && b.w < 103 && b.w * b.d < Math.abs(T.ShapeUtils.area(points)) * 1.55)
    eaves(
      c,
      id,
      b.x,
      h + 0.3,
      b.z,
      b.w + 2,
      b.d + 1.65,
      Math.min(4, b.d * 0.28),
      color === white ? green : red,
    );
  else if (inside(p, size.x, size.z) && edgeDistance(p, size.x, size.z) > 4.4) {
    // Test the full circumscribed radius, so machinery stays clear of
    // concave returns and the eaves even on a rotated block.
    c.box(0, h + 1.03, 0, 5.45, 2.06, 3.78, stone);
    c.box(0, h + 2.12, 0, 5.85, 0.21, 4.02, white);
    for (const s of [-1, 1]) {
      c.box(s * 1.32, h + 1.13, 1.924, 1.62, 1.16, 0.13, "#515b5a");
      for (let j = 0; j < 6; j++)
        c.box(s * 1.32, h + 0.67 + 0.18 * j, 2.03, 1.7, 0.092, 0.18, "#9c9e99", 0, 0, 0.32);
    }
  }
  c.place();
}

// Special uses flagged by Astra. These non-campus silhouettes are estimated
// from map tags and the envelope, not measured elevations.
function pagoda(c: Campus, x: number, z: number, h: number) {
  c.place(x, z, 0.45);
  const drum = new T.CylinderGeometry(0.97, 1, 1, 8);
  c.add(drum, 0, 0.57, 0, 6.85, 1.14, 6.85, stone);
  for (let level = 0; level < 5; level++) {
    const r = 4.1 - level * 0.53,
      base = 1.14 + level * 2.71;
    c.add(drum, 0, base + 1, 0, r, 2, r, "#cab699");
    for (let j = 0; j < 8; j++) {
      const a = ((j + 0.5) * Math.PI) / 4;
      c.box(
        Math.sin(a) * r * 0.91,
        base + 0.99,
        Math.cos(a) * r * 0.91,
        0.52,
        1.02,
        0.13,
        "#534434",
        a,
      );
    }
    c.add(
      new T.CylinderGeometry(r * 0.68, r + 1.42, 0.85, 8),
      0,
      base + 2.29,
      0,
      1,
      1,
      1,
      "#736961",
    );
  }
  c.add(
    new T.CylinderGeometry(0.12, 0.69, h - 14.69, 12),
    0,
    (h + 14.69) / 2,
    0,
    1,
    1,
    1,
    "#8d7961",
  );
  c.place();
}
const sail = new T.CylinderGeometry(1, 1, 1, 24);
function towers(c: Campus, x: number, z: number, h: number) {
  c.place(x, z, 1.17);
  for (let level = 0; level < 66; level++) {
    const f = level / 66;
    const size = 37 * Math.sqrt(1 - f ** 4),
      shift = 37 - size;
    c.add(sail, shift, (h * (level + 0.5)) / 66, 0, size, h / 66 + 0.1, 28, "#28629b");
    c.add(sail, shift, (h * (level + 1)) / 66, 0, size + 0.24, 0.42, 28.22, "#9ac5d7");
    c.box(37, (h * (level + 0.5)) / 66, 0, 0.89, h / 66 + 0.12, 0.71, "#e3e9ee");
  }
  c.place();
}

export function buildings(c: Campus) {
  c.lot = "群贤楼群 · 156122784";
  historic(c);
  for (const [id, height, p] of map.buildings) {
    c.lot = "OSM " + id;
    // The Arts outline encloses open stairs and the courtyard below the bridge.
    // The separate teaching wings supply their own ground-level collisions.
    if (
      id !== 1486350758 &&
      !openDiningHall(id) &&
      !shopLots.has(id) &&
      !schoolLots.has(id) &&
      !hallLots.includes(id) &&
      map.buildingUses[id] !== "stadium"
    )
      walls(
        c.game,
        id === libraryId
          ? libraryWalls(p)
          : id === 154987231
            ? scienceWalls(p)
            : id === 1486350759
              ? lawPortico(p)
              : p,
        height,
      );
    const { x, z } = span(p);
    c.base = terrainHeight(x, z);
    if ([1486350758, 1486350759, 451482426, 156122784].includes(id) || livingBuilding(c, id)) {
      c.base = undefined;
      continue;
    }
    if (id === 152570634 && !c.scene.userData.recordLot) fengyu(c);
    else if ([564921671, 564921672].includes(id)) towers(c, x, z, height);
    else if (id === 154987228) ziqin(c);
    else if (id === 560033573) southHall(c);
    else if (id === 156122776) songen(c);
    else if (id === 1520559236) pagoda(c, x, z, height);
    else if (map.buildingUses[id] === "stadium") {
      // OSM identifies a basketball court. No evidence for apartment floors.
      c.place(x, z, -0.51);
      c.box(0, 0.1, 0, 30, 0.2, 39, "#798d80");
      for (const side of [-1, 1]) {
        c.box(0, 0.216, side * 14, 15, 0.025, 0.105, white);
        c.box(side * 7.5, 0.216, 0, 0.105, 0.025, 28, white);
        c.box(0, 1.72, side * 14.7, 0.18, 3.44, 0.18, stone);
        c.box(0, 3.47, side * 13.6, 1.8, 1.05, 0.14, white);
      }
      c.place();
    } else if (height < 70) wing(c, p, height, id % 3 ? stone : "#cd8864", id);
    c.base = undefined;
  }
}

export function nanputuo(c: Campus) {
  c.place(-853, -703, -0.37);
  c.box(0, 3, 0, 38, 6, 14, "#cec1a8");
  c.box(0, 8.88, 0, 25, 6.06, 15, "#743127");
  for (let i = -4; i <= 4; i++) {
    const x = i * 4.33;
    c.box(x, 3.24, 7.06, 3.23, 5.52, 0.24, "#421f16");
    c.box(x, 3.15, 7.24, 2.73, 5.32, 0.16, "#542319");
    for (let j = -2; j <= 2; j++) c.box(x + j * 0.55, 3.2, 7.35, 0.063, 5.1, 0.09, "#a03e28");
    for (const y of [1, 2.9, 5.31]) c.box(x, y, 7.44, 2.84, 0.17, 0.092, "#d9a14d");
    c.add(round, x, 5.3, 10.02, 0.41, 0.55, 0.41, "#ec3724");
    c.add(post, x, 4.66, 10.02, 0.039, 0.32, 0.039, "#ffc857");
  }
  for (let j = -4.5; j <= 4.5; j++) {
    c.add(post, j * 4.33, 3.34, 9.82, 0.455, 6.63, 0.455, "#d9ccac");
    c.add(post, j * 4.33, 0.53, 9.82, 0.64, 1.08, 0.64, "#938478");
    c.box(j * 4.33, 6.24, 9.88, 1.42, 0.68, 1.47, "#8b502a");
  }
  for (let i = -6; i <= 6; i++) c.add(post, i * 1.93, 10, 7.69, 0.25, 4, 0.25, "#b54a2b");
  templeRoof(c, 6.84, 43, 23, 3.13);
  templeRoof(c, 11.8, 30, 20, 4.1);
  c.sign("南 普 陀 寺", 0, 9.76, 9.59, 8.69, 2.16, "#262424", "#f5cc7a");
  for (const s of [-1, 1]) {
    c.place(-853, -703, -0.37);
    const side = c.project(s * 26.6, 0);
    c.place(side.x, side.z, -0.37);
    c.box(0, 2, 0, 15, 4, 13, "#ccaf87");
    templeRoof(c, 4.2, 15, 16, 2);
  }
  c.place(-853, -703, -0.37);
  c.solid(0, 0, 38, 14, 16);
  c.place();
}

function templeRoof(c: Campus, y: number, w: number, d: number, h: number) {
  c.add(roof, 0, y + h * 0.5, 0, w * 0.5, h, d * 0.5, "#366b57");
  c.box(0, y - 0.26, 0, w, 0.51, d, "#71331d");
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const angle = s * (j * 0.21 + 0.21);
      c.box(
        s * w * (0.44 + 0.032 * j),
        y + j * j * 0.157,
        0,
        w * 0.045,
        0.45,
        d * 0.996,
        "#49745e",
        0,
        angle,
      );
      c.box(
        s * w * (0.44 + 0.032 * j),
        y + j * j * 0.157 - 0.23,
        d * 0.501,
        w * 0.046,
        0.22,
        0.23,
        "#e0a45e",
        0,
        angle,
      );
    }
    c.box(s * w * 0.548, y + 2.31, d * 0.475, 0.25, 2.3, 0.33, "#e1c197", 0, -s * 0.39);
    c.box(s * w * 0.225, y + h + 0.59, 0, w * 0.154, 0.45, 0.48, "#d5cdaf", 0, s * 0.34);
    c.box(s * w * 0.304, y + h + 1.54, 0, 0.24, 1.96, 0.4, "#d5cdaf", 0, -s * 0.39);
  }
  c.box(0, y + h + 0.37, 0, w * 0.361, 0.71, 0.59, "#b06139");
  c.box(0, y - 0.42, d * 0.5, w * 0.893, 0.19, 0.18, "#dfa054");
  templeTiles(c, y, w, d, h);
}
function templeTiles(c: Campus, y: number, w: number, d: number, h: number) {
  for (let i = -25; i <= 25; i++) {
    c.box(i * w * 0.017, y - 0.26, d * 0.509, 0.12, 0.51, 0.39, "#e48244");
    c.box(
      i * w * 0.012,
      y + h * 0.5,
      d * 0.328,
      0.124,
      0.14,
      Math.hypot(d * 0.349, h),
      "#618874",
      0,
      0,
      Math.atan2(h, d * 0.348),
    );
  }
}
