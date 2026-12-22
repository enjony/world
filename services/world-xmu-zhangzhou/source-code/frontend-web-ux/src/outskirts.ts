import type * as T from "three";
import { Pieces, Finish as F, type Kit } from "./kit";
import { noise } from "./survey";
import type { Land } from "./land";

// Low-detail massing beyond the surveyed campus. The gallery shows housing
// between the campus and the coast. These blocks represent the skyline only,
// without assigning real names or extending the playable boundary.
export function outskirts(
  kit: Kit,
  material: T.Material,
  land: Land,
  regional: (x: number, z: number) => number,
) {
  const b = new Pieces(),
    rng = noise(1947);
  const colours = [0xcebda8, 0xdbd2c8, 0xb69a89, 0xd6c4b3, 0xc9b9a3];
  function wing(x: number, z: number, w: number, floors: number, yaw: number, tower = false) {
    const d = tower ? 16 : 11;
    const distant = z > 420;
    const y = distant ? regional(x, z) : land.ground(x, z);
    if (y < -10.5 || y > 15) return;
    const h = floors * 3.21;
    b.frame({ x, z, yaw });
    const wall = colours[Math.floor(rng() * colours.length)]!;
    b.box(0, y + h * 0.5 - 3, 0, w, h + 6, d, wall);
    b.box(0, y + h, 0, w + 0.9, 0.59, d + 0.97, 0xb1a693, F.Stone);
    b.box(w * 0.23, y + h + 1, -0.56, w * 0.21, 2.3, d * 0.68, 0xc3b7ab);
    if (!tower) {
      b.put("hip", 0, y + h + 1.36, 0, w + 1.1, 2.34, d + 0.78, 0x934937, F.Tile);
      b.box(0, y + 1.74, d * 0.5, w - 0.56, 2.9, 0.49, 0x505552, F.Glazing);
    }
    if (distant && !tower) {
      for (const side of [-1, 1]) {
        b.box(0, y + h * 0.57, side * (d * 0.5 + 0.04), w - 1, h * 0.64, 0.44, 0x5d6864, F.Glazing);
        b.box(0, y + h * 0.63, side * (d * 0.5 + 0.15), w + 0.8, 0.91, 0.47, wall);
      }
      return;
    }
    for (const s of [-1, 1]) {
      const front = s * (d * 0.5 + 0.15);
      b.box(0, y + h * 0.5, front, w - 2, h - 2, 0.61, 0x585f61, F.Glazing);
      for (let j = 1; j < floors; j++) {
        b.box(0, y + 3.21 * j, front, w + 0.79, 1.53, 0.94, wall);
      }
      const n = Math.round(w / 4.7);
      for (let a = 1; a < n; a++) {
        const px = w * (a / n - 0.5);
        b.box(
          px,
          y + h * 0.5,
          front,
          a % 3 === 0 ? 1.89 : 1.16,
          h,
          1.11,
          a % 3 === 0 ? 0xb37458 : wall,
        );
      }
      b.box(0, y + h * 0.5, front, 0.25, h, 1.47, 0xd7d2c1, F.Steel);
      b.box(s * (w * 0.5 + 0.1), y + h * 0.5, -3, 0.37, h - 0.59, 1.43, 0x525962, F.Glazing);
    }
  }
  for (let i = -24; i <= 24; i++) {
    if (Math.abs(i) < 3 || rng() < 0.23) continue;
    const x = i * 49;
    const z = 277 + 19 * rng();
    if (land.at(x, z)) continue;
    const yaw = 0.12 * Math.sin(i * 0.66);
    wing(x, z, 26 + 12 * rng(), 3 + Math.floor(4 * rng()), yaw);
    if (rng() < 0.6) wing(x - 6, z + 64, 32, 4 + Math.floor(rng() * 5), yaw);
  }
  for (const [x, z, n, yaw] of [
    [-790, 481, 5, -0.16],
    [-328, 702, 4, -0.25],
    [327, 506, 5, 0.29],
    [884, 427, 4, 0.114],
  ] as const) {
    const h = 12 + Math.floor(rng() * 8);
    for (let i = 0; i < n; i++)
      wing(x + i * 57, z - i * 57 * yaw, 23 + rng() * 8, h + Math.floor(rng() * 5), yaw, true);
  }
  // Retain narrow gaps between adjoining lanes. Keep the towers visible
  // behind the lower roofscape, as in the east-facing campus panoramas.
  for (let j = 0; j < 3; j++)
    for (let i = -6; i <= 5; i++) {
      const z0 = 410 + j * 232;
      const district = noise(i * 103 + j * 71 + 125);
      const angle = (district() - 0.5) * 0.16;
      for (let k = 0; k < 4; k++) {
        const z = z0 + 34 + k * 54 + district() * 7;
        for (let n = 0; n < 3; n++) {
          const x = i * 194 + 36 + 61 * n + 0.12 * (z - 421) + district() * 3;
          if (district() < 0.25 || (j < 2 && Math.abs(x) < 172)) continue;
          if ((Math.abs(z - 478) < 46 || Math.abs(z - 695) < 40) && j < 2) continue;
          wing(x, z, 28 + district() * 16, 3 + Math.floor(district() * 5), angle);
        }
      }
    }
  const group = b.build(kit, material).root;
  group.name = "Outlying housing";
  for (const item of group.children) item.castShadow = false;
  return group;
}
