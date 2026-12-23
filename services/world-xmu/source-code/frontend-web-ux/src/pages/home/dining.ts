import { furongHall } from "./furong-court";
import { qinyeStairs } from "./landmark-stairs";
import { furongRooms } from "./furong-dining";
import * as T from "three";
import { Campus, disk, post } from "./campus";
import { brick, granite, sill, pane, timber, arcade, windowBay } from "./living-kit";
import { terrainHeight } from "./relief";
import type { Outline } from "./geography";
import { walls } from "./terrain";

// Qinye keeps its oval plan. The outward normal at a point of an ellipse
// is perpendicular to its tangent, not a radial line through its centre.
const dome = new T.CylinderGeometry(0.69, 1, 1, 64);
export function qinyeCanteen(c: Campus) {
  const ox = -462,
    oz = -411;
  c.place(ox, oz, -0.4);
  c.base = terrainHeight(ox, oz);
  const outline: Outline = [];
  for (let j = 0; j < 40; j++) {
    const a = (j * Math.PI) / 20;
    const { x, z } = c.project(21.12 * Math.sin(a), 16.75 * Math.cos(a));
    outline.push([x, z]);
  }
  walls(c.game, outline, 15);
  c.add(disk, 0, 6.15, 0, 14.32, 12.37, 10.76, "#4c4039");
  for (const y of [0.06, 4.11, 8.45, 10.12, 13.14]) {
    c.add(disk, 0, y, 0, y < 1 ? 22.4 : 21.32, 0.35, y < 1 ? 17.6 : 16.85, granite);
  }
  c.add(dome, 0, 14.32, 0, 22.72, 2.53, 18.19, "#41695f");
  c.add(disk, 0, 13.05, 0, 22.96, 0.4, 18.27, timber);
  c.add(disk, 0, 15.65, 0, 15.74, 0.34, 12.56, granite);
  c.add(dome, 0, 16.55, 0, 10.16, 1.55, 8.3, "#698381");
  for (let i = 0; i < 36; i++) {
    const a = ((i + 0.5) * Math.PI) / 18;
    const dx = Math.sin(a),
      dz = Math.cos(a);
    const angle = Math.atan2(dx * 16.75, dz * 21.12);
    const x = dx * 20.22,
      z = dz * 15.91;
    const entrance = i < 2 || i > 33 || (i >= 23 && i < 27);
    if (!entrance) {
      c.box(x, 4.89, z, 1.58, 9.77, 1.54, brick, angle);
      for (let k = 0; k < 9; k++) c.box(x, 0.98 + k * 0.99, z, 1.61, 0.082, 1.57, timber, angle);
      c.box(x, 9.53, z, 1.84, 0.67, 1.82, sill, angle);
      c.box(x, 5.14, z, 1.63, 0.19, 1.57, granite, angle);
    }
    c.add(post, dx * 19.82, 6.54, dz * 15.38, 0.29, 13.05, 0.29, granite);
    c.box(dx * 19.81, 8.92, dz * 15.67, 2.65, 0.95, 0.095, "#3b3936", angle);
    if (!entrance) {
      const gallery = i > 26 && i < 34;
      const gx = dx * (gallery ? 14.74 : 18.47),
        gz = dz * (gallery ? 11.48 : 14.86);
      c.box(gx, 4.76, gz, 3.72, 8.83, 0.11, pane, angle);
      for (const y of [2.77, 7.11])
        c.box(gx + dx * 0.13, y, gz + dz * 0.13, 3.55, 0.13, 0.14, sill, angle);
      if (gallery) c.box(gx + dx * 0.51, 2.15, gz + dz * 0.51, 0.71, 4.01, 0.78, brick, angle);
    }
  }
  for (const s of [-1, 1]) {
    c.box(s * 5.61, 5.22, 16.12, 0.61, 10.42, 0.68, granite);
    c.box(s * 4.15, 2.15, 13.07, 1.86, 4.26, 0.39, brick);
  }
  c.box(0, 6.67, 16.22, 10.81, 4.28, 0.45, "#622726");
  c.sign("勤 业 餐 厅", 0, 7.51, 16.5, 7.69, 1.32, "#00000000", "#ffe3a7");
  c.sign("欢 迎 您", 0, 5.83, 16.5, 5.1, 1.36, "#00000000", "#ffdc82");
  c.box(0, 2.2, 13.66, 6.64, 4.31, 0.13, "#253131");
  for (let j = -3; j <= 3; j++) c.box(j * 1.08, 2.2, 13.76, 0.075, 4.22, 0.1, granite);
  if (!c.scene.userData.recordLot) qinyeStairs(c);
  // The exterior flight meets the first landing beside the entrance.
  c.box(7.1, 2.02, 16.71, 2.86, 4.04, 4.36, brick);
  for (let i = 0; i < 20; i++) {
    const h = 4.05 - i * 0.195,
      x = 8.66 + i * 0.398;
    c.box(x, h / 2, 16.93, 0.41, h, 3.75, granite);
    c.box(x, (h + 0.74) / 2, 18.72, 0.41, h + 0.74, 0.38, brick);
    c.box(x, h + 0.74, 18.72, 0.41, 0.117, 0.42, sill);
  }
  // A row of tables follows the outside of the curved gallery.
  for (let i = 0; i < 6; i++) {
    const a = 0.49 + i * 0.171,
      x = -16.97 * Math.sin(a),
      z = 13.58 * Math.cos(a);
    c.box(x, 0.99, z, 1.43, 0.09, 0.63, sill, -a);
    for (const side of [-1, 1]) {
      c.box(
        x + side * 0.46 * Math.cos(a),
        0.61,
        z + side * 0.46 * Math.sin(a),
        0.091,
        0.71,
        0.51,
        timber,
        -a,
      );
      c.box(
        x + side * 0.54 * Math.sin(a),
        0.67,
        z - side * 0.54 * Math.cos(a),
        1.49,
        0.1,
        0.28,
        granite,
        -a,
      );
      c.box(
        x + side * 0.54 * Math.sin(a),
        0.43,
        z - side * 0.54 * Math.cos(a),
        0.81,
        0.46,
        0.13,
        timber,
        -a,
      );
    }
  }
  c.base = undefined;
}

const tyre = new T.TorusGeometry(0.34, 0.032, 4, 16);
function bicycles(c: Campus, start = -9.9, row = 38.94) {
  for (let i = 0; i < 9; i++) {
    const x = start + i * 1.12,
      z = row + 0.42 * Math.sin(i);
    const color = ["#496364", "#63849c", "#bf883f"][i % 3]!;
    for (const s of [-1, 1]) {
      c.add(tyre, x, 0.365, z + s * 0.52, 1, 1, 1, "#292823", Math.PI / 2);
      c.box(x, 0.62, z + s * 0.311, 0.054, 0.68, 0.05, color, 0, 0, -s * 0.51);
    }
    c.box(x, 0.63, z, 0.065, 0.062, 0.76, color);
    c.box(x, 0.91, z + 0.18, 0.16, 0.062, 0.27, "#242623");
    c.box(x, 0.98, z - 0.3, 0.54, 0.043, 0.062, "#a6a299");
  }
}

export function furongCanteen(c: Campus) {
  // Three floors and an open corner court bridged by a white steel roof grid.
  c.place(furongHall.x, furongHall.z, furongHall.yaw);
  const clay = "#bf7663";
  c.box(1.87, -0.67, -9.89, 36.32, 1.42, 42.54, granite);
  c.box(1.87, -0.67, 22.91, 36.62, 1.42, 23.95, granite);
  for (let j = 0; j < 7; j++)
    c.box(1.87, -0.14 - j * 0.15, 35.02 + j * 0.36, 36.63, 0.31, 0.39, granite);
  c.box(1.9, 6.53, -9.92, 36.2, 13.06, 42.34, clay);
  c.box(12.07, 6.48, 22.83, 15.82, 12.96, 23.52, clay);
  c.box(-13.46, 6.45, 17.23, 5.84, 12.9, 12.86, clay);
  c.box(-18.28, 6.46, -26.23, 5.6, 12.9, 10.12, clay);
  for (const y of [0.32, 4.19, 8.44, 12.77]) {
    c.box(1.99, y, -10, 36.7, 0.57, 42.82, granite);
    c.box(12.08, y, 22.84, 16.21, 0.58, 23.86, granite);
    c.box(-13.47, y, 17.22, 6.05, 0.55, 13.01, granite);
    if (y < 12)
      for (let k = 0; k < 6; k++) c.box(-16.34, y + 2, -15 + k * 5.47, 0.13, 1.96, 3.66, pane);
  }
  for (let i = 0; i < 7; i++) {
    for (const y of [2.5, 6.51, 10.55]) {
      const z = -24.56 + i * 8.35;
      c.box(20.07, y, z, 0.16, 2.19, 5.96, pane);
      for (const dz of [-1.94, 0, 1.94]) c.box(20.18, y, z + dz, 0.16, 2.2, 0.088, sill);
    }
  }
  for (let j = 0; j < 5; j++)
    for (const y of [6.61, 10.71]) windowBay(c, -8.67 + j * 2.68, y, 11.37, 2.55, 2.36, sill);
  c.box(-2.89, 2.1, 11.41, 14.8, 4.16, 0.31, "#353432");
  if (c.scene.userData.recordLot)
    c.sign("芙  蓉  餐  厅", -3.12, 3.61, 11.67, 11, 1.2, "#d6cbbb", "#9d2623");
  for (const x of [-10.22, 4.19]) {
    c.box(x, 6.68, 34.37, 0.91, 13.36, 0.96, sill);
    c.box(x, 12.93, 22.92, 0.88, 1.03, 23.75, sill);
  }
  c.box(-3.01, 12.92, 34.32, 15.35, 1.09, 1.06, sill);
  for (let i = 0; i <= 5; i++) c.box(-10.1 + i * 2.86, 12.97, 22.84, 0.12, 0.16, 23.21, "#62625b");
  for (let i = 0; i < 8; i++) {
    const z = 12.51 + i * 2.9;
    for (const y of [12.57, 13.19]) c.box(-3.04, y, z, 14.15, 0.081, 0.087, "#616660");
    if (i < 7)
      for (let j = 0; j < 5; j++)
        c.box(-8.7 + j * 2.87, 12.88, z + 1.45, 4.06, 0.087, 0.087, "#777568", Math.PI * 0.25);
  }
  for (const y of [4.15, 8.42]) {
    c.box(2.35, y, 22.51, 4.33, 0.51, 21.98, sill);
    c.box(0.2, y + 0.56, 22.51, 0.14, 0.88, 22, granite);
  }
  for (const z of [14.1, 20.4, 26.7, 32.6]) c.add(post, 0.89, 4.33, z, 0.28, 8.66, 0.28, sill);
  c.box(12.38, 1.94, 34.63, 14.51, 3.8, 0.16, "#30424c");
  for (let i = 0; i < 5; i++) c.box(6.03 + i * 3.2, 1.95, 34.79, 0.18, 3.78, 0.3, granite);
  c.sign("芙  蓉", 15.55, 7.39, 34.84, 5.15, 1.93, "#00000000", "#f4d99c");
  c.sign("餐  厅", 15.55, 5.77, 34.84, 5.15, 1.93, "#00000000", "#f4d99c");
  c.sign("校园服务", 11.9, 3.89, 34.93, 13.72, 0.97, "#d9dbdb", "#445f78");
  for (const y of [6.51, 10.55]) {
    for (let j = 0; j < 4; j++) {
      const z = 14.07 + j * 5.55;
      c.box(4.14, y, z, 0.136, 2.35, 3.63, pane);
      c.box(4.05, y, z, 0.128, 2.35, 0.1, sill);
    }
  }
  for (let j = 0; j < 21; j++) {
    const h = 4.15 - j * 0.193;
    c.box(-1.61, h / 2, 21.02 + j * 0.39, 3.14, h, 0.41, granite);
  }
  c.box(-1.61, 4.14, 19.76, 3.23, 0.52, 2.61, sill);
  c.box(-3.1, 3.13, 24.92, 0.1, 0.1, 9.01, timber, 0, 0, 0.46);
  for (let j = 0; j < 6; j++)
    c.box(-3.1, 4.6 - j * 0.77, 21.02 + j * 1.56, 0.08, 1.08, 0.08, timber);
  arcade(c, -13.34, 0, 24.5, 4.39, 4.56, clay, true, 0.59);
  for (let j = 0; j < 5; j++) {
    c.box(-10.48, 3.77 + 1.5 * j, 13.28 + (j % 2) * 2.16, 0.21, 1.2, 1.2, granite);
    c.box(
      -10.33,
      3.77 + 1.5 * j,
      13.28 + (j % 2) * 2.16,
      0.17,
      0.73,
      0.73,
      sill,
      0,
      0,
      Math.PI / 4,
    );
  }
  const { x, z } = c.project(-16.41, 8);
  c.place(x, z, 0.346 - Math.PI / 2);
  for (let j = 0; j < 3; j++) arcade(c, 4.1 + j * 4.05, 0, 0.67, 4.05, 4.36, clay, true, 0.63);
  c.place(furongHall.x, furongHall.z, furongHall.yaw);
  c.base = undefined;
  if (c.scene.userData.recordLot) bicycles(c);
  else {
    c.base = terrainHeight(furongHall.x, furongHall.z);
    furongRooms(c);
    c.base = undefined;
    // Keep the original nine bicycles beside the shop, clear of both
    // walking lines. Sample the new paving under each wheel.
    const lot = c.lot;
    c.lot = "";
    bicycles(c, 6.44, 37.12);
    c.solid(10.92, 37.12, 9.55, 2.53, 1.08);
    c.lot = lot;
  }
}
