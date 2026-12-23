import { expect, test } from "bun:test";
import { academicWalks, stairPaths } from "../src/academic-walks";
import { canFollow, lengthOf } from "../src/footpath";
import { navigation } from "../src/navigation";
import { bearing } from "../src/places";
import { plantSchedule } from "../src/planting";
import { Explorer, idle } from "../src/player";
import { distance } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const nav = navigation(plantSchedule(plan).obstacles);
const routes = [
  ...academicWalks.map(({ path }) => path),
  ...stairPaths,
  ...[-38, 38].map((x) => [
    { x, z: 7 },
    { x, z: 24 },
  ]),
];

test("the terrace centre lines keep a bicycle clear of the palms, walls and stair dividers", () => {
  for (const points of routes) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!;
      expect(canFollow(nav, a, b, 0.92), JSON.stringify([a, b])).toBe(true);
    }
  }
});

for (const ride of ["walk", "bike"] as const) {
  test(
    "travelling in both directions and restoring each station by " +
      (ride === "walk" ? "foot" : "bicycle"),
    () => {
      for (const path of routes)
        for (const points of [path, [...path].reverse()]) {
          const player = new Explorer(nav, true);
          const resumed = new Explorer(nav, true);
          player.travel({ ...points[0]!, yaw: bearing(points[0]!, points[1]!), pitch: 0 });
          if (ride === "bike") player.cycle();
          expect(player.ride).toBe(ride);
          const input = { ...idle(), forward: 1 };
          const length = lengthOf(points);
          let frames = Math.ceil(length * 24) + 180;
          for (const p of points.slice(1)) {
            while (distance(player, p) > 0.44 && frames > 0) {
              player.look(bearing(player, p) - player.yaw, 0);
              player.update(input, 1 / 60);
              frames--;
            }
            if (frames === 0)
              throw Error(
                "Stopped at " +
                  JSON.stringify(player.snapshot()) +
                  " heading to " +
                  JSON.stringify(p),
              );
            expect(resumed.restore(player.snapshot())).toBe(true);
            expect(resumed.snapshot()).toEqual(player.snapshot());
          }
          expect(player.moved).toBeGreaterThan(0.94 * length);
          expect(player.moved).toBeLessThan(1.05 * length);
        }
    },
  );
}
