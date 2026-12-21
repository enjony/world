import { type Campus, disk, post, ridge, round } from "./campus";
import { gates } from "./gates";
import { flowers } from "./plants";
import { hedge, palm } from "./postcard-garden";
import { Paving } from "./postcard-paving";
import { terrainHeight } from "./relief";

const pale = "#dbd2be";
const granite = "#b0a593";

// A pair of carved stone lions flanks the white arch. Each sits on its own
// stepped plinth, clear of the middle lane and the ticket readers.
function guardian(c: Campus, side: number) {
  const x = side * 5.28,
    z = 2.91;
  const body = c.high ? ridge : round;
  const stone = "#c8bfad";
  c.solid(x, z, 1.15, 1.27, 2.53);
  c.box(x, 0.16, z, 1.13, 0.34, 1.25, granite);
  c.box(x, 0.58, z, 0.99, 0.62, 1.09, stone);
  c.box(x, 0.9, z, 1.14, 0.15, 1.26, pale);
  c.box(x, 0.557, z + 0.551, 0.73, 0.36, 0.019, "#aca591");
  c.box(x, 0.56, z + 0.566, 0.62, 0.275, 0.018, stone);
  c.add(body, x, 1.49, z - 0.032, 0.39, 0.59, 0.384, stone, 0, 0, 0.29);
  c.add(body, x, 1.74, z + 0.064, 0.471, 0.246, 0.402, pale);
  c.add(body, x, 2.117, z + 0.077, 0.381, 0.398, 0.358, stone);
  c.add(round, x, 1.739, z + 0.477, 0.076, 0.093, 0.06, granite);
  // Recess the eyes and mouth behind both cheeks and a projecting muzzle.
  c.add(body, x, 2.014, z + 0.394, 0.222, 0.057, 0.109, "#635843");
  c.add(body, x, 1.961, z + 0.394, 0.225, 0.059, 0.095, granite);
  c.add(body, x, 2.141, z + 0.5, 0.109, 0.07, 0.067, "#928571");
  for (const d of [-1, 1]) {
    const u = x + d * 0.246;
    c.add(body, u, 1.228, z - 0.19, 0.218, 0.266, 0.29, stone);
    c.add(body, u, 1.394, z + 0.286, 0.117, 0.357, 0.149, pale, 0, 0, -0.147);
    c.add(body, u, 1.064, z + 0.37, 0.149, 0.1, 0.179, stone);
    c.add(body, x + d * 0.11, 2.084, z + 0.425, 0.146, 0.086, 0.094, pale);
    c.add(round, x + d * 0.164, 2.21, z + 0.386, 0.069, 0.065, 0.041, "#665844");
    c.add(body, x + d * 0.164, 2.269, z + 0.368, 0.158, 0.054, 0.086, pale, 0, d * 0.27);
    c.add(body, x + d * 0.297, 2.39, z + 0.03, 0.12, 0.139, 0.117, stone);
    if (c.high) {
      for (let toe = -1; toe <= 1; toe++)
        c.add(round, u + toe * 0.083, 1.041, z + 0.522, 0.049, 0.061, 0.072, pale);
    }
  }
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.32;
    const u = x + 0.365 * Math.sin(a),
      v = 2.108 + 0.361 * Math.cos(a);
    c.add(body, u, v, z, 0.114, 0.119, 0.147, granite);
    if (c.high) c.add(round, u, v + 0.032, z + 0.086, 0.101, 0.092, 0.105, pale);
  }
}

// OSM 167145465 descends to the gate. Sample every corner so the stone
// paving follows the grade while the overhead lintel remains horizontal.
function promenade(c: Campus, p: Paving) {
  const colors = ["#b8b0a0", "#beb8ae", "#b2aa9f", "#bbb2a6", "#afa89e"];
  const columns = c.high ? 12 : 8;
  const pitch = 10 / columns;
  const center = (z: number) => Math.min(0, (z + 4.53) * 0.0127);
  for (let j = 0; j < 6 * columns; j++) {
    const z = 6.12 - j * pitch,
      back = z - pitch + 0.021;
    for (let i = 0; i < columns; i++) {
      const x = i * pitch - 5,
        right = x + pitch - 0.022;
      p.quad(
        [x + center(back), 0.057, back],
        [x + center(z), 0.057, z],
        [right + center(z), 0.057, z],
        [right + center(back), 0.057, back],
        colors[(i * 17 + j * 47 + i * j) % colors.length]!,
      );
    }
  }
  for (const side of [-1, 1]) {
    // Plant in the gaps between the original, more widely spaced palms.
    for (const z of [-8.6, -20.6, -34.6, -48.6])
      palm(c, 7.22 * side + center(z), z, 10.7 + Math.sin(z * 3 + side));
    const x = side * 8.69;
    hedge(c, x, -8.3, -0.43, -36.4, 0.88, "#739045");
    for (const z of [-11.2, -24.7, -38.7]) {
      const u = 5.83 * side + center(z);
      const at = c.project(u, z);
      if (c.game.solid(at.x, at.z, 0.55)) continue;
      c.solid(u, z, 0.21, 0.21, 4.1);
      c.add(post, u, 1.88, z, 0.081, 3.87, 0.081, "#45524f");
      c.add(post, u, 0.264, z, 0.136, 0.58, 0.136, "#34403d");
      c.add(disk, u, 3.828, z, 0.218, 0.29, 0.218, "#f7ebcc");
      c.add(disk, u, 4.013, z, 0.365, 0.087, 0.365, "#43534e");
      c.add(round, u, 4.06, z, 0.259, 0.089, 0.259, "#657169");
    }
  }
}

// A low red-and-green traffic island is visible below the pedestrian
// bridge. Follow the gap between Huandao Road's two carriageways.
function median(c: Campus, p: Paving) {
  const width = (t: number) => 0.42 + 0.66 * Math.sin(t * Math.PI);
  const at = (t: number, side: number) =>
    [-18 + t * 22, 0.111, 34.47 + 8.21 * t + width(t) * side] as [number, number, number];
  for (let j = 0; j < 32; j++) {
    const a = j / 32,
      b = a + 1 / 32;
    p.quad(at(a, -1), at(a, 1), at(b, 1), at(b, -1), pale);
    const [x, , z] = at((a + b) / 2, 0);
    c.add(flowers, x, 0.56, z + 0.21, 1.33, 0.82, 1, j % 4 ? "#de5843" : "#f28d37", j * 2.4);
  }
  hedge(c, -18, 34.37, 22, 8.21, 0.59, "#7d9334");
}

export function baichengDetails(c: Campus) {
  const gate = gates.find(({ id }) => id === "baicheng")!;
  const base = c.base;
  c.place(gate.x, gate.z, gate.yaw);
  c.base = terrainHeight(gate.x, gate.z);
  for (const side of [-1, 1]) {
    guardian(c, side);
    c.box(0, 12.122, 2.095 * side, 7.59, 0.091, 0.226, granite);
    c.box(0, 13.227, 2.099 * side, 7.64, 0.129, 0.281, pale);
    c.box(0, 14.67, 2.252 * side, 0.34, 0.26, 0.443, "#5d584f");
    c.box(0, 14.59, 2.481 * side, 0.26, 0.12, 0.056, "#f5dfab");
  }
  c.base = undefined;
  const p = new Paving();
  promenade(c, p);
  median(c, p);
  p.finish(c);
  c.place();
  c.base = base;
}
