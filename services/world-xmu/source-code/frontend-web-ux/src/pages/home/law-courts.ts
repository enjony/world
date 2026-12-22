import type { Campus } from "./campus";
import { buildLot, gradedWalk } from "./mapped-lots";
import { atLaw, lawAxis, lawCourts, lawYard } from "./law-courts-plan";
import { Paving } from "./postcard-paving";
import { basketballCourt } from "./yanwu-basket";
import { terrainHeight } from "./relief";

// The university illustration shows two marked courts, each with hoops at
// both ends. Share the backboard, rim and paint geometry with Yanwu.
export function lawBasketball(c: Campus) {
  buildLot(c, () => {
    c.game.areas.push({
      name: lawCourts.name,
      en: "Basketball",
      outline: lawYard,
      rebuilt: true,
    });
    (c.scene.userData.pavedAreas ??= []).push(lawYard);
    gradedWalk(
      c,
      [[353.2, 333.5], [351.9, 334.8], atLaw(14.52, -12.98), atLaw(0.1, -12.98)],
      1.61,
      "#c5b39d",
    );
    // The old campus view shows a belt of trees, with a break at the
    // northeast path. Anchor each trunk to the surrounding banks.
    for (const z of [334.3, 341.7, 349.1, 356.2]) c.tree(314, z, false, 1.58);
    for (const x of [319.6, 327.4, 335.2, 343.1]) c.tree(x, 327.4, false, 1.51);
    for (const x of [314.8, 322, 329.1, 341.6, 350.3, 356.8])
      c.tree(x, 367 + Math.sin(x) * 1.23, false, 1.78);
    for (const z of [352.8, 359.4]) c.tree(358.6, z, false, 1.65);
    c.place(...atLaw(0, 0), lawAxis);
    c.base = terrainHeight(c.ox, c.oz);
    const paint = new Paving();
    paint.slab(-15.5, 15.5, -12.32, 12.32, 0.018, "#387392");
    for (const u of [-7.78, 7.78]) basketballCourt(c, paint, u, 0, 7, 10.86);
    paint.finish(c);
  });
}
