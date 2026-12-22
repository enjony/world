import { frame } from "./mesh";
import { Glass, Lime, Wood, Flags } from "./finishes";
import { crown, glazed, gilt, ivory, joint, skirt, vermilion, walnut } from "./eaves";
import { porchPiers, terrace } from "./site";
import { podium, rail } from "./podium";
import { Work } from "./workshop";

// East and west have a wider centre bay and recessed doors. The narrow ends
// look along the loggias. Posts, shadow gaps and latticework have real depth.
function facade(b: Work, a: number, y: number, level: number, w: number, d: number, main: boolean) {
  const { box } = frame(b, 0, 0, a);
  const spread = main ? [0, 0.254, 0.641, 1] : [0, 0.36, 1];
  b.surface = Wood;
  for (const h of [0.25, 3.41, 4.04, 4.52]) box(0, y + h, d + 0.08, w * 2, 0.156, 0.233, walnut);
  for (const dir of [-1, 1])
    for (let i = 1; i < spread.length; i++) {
      const u = dir * spread[i]! * w,
        v = dir * spread[i - 1]! * w,
        center = (u + v) / 2,
        width = Math.abs(u - v);
      box(u, y + 2.35, d + 0.071, 0.193, 4.7, 0.235, vermilion);
      // Blank end bays frame the upper plaque.
      if ((i === 3 && main) || (i === 2 && !main && level > 0)) continue;
      b.surface = Glass;
      const base = i === 1 && main && level === 0 ? 0.09 : 0.74,
        top = 3.241;
      box(center, y + (top + base) / 2, d + 0.039, width - 0.275, top - base, 0.086, 0x261917);
      b.surface = Wood;
      for (const k of [base, base + 0.64, top - 0.763, top])
        box(center, y + k, d + 0.148, width - 0.19, 0.119, 0.115, walnut);
      const n = Math.round(width / 0.6);
      for (let j = 0; j <= n; j++) {
        const p = v + (u - v) * (0.061 + (0.878 * j) / n);
        box(p, y + (top + base) / 2, d + 0.133, 0.071, top - base, 0.092, vermilion);
        if (j === n) continue;
        const q = v + (u - v) * (0.061 + (0.878 * (j + 0.5)) / n);
        box(q, y + base + 0.316, d + 0.087, (width * 0.88) / n - 0.04, 0.532, 0.101, 0x642d1d);
        for (const h of [top - 0.48, top - 0.245])
          box(q, y + h, d + 0.131, (width * 0.907) / n, 0.046, 0.077, walnut);
        box(q, y + top - 0.38, d + 0.142, 0.032, 0.715, 0.069, vermilion);
      }
      if (level === 2) {
        box(center, y + 3.74, d + 0.04, width - 0.172, 0.444, 0.071, 0x382320);
        for (let j = 0; j < 6; j++)
          box(
            center + ((j - 2.5) * width) / 6,
            y + 3.75,
            d + 0.131,
            0.079,
            0.503,
            0.134,
            vermilion,
          );
      }
    }
  box(0, y + 2.35, d + 0.097, 0.212, 4.7, 0.208, walnut);
}
function galleryBeam(
  b: Work,
  a: number,
  y: number,
  w: number,
  d: number,
  main: boolean,
  level: number,
) {
  const { box, at } = frame(b, 0, 0, a);
  b.surface = Wood;
  box(0, y + 3.58, d, w * 2 + 0.26, 0.28, 0.37, vermilion);
  box(0, y + 3.734, d + 0.026, w * 2 + 0.27, 0.037, 0.411, 0xc69356);
  box(0, y + 4.053, d, w * 2 + 0.38, 0.204, 0.28, walnut);
  box(0, y + 4.31, d + 0.37, w * 2 + 0.6, 0.176, 0.476, vermilion);
  box(0, y + 4.47, d + 0.623, w * 2 + 0.77, 0.153, 0.427, walnut);
  const n = main ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const u = w * ((2 * i + 1) / n - 1);
    for (const sign of [-1, 1]) {
      b.beam(at(u, y + 3.92, d), at(u + sign * 0.49, y + 3.67, d), 0.154, 0.087, vermilion);
      box(u + sign * 0.594, y + 3.69, d, 0.346, 0.118, 0.151, vermilion);
    }
  }
  if (main && level === 2) {
    // Historic horizontal boards read right to left.
    box(0, y + 3.24, d + 0.22, 5.89, 1.484, 0.244, 0x261b18);
    b.plaque("阁江甫杜", at(0, y + 3.24, d + 0.36), a, 5.77, 1.41);
  }
}
function tier(b: Work, level: number) {
  const top = level === 2,
    y = terrace + level * 6.12;
  const x = 8.45 - level * 0.761,
    z = 12.31 - level * 1.02;
  b.surface = Lime;
  // At the top wall perimeter the highest soffit is 5.330 m above the
  // floor and the lowest roof skin is 5.391 m. Terminate inside the eaves.
  const foot = y - 0.013,
    wallTop = y + (top ? 5.36 : 5.997);
  b.box(0, (foot + wallTop) / 2, 0, x * 2, wallTop - foot, z * 2, ivory);
  const u = 14.46 - 1.493 * level,
    v = 11.71 - 1.411 * level;
  for (let k = 0; k < 4; k++) {
    const main = k % 2 === 0,
      angle = ((k - 1) * Math.PI) / 2;
    facade(b, angle, y, level, main ? z : x, main ? x : z, main);
    galleryBeam(b, angle, y, main ? u : v, main ? v : u, main, level);
  }
  b.surface = Wood;
  for (const [ex, ez] of porchPiers) {
    const a = (ex * v) / 11.71,
      c = (ez * u) / 14.46;
    const r = level > 0 ? 0.213 : 0.247;
    b.part("plinth", [a, y, c], 0, 0xb3a699, level ? 0.95 : 1.08);
    b.pole(a, y + 0.225, c, r, 3.68, vermilion, 12, r * 0.907);
    b.pole(a, y + 0.312, c, r + 0.012, 0.094, walnut, 12);
    b.pole(a, y + 3.298, c, r + 0.041, 0.079, gilt, 12);
    if (Math.abs(ex) > 11.6) joint(b, [a, y + 3.61, c], (-Math.sign(ex) * Math.PI) / 2, 0.874);
    if (Math.abs(ez) > 14.4) joint(b, [a, y + 3.61, c], ez > 0 ? 0 : Math.PI, 0.874);
  }
  const outer = 20.15 - level * 2.28,
    deep = top ? 11.16 : 16.22 - level * 1.994;
  const inner = top ? 9.15 : u - 0.037,
    short = top ? 5.76 : v - 0.111;
  skirt(
    b,
    0,
    0,
    y + 4.628,
    -Math.PI / 2,
    outer,
    deep,
    inner,
    short,
    top ? 1.13 : 1.28,
    top ? 1.63 : 1.267,
  );
  if (top) {
    crown(b, 0, 0, y + 5.681, -Math.PI / 2, 9.23, 5.824, 3.56);
  } else {
    const t = y + 6.12;
    b.surface = Flags;
    b.box(0, t - 0.203, 0, short * 2 + 0.485, 0.406, inner * 2 + 0.61, 0xe7decd);
    for (const s of [-1, 1]) {
      rail(b, [short * s, t, -inner], [short * s, t, inner], true);
      rail(b, [-short, t, inner * s], [short, t, inner * s], true);
    }
  }
  if (top) {
    b.surface = 0;
    b.box(0, y + 5.46, 0, short * 2, 0.553, inner * 2, glazed);
  }
}
export function tower() {
  const b = new Work();
  podium(b);
  for (let i = 0; i < 3; i++) tier(b, i);
  return b;
}
