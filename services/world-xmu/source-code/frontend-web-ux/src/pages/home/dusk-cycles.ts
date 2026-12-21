import * as T from "three";
import { type Campus, post, round } from "./campus";
import { branch } from "./postcard-garden";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";

const tyre = new T.TorusGeometry(0.31, 0.026, 6, 22);
const steel = "#bcbbb3";
const rubber = "#2a292e";
const edge = (x: number) => 238.47 + 0.148 * (x + 261.4);

// Two seats and paired handlebars under one striped awning. Keep the body
// level and fit each wheel to the actual slope across the parking bay.
function pedalCart(c: Campus, x: number, z: number, angle: number, cloth: string) {
  const blue = "#5096ab";
  const base = terrainHeight(x, z);
  c.place(x, z, angle);
  c.base = base;
  c.solid(0, 0, 1.86, 1.28, 1.95);
  for (const s of [-1, 1]) {
    const v = s * 0.53;
    for (const d of [-1, 1]) {
      const u = 0.596 * d;
      const p = c.project(u, v);
      const y = 0.366 + terrainHeight(p.x, p.z) - base;
      c.add(tyre, u, y, v, 1, 1, 1, rubber);
      c.add(post, u, y, v, 0.055, 0.173, 0.055, steel, 0, 0, Math.PI / 2);
      if (c.high) {
        for (let k = 0; k < 7; k++) c.box(u, y, v, 0.011, 0.61, 0.01, steel, 0, (k * Math.PI) / 7);
      }
      branch(c, u, y, v, -d * 0.242, 0.84 - y, 0, 0.032, blue);
      branch(c, u, y, v, -u, 0.385 - y, -s * 0.151, 0.026, blue);
      c.add(post, 0.49 * d, 1.37, v, 0.017, 1.17, 0.017, steel);
    }
    c.box(0, 0.786, v, 1.016, 0.046, 0.05, blue);
    c.box(-0.337, 0.847, s * 0.303, 0.31, 0.104, 0.28, rubber);
    c.box(-0.51, 1.019, s * 0.303, 0.079, 0.249, 0.391, rubber);
    c.add(post, 0.354, 0.927, s * 0.28, 0.026, 0.269, 0.026, steel);
    c.box(0.354, 1.077, s * 0.28, 0.043, 0.046, 0.459, rubber);
    c.box(0.49, 0.812, s * 0.28, 0.06, 0.045, 0.541, blue);
    c.box(-0.48, 0.774, s * 0.28, 0.056, 0.055, 0.54, blue);
    branch(c, -0.313, 0.82, s * 0.301, 0.29, -0.443, 0, 0.031, blue);
    c.box(-0.041, 0.403, s * 0.297, 0.164, 0.041, 0.172, rubber);
  }
  for (const y of [0.354, 0.921]) c.box(0.007, y, 0, 0.058, 0.045, 1.06, blue);
  for (let j = 0; j < 12; j++) {
    const v = (j - 5.5) * 0.111;
    const shade = j % 2 ? cloth : "#fff6dd";
    const rise = 1.996 - 0.15 * v * v;
    c.box(0, rise, v, 1.511, 0.048, 0.116, shade, 0, 0, 0.29 * v);
    for (const d of [-1, 1]) c.box(d * 0.746, rise - 0.067, v, 0.027, 0.141, 0.113, shade);
  }
  for (const d of [-1, 1]) c.box(0, 1.878, d * 0.654, 1.513, 0.139, 0.032, cloth);
  c.base = undefined;
  c.place();
}

function walk(c: Campus) {
  const p = new Paving();
  const cuts = [
    [-261.4, 238.5],
    [-275.8, 236.2],
    [-287.4, 234.5],
  ] as const;
  const shades = ["#c5bfb4", "#beb5aa", "#b8b0a5", "#bbb5ad", "#cec5ba"];
  for (let j = 0; j < 72; j++) {
    const x = -295.5 + 0.75 * j,
      u = x + 0.735;
    for (let i = 0; i < 9; i++) {
      const z = -4.125 + i * 0.75,
        v = z + 0.734;
      const hole = cuts.some(
        ([a, b]) => Math.abs(a - x - 0.37) < 0.71 && Math.abs(b - edge(x) - z - 0.37) < 0.71,
      );
      p.quad(
        [x, 0.034, edge(x) + z],
        [x, 0.034, edge(x) + v],
        [u, 0.034, edge(u) + v],
        [u, 0.034, edge(u) + z],
        hole
          ? "#806d51"
          : i === 0 || i === 8
            ? "#968c80"
            : shades[(j * 3 + i * 13 + j * i) % shades.length]!,
      );
    }
  }
  p.finish(c);
}

export function promenadeCycles(c: Campus) {
  walk(c);
  for (const [x, cloth, angle] of [
    [-257.65, "#bb4949", -0.31],
    [-267.03, "#bf514e", -0.14],
    [-270.12, "#729295", -0.42],
    [-282.22, "#b94c44", -0.18],
    [-284.87, "#738a98", -0.43],
  ] as const)
    pedalCart(c, x, edge(x) + 0.31, angle, cloth);

  const x = -263.79,
    z = edge(x) - 1.13;
  c.base = terrainHeight(x, z);
  c.solid(x, z, 0.39, 0.39, 4.44);
  c.add(post, x, 2.16, z, 0.093, 4.42, 0.093, "#dedbd2");
  c.box(x, 3.31, z - 0.15, 0.292, 0.63, 0.245, steel);
  c.box(x, 4.17, z, 0.19, 0.22, 0.67, "#c2c1b7");
  c.add(round, x, 4.13, z + 0.42, 0.16, 0.122, 0.27, "#fcf3d4");
  c.base = undefined;
}
