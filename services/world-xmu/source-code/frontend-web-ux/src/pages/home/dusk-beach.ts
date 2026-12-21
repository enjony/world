import { promenadeCycles } from "./dusk-cycles";
import { type Campus, round, ridge } from "./campus";
import { map } from "./geography";
import { tideLine } from "./dusk-tide";
import { beachTrees } from "./dusk-trees";

// Small deposits of rounded fragments collect along the high-water mark.
// Follow the same coast segments as the wash. Leave the bare sand between
// the groups and avoid putting large, impassable rocks in the bathing area.
function shingle(c: Campus) {
  const stone = ["#a6927b", "#7e7062", "#b2a798", "#d4c5ae", "#e3d7ba"];
  const coast = map.land.filter(([x]) => x >= -322 && x <= -61);
  for (let i = 1; i < coast.length; i++) {
    const [a, b] = coast[i - 1]!,
      [u, v] = coast[i]!;
    const count = Math.floor(Math.hypot(u - a, v - b) / 4.1);
    for (let k = 0; k < count; k++) {
      const t = (k + 0.3 + 0.45 * c.rnd()) / count;
      const x = a + t * (u - a),
        z = b + t * (v - b) - (2.3 + 4.8 * c.rnd());
      for (let j = 0; j < (c.high ? 13 : 5); j++) {
        const r = 0.013 + 0.067 * c.rnd() ** 3;
        c.add(
          round,
          x + 3.7 * (c.rnd() - 0.5),
          0.011,
          z + 1.05 * (c.rnd() - 0.5),
          r,
          0.36 * r,
          0.73 * r,
          stone[Math.floor(c.rnd() * stone.length)]!,
          6 * c.rnd(),
          0.41 * c.rnd(),
        );
      }
    }
  }
}

// Granite blocks at the base of the trees border the promenade.
function edging(c: Campus) {
  for (const [x, z] of [
    [-264.4, 238],
    [-260.5, 237],
    [-274.7, 237.1],
    [-290.8, 233.7],
    [-296, 234.9],
    [-283, 250.1],
    [-290.2, 250],
    [-306, 245.4],
    [-236.1, 244.3],
    [-231, 246.1],
  ] as const) {
    const r = 0.39 + 0.29 * c.rnd();
    c.add(
      c.high ? ridge : round,
      x,
      0.072,
      z,
      r,
      0.55 * r,
      r * 0.69,
      "#918571",
      x,
      0.19 * Math.sin(x),
    );
    c.solid(x, z, r * 1.53, r * 1.23, r * 0.51);
  }
}
export function beach(c: Campus) {
  tideLine(c);
  beachTrees(c);
  promenadeCycles(c);
  edging(c);
  shingle(c);
}
