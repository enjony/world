import type { Campus } from "./campus";
import { approach } from "./campus-approaches";
import { arcadeBays, furongHouses, gardenGates } from "./furong-plan";
import { Finishes, fitOut } from "./interior-finish";
import { walks } from "./walk-surfaces";

export function furongArcades(c: Campus, hall: number) {
  const [, , , w, d] = furongHouses[hall - 1]!;
  const f = d / 2,
    half = w / 2,
    top = 0.515;
  const { count, bay } = arcadeBays(w);
  const base = c.base!,
    ground = walks(c);
  // Follow the recessed façade and the central projecting gatehouse.
  // A solid ring at the edge of the roof would seal both galleries.
  c.solid(0, -1.18, w, d - 2.36, 11.95);
  c.solid(0, f - 0.875, 11, 2.97, 15.69);
  const skin = new Finishes();
  const name = "芙蓉" + hall + "号楼 · 连廊";
  const ring = (u: number, v: number): [number, number] => {
    const p = c.project(u, v);
    return [p.x, p.z];
  };
  c.game.areas.unshift({
    name,
    en: "Furong arcade",
    rebuilt: true,
    outline: [ring(-half, -f), ring(half, -f), ring(half, f + 4.69), ring(-half, f + 4.69)],
  });
  for (const side of [-1, 1]) {
    c.solid(side * (half - 5.51), f - 1, 11.02, 2.4, 12.36);
    const a = side * 5.5,
      b = side * (half - 11);
    const l = Math.min(a, b),
      r = Math.max(a, b);
    // The existing Blender stone course is at 0.41 with thickness 0.21.
    // Keep its actual top, bay positions and openings in both tiers.
    ground.landing(c, (l + r) / 2, f - 1.13, r - l, 2.52, base + top, 1);
    ground.room(c, l, r, f - 2.39, f + 0.13, top, "连廊两端有台阶通向花园", { openAir: true });
    ground.wall(c, (l + r) / 2, f - 1.13, r - l, 2.52, base + 4.17, base + 11.82);
    skin.floor(c, l, r, f - 2.39, f + 0.13, top, hall === 4 ? "#c6ab97" : "#b2afa5", 0);
    for (let i = 0; i < count; i++) {
      const x = side * (5.5 + (i + 0.5) * bay),
        pier = x + (side * bay) / 2;
      c.solid(pier, f - 0.26, 0.61, 0.73, 11.99);
      if (i % 2 === 1) {
        fitOut(c, () => {
          c.box(x, 4.074, f - 1.34, 1.19, 0.184, 0.345, "#50645d");
          c.box(x, 3.966, f - 1.34, 1.03, 0.04, 0.266, "#fff3cc");
        });
      }
    }
    for (const u of gardenGates(w)) {
      approach(c, side * u, f + 0.13, f + 2.37, 2.27, base + top, 3, "#af9e8b");
      for (const k of [-1, 1]) {
        c.box(side * u + k * 1.19, 0.54, f + 0.23, 0.178, 1.04, 0.28, "#aa9782");
        c.box(side * u + k * 1.19, 1.09, f + 0.23, 0.241, 0.122, 0.323, "#ddd3bb");
        ground.wall(c, side * u + k * 1.19, f + 0.23, 0.22, 0.29, base - 0.09, base + 1.14);
      }
    }
  }
  skin.finish(c, name);
}
