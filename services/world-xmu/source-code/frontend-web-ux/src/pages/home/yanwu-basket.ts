import * as T from "three";
import type { Campus } from "./campus";
import { distantShapes } from "./detail-shapes";
import { map, span, isYanwuCourt } from "./geography";
import { courtLight } from "./net-courts";
import { hedge } from "./postcard-garden";
import { Paving } from "./postcard-paving";
import { courtAxis, courtZone, yanwuAt, yanwuScene } from "./yanwu-plan";

// The 19 source ways give the positions. The sports department's account
// of the 2017 renovation identifies basketball despite OSM's soccer tags.
export const yanwuCourts = map.fields
  .filter(([id]) => isYanwuCourt(id))
  .map(([id, p]) => {
    const { x, z } = span(p),
      cos = Math.cos(courtAxis),
      sin = Math.sin(courtAxis);
    const [x0, z0] = yanwuAt(0, 0);
    return { id, u: (x - x0) * cos - (z - z0) * sin, v: (z - z0) * cos + (x - x0) * sin };
  });
const chalk = "#fff9df",
  blue = "#387392",
  steel = "#28554e",
  pad = "#206c68";
const hoop = new T.TorusGeometry(0.236, 0.018, 6, 28).rotateX(Math.PI / 2);
distantShapes.set(hoop, new T.TorusGeometry(0.236, 0.024, 4, 12).rotateX(Math.PI / 2));

function basket(c: Campus, u: number, v: number, s: number) {
  const pole = v + s * 14.62,
    board = v + s * 12.8,
    rim = v + s * 12.425;
  c.support(u, 1.72, pole, 0.206, 3.51, 0.23, steel);
  c.solid(u, pole, 0.41, 0.42, 3.82);
  c.box(u, 1.02, pole, 0.397, 2.02, 0.397, pad);
  c.box(u, 0.077, pole, 0.61, 0.18, 0.55, steel);
  c.box(u, 3.47, v + s * 13.7, 0.159, 0.179, 2, steel);
  c.box(u, 2.97, v + s * 13.75, 0.115, 0.127, 1.95, steel, 0, 0, s * 0.459);
  c.box(u, 3.52, board, 1.8, 1.05, 0.062, "#e9eee7");
  c.box(u, 3.335, board - s * 0.038, 0.63, 0.49, 0.026, "#d65330");
  c.box(u, 3.335, board - s * 0.057, 0.542, 0.409, 0.023, chalk);
  c.box(u, 3.059, rim + s * 0.306, 0.173, 0.089, 0.154, "#c84d23");
  c.add(hoop, u, 3.073, rim, 1, 1, 1, "#e4541f");
  if (!c.high) return;
  for (const side of [-1, 1]) {
    c.box(u + side * 0.872, 3.52, board - s * 0.04, 0.049, 1.05, 0.03, steel);
    c.box(u, 3.52 + side * 0.504, board - s * 0.04, 1.8, 0.048, 0.03, steel);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    c.box(
      u + Math.sin(a) * 0.19,
      2.88,
      rim + Math.cos(a) * 0.19,
      0.018,
      0.383,
      0.018,
      chalk,
      a,
      0,
      0.191,
    );
  }
}

export function basketballCourt(
  c: Campus,
  paint: Paving,
  u: number,
  v: number,
  halfWidth = 7.5,
  end = 14,
) {
  const rect = (x: number, z: number, w: number, d: number, y = 0.059, color = chalk) =>
    paint.slab(u + x - w / 2, u + x + w / 2, v + z - d / 2, v + z + d / 2, y, color);
  const width = halfWidth * 2;
  rect(0, 0, width, end * 2, 0.032, "#4e926e");
  rect(0, 0, width, 0.086);
  paint.ring(u, v, 1.75, 1.84, 0.061, chalk);
  for (const s of [-1, 1]) {
    rect(s * halfWidth, 0, 0.094, end * 2 + 0.1);
    rect(0, s * end, width, 0.1);
    rect(0, s * (end - 2.9), 4.9, 5.8, 0.044, blue);
    rect(0, s * (end - 5.8), 4.9, 0.089);
    paint.ring(u, v + s * (end - 5.8), 1.74, 1.83, 0.062, chalk);
    const center = s > 0 ? Math.PI : 0;
    const corner = halfWidth - 0.9,
      rim = end - 1.575,
      arc = Math.asin(corner / 6.75),
      cut = rim - 6.75 * Math.cos(arc);
    paint.ring(u, v + s * rim, 6.7, 6.8, 0.06, chalk, center - arc, center + arc);
    for (const side of [-1, 1]) {
      rect(side * 2.45, s * (end - 2.9), 0.084, 5.8);
      rect(side * corner, (s * (end + cut)) / 2, 0.091, end - cut);
    }
    basket(c, u, v + s * (end - 14), s);
  }
}

export function yanwuBasketball(c: Campus) {
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.place(...yanwuAt(0, 0), courtAxis);
  c.lot = "";
  c.rooftop = false;
  // Level mesh shared with the player surface, including the north corners.
  c.base = 5;
  c.game.areas.push({
    name: yanwuScene.name,
    en: "Yanwu Courts",
    outline: courtZone,
    rebuilt: true,
  });
  const paint = new Paving();
  // One continuous blue run-off per bank. Keep the east-west pedestrian
  // route (1213243555) open between the lower three and upper sixteen.
  paint.slab(-36.32, 31.97, -82.32, -51.13, 0.019, blue);
  paint.slab(-36.32, 31.97, -43.2, -12.19, 0.019, blue);
  paint.slab(-36.32, 31.97, -7.38, 54.48, 0.019, blue);
  paint.slab(-36.32, 15.18, 60.21, 90.94, 0.019, blue);
  for (const z of [-49, -10.45, 55.32]) {
    for (const u of [-27.4, -10.7, 6.58, 23.3]) {
      if (z === 55.32 && u > 15) continue;
      hedge(c, u - 6.05, z, 12.1, 0, 0.85, "#5e803d");
      c.solid(u, z, 12.49, 0.75, 0.87);
    }
    for (const u of [-32.9, 11.8]) courtLight(c, u, z, z === 55.32 ? Math.PI : 0);
  }
  for (const z of [-46.52, -9.08, 57.6]) {
    paint.slab(-36.28, 31.93, z - 1.13, z + 1.12, 0.027, "#c9b8a1");
  }
  // All 19 courts, markings and arcs share one mesh in either tier.
  for (const { u, v } of yanwuCourts) basketballCourt(c, paint, u, v);
  paint.finish(c);
  c.place(ox, oz, axis);
  Object.assign(c, { base, lot, rooftop });
}
