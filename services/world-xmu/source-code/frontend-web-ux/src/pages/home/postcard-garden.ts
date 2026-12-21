import { type Campus, post, round } from "./campus";
import { crossesRoad } from "./paving";
import { canopy, leaf } from "./plants";

export function branch(
  c: Campus,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  radius: number,
  color: string,
) {
  c.add(
    post,
    x + dx / 2,
    y + dy / 2,
    z + dz / 2,
    radius,
    Math.hypot(dx, dy, dz),
    radius,
    color,
    Math.atan2(dx, dz),
    0,
    Math.atan2(Math.hypot(dx, dz), dy),
  );
}

export function hedge(
  c: Campus,
  x: number,
  z: number,
  dx: number,
  dz: number,
  height = 0.77,
  shade = "#87a23e",
) {
  const n = Math.ceil(Math.hypot(dx, dz) / (height * (c.high ? 0.84 : 1.1)));
  for (let j = 0; j <= n; j++) {
    const px = x + (dx * j) / n,
      pz = z + (dz * j) / n;
    const a = 2.4 * j;
    for (let k = 0; k < 2; k++)
      c.add(
        canopy,
        px,
        height * 0.48,
        pz,
        height * 2.14,
        height * 1.43,
        1,
        k ? shade : "#607b36",
        a + k * 1.57,
        0,
        0.32 * Math.sin(a),
      );
  }
}

function clear(c: Campus, x: number, z: number) {
  const p = c.project(x, z);
  return !crossesRoad(p.x, p.z, 0, 0.9) && !c.game.solid(p.x, p.z, 1.45);
}

// Smooth grey royal palms with a swollen base, a green crownshaft and
// hanging leaflets. The existing frond geometry receives the campus wind.
export function palm(c: Campus, x: number, z: number, h: number, whitewash = false) {
  if (!clear(c, x, z)) return;
  c.solid(x, z, 0.52, 0.52, h);
  c.add(
    post,
    x,
    whitewash ? 0.61 : 0.36,
    z,
    0.382,
    whitewash ? 1.38 : 0.88,
    0.382,
    whitewash ? "#eae6dc" : "#a49b84",
  );
  c.add(post, x, h * 0.45, z, 0.285, h * 0.9, 0.285, "#c2b9a4");
  c.add(post, x, h * 0.927, z, 0.239, h * 0.162, 0.239, "#687345");
  if (c.high)
    for (let i = 1; i < 15; i++) {
      c.add(
        post,
        x,
        0.42 + h * 0.055 * i,
        z,
        0.289 - 0.00265 * i,
        0.041,
        0.289 - 0.00265 * i,
        "#928f80",
      );
    }
  c.add(round, x, h - 0.25, z, 0.51, 0.57, 0.51, "#594836");
  const count = c.high ? 13 : 9;
  for (let i = 0; i < count; i++) {
    const len = 0.83 + 0.13 * Math.cos(i * 3.47 + h);
    c.add(
      leaf,
      x,
      h,
      z,
      1.04,
      1.32,
      len,
      ["#416c38", "#739345", "#95ae43", "#547331"][i % 4]!,
      h + i * 2.4,
      0,
      0.79 - 0.27 * (i % 5),
    );
  }
}

// Whitewashed avenue trees with a broad, flattened crown. Keep branches
// above the public way and bollards clear of trunks.
export function shadeTree(c: Campus, x: number, z: number, s: number) {
  if (!clear(c, x, z)) return;
  c.solid(x, z, 0.45 * s, 0.45 * s, 4.9 * s);
  c.add(post, x, 1.4 * s, z, 0.235 * s, 3 * s, 0.235 * s, "#68513f");
  c.add(post, x, 0.51 * s, z, 0.246 * s, 1.18 * s, 0.246 * s, "#dfdcd1");
  for (let i = 0; i < 6; i++) {
    const a = x + 2.4 * i,
      len = i === 5 ? 0.26 : 1.94;
    const dx = s * len * Math.sin(a),
      dz = s * len * Math.cos(a);
    const h = s * (i === 5 ? 5.15 : 4.04 + 0.39 * Math.sin(1.43 * i));
    branch(c, x, 2.04 * s, z, dx, h - 2.04 * s, dz, 0.122 * s, "#59473b");
    for (let j = 0; j < 3; j++)
      c.add(
        canopy,
        x + dx,
        h + 0.19 * j,
        z + dz,
        5.2 * s,
        3.21 * s,
        1,
        i % 2 ? "#6d9245" : "#809b54",
        a + j * 1.13,
        0.13 * Math.sin(a),
        (j - 1) * 0.83,
      );
  }
}
