import type { Campus } from "./campus";
import { approach } from "./campus-approaches";
import { GradedPaving } from "./graded-paving";
import { Finishes, fitOut, lettering } from "./interior-finish";
import { along, galleryEntry, rows, type Row, type Unit } from "./public-places";
import { bank, market } from "./shop-interiors";
import { partition, rail, slab } from "./stairwell";
import { walks } from "./walk-surfaces";

const grey = "#827e74",
  trim = "#e1d8c7",
  steel = "#465b5e",
  bronze = "#a7834e";
const front = -3.45,
  rear = -10.76;
const white = "#f5f0e2";
const cover = 3.26;

function shop(c: Campus, skin: Finishes, row: Row, unit: Unit) {
  const { u, radius: r, color, brand, sign } = unit;
  const left = u - r,
    right = u + r;
  const grocery = brand === "market" || brand === "grocer";
  const half = 1.56;
  const register = brand === "market" ? "右" : "左";
  const floor = walks(c);
  floor.room(
    c,
    left,
    right,
    rear,
    front,
    0,
    grocery ? "冷柜在里侧 · 收银在入口" + register + "侧" : "进门左侧自助区 · 右侧等候区",
  );
  floor.room(
    c,
    left,
    right,
    front,
    0.55,
    0,
    grocery ? sign + " · 玻璃门进店" : sign + " · 玻璃门进大厅",
    { openAir: true },
  );
  skin.floor(c, left, right, rear, front, 0, grocery ? "#ded1b9" : "#d9d6c9", 1);
  for (const d of [-1, 1]) {
    const end = u + d * (r - 0.14);
    partition(c, [end - 0.14, end + 0.14, rear, front], 0, cover, trim);
    const l = d > 0 ? u + half : left + 0.18,
      h = d > 0 ? right - 0.18 : u - half;
    const x = (h + l) / 2,
      w = h - l;
    partition(c, [l, h, front - 0.18, front + 0.18], 0, 0.32, grey);
    skin.window(c, l, h, front, 0.32, 2.79);
    c.box(x, 1.23, front + 0.044, w, 0.093, 0.018, color);
    c.box(x, 1.34, front + 0.044, w, 0.043, 0.019, white);
    // Open sliding leaves stack outside the clear opening. Handles remain
    // outside the collision-free path and are visible from inside too.
    const edge = u + d * (half + 0.088);
    c.box(edge, 1.34, front + 0.125, 0.132, 2.68, 0.18, steel);
    for (const face of [-1, 1]) {
      c.box(edge, 1.16, front + face * 0.26, 0.058, 0.6, 0.055, bronze);
      for (const y of [0.9, 1.42]) c.box(edge, y, front + face * 0.18, 0.05, 0.057, 0.19, bronze);
    }
    for (const z of [-5.04, -7.65, -9.78]) {
      c.box(u + d * 3.9, cover - 0.085, z, 6.56, 0.142, 0.43, grey);
      c.box(u + d * 3.9, cover - 0.16, z, 6.44, 0.036, 0.31, "#fff5cd");
    }
  }
  partition(c, [left, right, front - 0.135, front + 0.135], 2.67, cover, color);
  c.box(u, 2.71, front + 0.182, 3.4, 0.14, 0.15, steel);
  c.box(u, 0.024, front, 3.09, 0.034, 0.35, grey);
  lettering(c, "出  口", u, 2.94, front - 0.155, 1.49, 0.37, "#276250", white, Math.PI);
  const text = grocery
    ? row.label + "  ·  " + sign
    : sign + "  " + (brand === "ccb" ? "厦门南光支行" : "三家村支行");
  const board = grocery ? 8.35 : 9.4;
  // Double fascia behind the eaves. The projecting blade is legible
  // when arriving along the covered walkway instead of from across the road.
  c.box(u, 2.96, 0.09, board + 0.22, 0.94, 0.37, "#605842");
  c.box(u, 2.97, 0.295, board, 0.82, 0.067, color);
  lettering(c, text, u, 2.98, 0.34, board - 0.25, 0.716, color);
  for (const y of [2.568, 3.37]) c.box(u, y, 0.344, board + 0.04, 0.038, 0.061, bronze);
  const blade = u + r - 0.88;
  c.box(blade, 2.55, 0.57, 0.18, 0.88, 1.25, color);
  c.box(blade, 3.04, 0.58, 0.26, 0.11, 1.36, steel);
  for (const d of [-1, 1])
    lettering(
      c,
      grocery ? "超市" : "银行",
      blade + d * 0.102,
      2.55,
      0.57,
      1.17,
      0.61,
      color,
      white,
      (d * Math.PI) / 2,
    );
  if (grocery) market(c, skin, unit);
  else bank(c, skin, unit);
  c.game.areas.unshift({
    name: unit.title,
    en: grocery ? "Campus grocery" : "Bank lobby",
    rebuilt: true,
    outline: [
      along(row, left, rear),
      along(row, right, rear),
      along(row, right, 1),
      along(row, left, 1),
    ],
  });
}

// The shops occupy only the public strip. A continuous rear wall separates
// them from the residential core. Preserve the independently surveyed roof.
export function shoppingRow(c: Campus, row: Row, roofBase: number, height: number) {
  const { width: w, depth: d, floor } = row,
    half = w / 2;
  c.place(row.x, row.z, row.yaw);
  c.base = floor;
  const skin = new Finishes();
  const top = roofBase + height - floor;
  const paint = row.lot === 154987220 ? "#c99674" : "#d4c2a9";
  const ground = walks(c);
  // The flat underside of the exported roof belonged to the removed
  // through-height shell. Restore its exact top in the landing index.
  const roof = c.rooftop;
  c.rooftop = true;
  c.box(0, (cover + top) / 2, -d / 2, w, top - cover, d, paint);
  c.rooftop = roof;
  ground.wall(c, 0, -d / 2, w, d, floor + cover, roofBase + height);
  const back = -d;
  fitOut(c, () => {
    c.box(0, cover - 0.047, -5.19, w, 0.09, 11.12, "#eeeada");
    c.box(0, 1.55, rear + 0.018, w, 3.12, 0.081, "#dfd9ca");
  });
  c.support(0, cover / 2, (back + rear) / 2, w, cover, rear - back, paint);
  c.solid(0, (back + rear) / 2, w, rear - back, height);
  // Keep the street outside the collision and legacy-save footprint.
  // The nearest scored landmark can be a tunnel over 100 m away.
  const furong = row.shops.length > 1;
  const street = furong ? 10.4 : 8.5;
  c.game.areas.unshift({
    name: furong ? "芙蓉楼群" : row.label + "楼前",
    en: furong ? "Furong residences" : "Nanguang residences",
    outline: [
      along(row, -half, 4.3),
      along(row, half, 4.3),
      along(row, half, street),
      along(row, -half, street),
    ],
  });
  c.game.areas.unshift({
    name: row.label + " · 连廊",
    en: "Covered walk",
    rebuilt: true,
    outline: [
      along(row, -half, back),
      along(row, half, back),
      along(row, half, 4.3),
      along(row, -half, 4.3),
    ],
  });
  slab(c, 1, 0, [-half, half, rear, 0.55], grey, 1.76);
  skin.floor(c, -half, half, front, 0.55, 0, "#b4aa9b", 0);
  const wall = (l: number, r: number) => {
    if (r <= l) return;
    const mid = (l + r) / 2;
    c.box(mid, cover / 2, (front + rear) / 2, r - l, cover, front - rear, paint);
    c.solid(mid, (front + rear) / 2, r - l, front - rear, height);
    c.box(mid, 0.3, front + 0.05, r - l, 0.6, 0.13, grey);
    const count = Math.floor((r - l) / 3.1);
    for (let i = 0; i < count; i++) {
      const x = l + ((i + 0.5) * (r - l)) / count;
      c.box(x, 1.72, front + 0.02, 2.15, 1.7, 0.115, steel);
      c.box(x, 1.71, front + 0.087, 2, 1.57, 0.045, "#3c5357");
      c.box(x, 1.71, front + 0.125, 0.063, 1.61, 0.064, trim);
      c.box(x, 0.83, front + 0.12, 2.31, 0.127, 0.45, trim);
      c.box(x, 2.21, front + 0.119, 2.07, 0.07, 0.07, trim);
    }
  };
  // Give a visitor who selected the building directions before either
  // storefront is visible. The rail and piers leave the gallery open.
  const [first, second] = row.shops;
  if (first && second) {
    const hint = galleryEntry(row).direction;
    ground.room(c, first.u + first.radius, second.u - second.radius, front, 0.55, 0, hint, {
      openAir: true,
    });
    const color = "#254d4b";
    const label = (shop: Unit) =>
      shop.brand === "market" || shop.brand === "grocer" ? shop.title : shop.sign;
    fitOut(c, () => {
      c.box(0, 2.04, front + 0.15, 4.53, 0.72, 0.14, color);
      lettering(
        c,
        "← " + label(first) + "    " + label(second) + " →",
        0,
        2.04,
        front + 0.23,
        4.38,
        0.49,
        color,
      );
    });
  }
  let edge = -half;
  for (const unit of row.shops) {
    wall(edge, unit.u - unit.radius);
    edge = unit.u + unit.radius;
    fitOut(c, () => shop(c, skin, row, unit));
  }
  wall(edge, half);
  for (const y of [2.94, 3.18]) c.box(0, y, -0.18, w + 0.33, 0.22, 0.82, y < 3 ? trim : grey);
  const steps = row.shops.map((shop) => shop.u);
  if (row.shops.length === 1) steps.push(15);
  else steps.splice(1, 0, 0);
  // Keep a clear opening over every run of steps. Where the centre
  // pier coincides with the common stair, support the lintel on both sides.
  const piers = new Set<number>();
  for (let i = 0; i <= row.bays; i++) {
    const x = (w - 0.59) * (i / row.bays - 0.5);
    const axis = steps.find((u) => Math.abs(u - x) < 2.64);
    if (axis === undefined) piers.add(x);
    else {
      if (x <= axis + 0.01) piers.add(axis - 2.8);
      if (x >= axis - 0.01) piers.add(axis + 2.8);
    }
  }
  for (const x of piers) {
    c.box(x, 1.53, -0.17, 0.47, 3.06, 0.56, "#c29878");
    c.box(x, 0.31, -0.17, 0.59, 0.62, 0.68, grey);
    c.box(x, 2.75, -0.17, 0.69, 0.21, 0.73, trim);
    c.box(x, 2.58, -0.17, 0.58, 0.13, 0.64, bronze);
    c.solid(x, -0.17, 0.59, 0.68, 3.45);
    if (c.high)
      for (let j = 0; j < 11; j++) c.box(x, 0.71 + 0.167 * j, 0.115, 0.477, 0.019, 0.031, trim);
  }
  for (let j = 0; j < row.bays; j++) {
    const x = w * ((j + 0.5) / row.bays - 0.5);
    c.box(x, 3.157, -1.9, 1.94, 0.209, 0.42, steel);
    c.box(x, 3.035, -1.9, 1.79, 0.058, 0.32, "#fff5cb");
  }
  const walk = new GradedPaving(c);
  let prev = -half;
  for (const x of steps) {
    const width = 5.2;
    const a = x - width / 2;
    if (a > prev) rail(c, 0, (a + prev) / 2, 0.47, a - prev, true);
    const { front: toe } = approach(c, x, 0.55, 2.56, width, floor, 3, "#aaa39a");
    for (const s of [-1, 1]) {
      c.box(x + s * 2.5, 0.018, -1.44, 0.096, 0.024, 3.78, "#ccb47e");
      c.box(x + s * 2.63, 0.39, 0.42, 0.19, 0.83, 0.21, grey);
    }
    // Each flight drains towards the street. Leave no grass between the
    // bottom tread and the original road, even on a steep crossfall.
    // Trim to the surveyed kerb of OSM 151338238. It is oblique
    // to both façades, and is only three metres from the east entrance.
    const end =
      row.lot === 154987226 ? 4.14 + x * 0.06 : row.lot === 154987222 ? 7.46 + x * 0.034 : 5.5;
    walk.box(
      x,
      0.012,
      (end + toe - 0.36) / 2,
      width + 0.34,
      0.042,
      end - toe + 0.36,
      "#b7afa1",
      true,
    );
    prev = x + width / 2;
  }
  if (prev < half) rail(c, 0, (half + prev) / 2, 0.47, half - prev, true);
  walk.finish();
  (c.scene.userData.pavedAreas ??= []).push([
    along(row, -half, -0.5),
    along(row, half, -0.5),
    along(row, half, 4),
    along(row, -half, 4),
  ]);
  skin.finish(c, row.label);
}

export const shopLots = new Map(rows.map((row) => [row.lot, row]));
