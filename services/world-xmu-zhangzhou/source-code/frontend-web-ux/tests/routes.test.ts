import { expect, test } from "bun:test";
import { Land, decode } from "../src/land";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { Directions, crossing, planRoute } from "../src/routes";
import { Journey, neutral } from "../src/journey";
import { origin, places, placeFor } from "../src/places";
import { distance } from "../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land));
const library = placeFor("library")!;

test("the library walk goes around water and climbs the full stair", () => {
  const start = nav.nearest(origin)!;
  expect(crossing(nav, start, library)).toBeNull();
  const job = planRoute(nav, start, library);
  let result = job.next();
  while (!result.done) result = job.next();
  const route = result.value!;
  expect(route.length).toBeGreaterThan(2);
  expect(route[route.length - 1]!.y).toBe(3.06);
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1]!,
      to = route[i]!;
    expect(crossing(nav, from, to)).toBe(to.y);
    expect(crossing(nav, to, from)).toBe(from.y);
  }
});

for (const bike of [false, true]) {
  test(
    (bike ? "cycle and dismount" : "run") + " to every other stop using the live directions",
    () => {
      // Follow the arrow by adjusting yaw. The real Journey moves with inertia
      // and collisions. No teleporting, forced position changes or stamp writes.
      for (const goal of places.slice(1)) {
        const journey = new Journey(nav);
        const directions = new Directions();
        if (bike) journey.ride();
        journey.goal = goal;
        let dismounted = false;
        for (let i = 0; i < 24000 && journey.goal; i++) {
          const step = directions.update(journey);
          if (!step || step.label === "规划中") continue;
          if (step.label === "直线") throw Error("Failed to find a route to " + goal.name);
          if (step.label === "请下车") {
            expect(journey.mode).toBe("bike");
            journey.ride();
            dismounted = true;
            continue;
          }
          journey.eye.yaw = Math.atan2(step.point.x - journey.eye.x, journey.eye.z - step.point.z);
          journey.tick({ ...neutral(), forward: 1, run: !bike });
        }
        expect(journey.goal, goal.name).toBeUndefined();
        expect(journey.stamps.has(goal.id), goal.name).toBe(true);
        expect(distance(journey.eye, goal), goal.name).toBeLessThan(10);
        expect(dismounted).toBe(bike && goal === library);
        expect(directions.update(journey)).toBeUndefined();
      }
    },
    20000,
  );
}

test("a changed target replaces the pending plan and flight uses a direct bearing", () => {
  const journey = new Journey(nav),
    directions = new Directions();
  journey.goal = placeFor("science");
  directions.update(journey);
  journey.goal = library;
  let result = directions.update(journey);
  for (let i = 0; i < 100 && (!result || result.label === "规划中"); i++)
    result = directions.update(journey);
  const end = result?.line?.at(-1);
  expect(end?.x).toBe(library.x);
  expect(end?.z).toBe(library.z);
  journey.fly();
  expect(journey.inAir).toBe(true);
  expect(directions.update(journey)).toBeUndefined();
});
