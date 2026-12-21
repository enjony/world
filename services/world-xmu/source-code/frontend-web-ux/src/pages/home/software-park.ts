import { GradedPaving, footing } from "./graded-paving";
import { terrainHeight } from "./relief";
import { Campus, disk } from "./campus";

// Way 565178510 is a land-use polygon. These are roof traces within the
// parcel, not individual mapped buildings. See data/survey/haiyun-software.
type Wing = [x: number, z: number, w: number, d: number, yaw: number, floors: number];
const white = "#e9e7df",
  coping = "#f5f0e8",
  blue = "#466267",
  jade = "#2d6863",
  shade = "#9eaaa8";
const east: Wing[] = [
  [1014, 380, 22, 87, -0.092, 3],
  [1098, 404, 20, 48, 0.078, 8],
  [1094, 451, 20, 41, -0.32, 7],
  [1093, 475, 20, 14, -0.3, 4],
  [1026, 532, 55, 18, -0.31, 5],
  [1060, 553, 23, 17, -0.31, 3],
  [1090, 533, 20, 35, -0.29, 6],
  [1085, 557, 22, 15, -0.29, 4],
];
// Each bank follows its own setback around the central garden.
// Connected sections are joined at the ends, preserving the open courtyards.
const north: Wing[][] = [
  [
    [1142, 134, 78, 31, 0.205, 8],
    [1189, 127, 56, 29, 0.015, 8],
    [1236, 121, 46, 31, 0.246, 8],
  ],
  [
    [1306, 108, 56, 32, 0.26, 7],
    [1326, 134, 18, 49, 0.027, 7],
  ],
  [
    [1270, 181, 29, 39, 0.1, 7],
    [1293, 160, 60, 23, 0.51, 7],
    [1324, 172, 21, 55, -0.04, 7],
    [1275, 203, 40, 18, -0.12, 6],
  ],
  [
    [1205, 222, 20, 42, 0.19, 8],
    [1218, 206, 33, 20, 0.5, 8],
    [1230, 227, 18, 61, -0.14, 8],
    [1215, 251, 40, 19, -0.14, 8],
  ],
  [
    [1065, 163, 54, 22, 0.77, 7],
    [1045, 203, 25, 61, -0.3, 7],
    [1077, 242, 95, 26, -0.15, 7],
    [1121, 223, 25, 42, -0.33, 7],
    [1113, 200, 39, 22, -0.88, 7],
  ],
];
function block(c: Campus, [x, z, w, d, a, floors]: Wing, modern = false, curve = false) {
  const pitch = modern ? 4.15 : 3.55,
    h = pitch * floors;
  c.place(x, z, a);
  c.solid(0, 0, w, d, h + 0.58);
  if (!c.scene.userData.recordLot) {
    footing(c, w, d, c.base!, 0.3);
    return;
  }
  c.box(0, h / 2 - 0.15, 0, w, h + 0.3, d, modern ? "#52616b" : blue);
  c.box(0, h + 0.14, 0, w + 0.92, 0.32, d + 0.98, coping);
  c.box(0, h + 0.32, 0, w - 1.1, 0.095, d - 1.19, shade);
  if (!curve) {
    c.box(0, h + 1.22, 0, w * 0.44, 2.1, d * 0.33, white);
    c.box(0, h + 2.37, 0, w * 0.45, 0.28, d * 0.35, coping);
    for (let i = -2; i <= 2; i++)
      c.box(
        i * w * 0.073,
        h + 2.57,
        0,
        w * 0.062,
        0.15,
        d * 0.27,
        modern ? "#657582" : "#b7b5ac",
        0,
        0.04,
      );
  }
  for (let i = 0; i < floors; i++) {
    const y = i * pitch;
    c.box(0, y + 0.53, 0, w + 0.6, modern ? 0.48 : 0.81, d + 0.61, white);
    if (modern || i === 0 || i === floors - 1)
      c.box(0, y + 0.92, 0, w + 1.04, 0.13, d + 1.12, coping);
  }
  for (const s of [-1, 1]) {
    const n = Math.max(3, Math.round(w / 2.08));
    for (let k = 0; k <= n; k++) {
      const thick = k === 0 || k === n || k % 4 === 0;
      c.box(
        (k / n - 0.5) * w,
        h / 2,
        s * (d / 2 + 0.12),
        thick ? 0.31 : 0.092,
        h,
        thick ? 0.49 : 0.19,
        thick ? white : shade,
      );
    }
    if (curve) continue;
    const m = Math.max(2, Math.round(d / 2.35));
    for (let j = 1; j < m; j++)
      c.box(s * (w / 2 + 0.14), h / 2, (j / m - 0.5) * d, j % 3 ? 0.13 : 0.58, h, 0.177, white);
    if (!modern)
      c.box(s * w * 0.5, h * 0.5, -s * d * 0.29, 0.9, h, Math.min(3.54, d * 0.23), white);
  }
}
function atrium(c: Campus) {
  // Two curved towers around an open arrival court. Recesses divide the crowns.
  for (const sign of [-1, 1]) {
    c.lot = "厦门软件园一期 · " + (sign < 0 ? "弧形西楼" : "弧形东楼");
    if (!c.scene.userData.recordLot)
      c.base = sign < 0 ? terrainHeight(1030.033, 315.146) : terrainHeight(1088.214, 315.426);
    for (let j = 0; j < 9; j++) {
      const a = sign * (0.149 + j * 0.172);
      const x = 1059.2 + 43.6 * Math.sin(a),
        z = 339.7 - 43.6 * Math.cos(a);
      const floors = (sign < 0 ? 10 : 15) - (j > 6 ? 1 : 0);
      block(c, [x, z, 9.74, 21, a, floors], false, true);
      c.place(x, z, a);
      if (c.scene.userData.recordLot) {
        c.box(0, floors * 3.55 + 1.31, -3.6, 8.64, 2.45, 7.92, white);
        c.box(0, floors * 3.55 + 2.54, -3.6, 8.94, 0.25, 8.24, coping);
        c.box(0, floors * 3.55 + 2.73, -3.6, 7.64, 0.17, 6.76, shade);
        for (let i = 0; i < 4; i++)
          c.box(-3.09 + 2.06 * i, floors * 3.55 + 2.94, -3.7, 1.18, 0.32, 5.69, white);
      }
    }
    c.place(1059.2 + sign * 33.81, 338.35);
    const h = (sign < 0 ? 9 : 14) * 3.55;
    c.add(disk, 0, h / 2, 0, 5.5, h, 5.5, jade);
    c.solid(0, 0, 10.62, 10.62, h + 0.32);
    for (let j = 0; j <= h / 3.55; j++) c.add(disk, 0, 0.27 + 3.55 * j, 0, 5.8, 0.54, 5.8, white);
    for (let j = 0; j < 20; j++) {
      const a = (j * Math.PI) / 10;
      c.box(5.53 * Math.sin(a), h / 2, 5.53 * Math.cos(a), 0.102, h, 0.12, shade, a);
    }
    c.add(disk, 0, h + 0.54, 0, 5.02, 0.08, 5.02, shade);
  }
  c.place(1059.2, 340.6);
  c.add(disk, 0, 0.03, 0, 28.7, 0.13, 33.11, "#c6bbaa");
  c.add(disk, 0, 0.16, 0, 7.1, 0.32, 9.47, white);
  c.add(disk, 0, 0.33, 0, 6.5, 0.13, 8.88, "#597e7b");
}
function approach(c: Campus) {
  const record = c.scene.userData.recordLot;
  // The gate is a single rigid structure. Its road and curbs follow the
  // sloping approach independently, with the portal feet set into the bank.
  c.lot = record ? "厦门软件园一期 · 西侧入口" : "";
  if (!record) c.base = terrainHeight(987.9, 477.9);
  const road = new GradedPaving(c);
  c.place(987.9, 477.9, -Math.PI / 2 - 0.11);
  // Reach the edge of the mapped cross street (way 127162296) at x≈972.
  // End the wide throat at the first bend, so its curb never crosses a lane.
  const start = record ? 11.8 : 16.9;
  const end = record ? -29.8 : -19.8;
  const middle = (start + end) / 2;
  const run = start - end;
  const lift = record ? 0 : -0.075;
  road.box(0, 0.036 + lift, middle, 13.94, 0.14, run, "#807f78");
  road.box(0, 0.084 + lift, middle, 0.14, 0.094, run, "#e1c15e");
  for (const side of [-1, 1]) {
    road.box(side * 6.69, 0.134 + lift, middle, 0.36, 0.22, run - 0.6, white);
    road.box(side * 5.64, 0.103 + lift, middle, 0.115, 0.039, run - 0.6, coping);
    for (let j = 0; j < 3; j++)
      road.box(side * 4.83, 0.147 + lift, -2.51 * j, 0.106, 0.043, 1.32, coping);
  }
  c.box(8.19, 4.81, 0, 4.84, 9.82, 1.83, white, 0, -0.221);
  c.solid(7.61, 0, 4.56, 1.89, 10.32);
  c.box(0.76, 8.84, 0, 19.81, 1.36, 1.87, white, 0, 0.105);
  c.box(-8.68, 3.98, 0, 0.51, 7.99, 1.8, white);
  c.solid(-8.68, 0, 0.58, 1.8, 7.99);
  [..."厦门软件园"].forEach((ch, i) => {
    const y = 7.01 - 1.28 * i;
    c.sign(ch, 8.19 + (y - 4.81) * 0.226, y, 0.943, 1.43, 1.38, "transparent", "#ba3529");
  });
  c.add(disk, 8.96, 8.45, 0.962, 0.456, 0.085, 0.456, "#af3826", 0, 0, Math.PI / 2);
  c.box(8.96, 8.03, 0.978, 1.16, 0.164, 0.16, "#316489");
  for (const [ax, az, bx, bz] of [
    [1007, record ? 476 : 480, 1058, 463],
    [1058, 463, 1062, 372],
    [1058, 463, 1072, 521],
    [1062, 372, 1059, 354],
  ] as const) {
    c.place((ax + bx) / 2, (az + bz) / 2, Math.atan2(bx - ax, bz - az));
    const L = Math.hypot(bx - ax, bz - az);
    road.box(0, record ? 0.023 : -0.032, 0, 7.65, 0.11, L + 4, "#888680");
    for (const side of [-1, 1]) {
      // Keep the west side of the junction open on both through lanes.
      const skip = !record && ax === 1058 && side * (bz - az) < 0 ? 4.8 : 0;
      const trim = !record && bx === 1058 ? 4.8 : 0;
      road.box(
        side * 3.75,
        record ? 0.097 : 0.047,
        (skip - trim) / 2,
        0.21,
        0.21,
        L - trim - skip,
        white,
      );
    }
  }
  road.finish();
}
export function softwarePark(c: Campus) {
  const old = c.base;
  c.base = 0;
  atrium(c);
  east.forEach((wing, i) => {
    c.lot = "厦门软件园一期 · 南区 " + (i + 1);
    if (!c.scene.userData.recordLot) c.base = terrainHeight(wing[0], wing[1]);
    block(c, wing);
  });
  // Each connected group has one Blender origin (models/manifest.json).
  // Reuse those levels across every wing to keep the floor slabs aligned.
  const origins = [
    [1184.415, 127.976],
    [1314.843, 119.495],
    [1291.429, 177.384],
    [1217.539, 226.743],
    [1081.532, 209.173],
  ] as const;
  north.forEach((wings, i) => {
    if (!c.scene.userData.recordLot) {
      const [x, z] = origins[i]!;
      c.base = terrainHeight(x, z);
    }
    c.lot = "厦门软件园一期 · 北区 " + (i + 1);
    wings.forEach((w) => block(c, w, true));
  });
  approach(c);
  // Preserve the original campus planting sequence outside this garden.
  const seed = c.seed;
  c.base = undefined;
  c.place();
  for (let k = 0; k < 12; k++) {
    const z = 363 + k * 8.73;
    c.tree(988 - (z - 365) * 0.102, z, false, 1.51);
    c.tree(1035 + 2.5 * Math.cos(k), z, false, 1.13);
    c.tree(1050 + 1.62 * Math.sin(k * 0.6), z, k % 3 !== 1, 1.14);
    if (k < 8) c.tree(1076 + Math.sin(k) * 2, z, true, 1.3);
  }
  for (let k = 0; k < 10; k++) {
    c.tree(991 + k * 9.94, 491 + Math.cos(k) * 3.7, k % 2 === 0, 1.11);
    c.tree(991 + k * 10, 568 + 3.06 * k, false, 1.63);
  }
  c.seed = seed;
  c.lot = "";
  c.base = old;
  c.place();
}
