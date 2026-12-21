import type { Campus } from "./campus";
import { beach } from "./dusk-beach";
import { skyline } from "./dusk-lights";

export function buildDuskDetails(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { seed, base, ox, oz, axis } = c;
  c.place();
  c.base = undefined;
  c.seed = 1122;
  beach(c);
  skyline(c);
  c.place(ox, oz, axis);
  c.base = base;
  c.seed = seed;
}
