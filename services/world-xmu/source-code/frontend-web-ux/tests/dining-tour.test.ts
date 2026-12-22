import { test, expect } from "bun:test";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { diningStops, diningWalk, gardenVisit } from "../src/pages/home/dining-tour";
import { map, inside, type Outline } from "../src/pages/home/geography";
import { canteen } from "../src/pages/home/nanguang-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";
import osm from "../../../data/osm/recreation.json" with { type: "json" };

test("the shaded stair and the east-facing Nanguang canteen both have their own approaches", () => {
  const [upper, , lower] = map.roads.find(([id]) => id === 301007738)![3];
  expect(terrainHeight(...upper!) - terrainHeight(...lower!)).toBeCloseTo(6, 0);
  const step = walkStart(gardenVisit);
  expect(inside(osm.park.w301007741.outer[0] as Outline, step.x, step.z)).toBe(true);
  expect(gardenVisit.origin?.url).toContain("301007741");
  const arrival = walkStart(campusPlaces.find((p) => p.key === "p389981")!);
  expect(arrival.x).toBeGreaterThan(canteen.x);
  expect(arrival.yaw).toBeCloseTo(-canteen.yaw, 2);
  for (const [i, s] of diningStops.entries())
    for (const key of s.keys) {
      const p = campusPlaces.find((q) => q.key === key)!;
      expect(p.view).toBe(s.view);
      const { x, z, yaw } = walkStart(p);
      for (const shot of [2 * i, 2 * i + 1]) {
        const [spot, angle] = walkFromScene(diningWalk, shot);
        expect(spot).toEqual({ x, z });
        expect(angle).toBeCloseTo(yaw, 3);
        expect(diningWalk.chapters?.[shot]?.name).toBe(p.name);
      }
    }
});
