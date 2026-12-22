import { shoreline } from "../src/shoreline";
import { lakeTrail } from "../src/lake-trail";
import { expect, test } from "bun:test";
import { crossings, crossingLevel, deckHeight } from "../src/crossings";
import { decode, Land, Surface } from "../src/land";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { distance, local } from "../src/survey";
import { Directions, crossing, planRoute } from "../src/routes";
import { Journey, neutral } from "../src/journey";

const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
const nav = new Navigation(land, plantings(land));

for (const span of crossings) {
  const half = span.length / 2;
  test(span.label + " has a continuous wet channel below its crown and blocked railings", () => {
    const deck = deckHeight(span, 0);
    expect(land.at(span.x, span.z)).toBe(Surface.Water);
    expect(nav.support(span.x, span.z, 0, true)).toBeCloseTo(deck, 5);
    for (const sign of [-1, 1]) {
      const at = local(span, 0, sign * (span.width / 2 - 0.16));
      expect(nav.support(at.x, at.z, deck)).toBeNull();
      expect(nav.canFly(at.x, at.z, deck + 0.52)).toBe(false);
      expect(nav.canFly(at.x, at.z, deck + 2)).toBe(true);
      const water = local(span, 0, sign * (span.width / 2 + 0.6));
      expect(land.water(water.x, water.z)).toBe(true);
      expect(nav.support(water.x, water.z, 0, true)).toBeNull();
    }
    for (let i = 0; i <= span.bays; i++) {
      const x = span.length * (i / span.bays - 0.5);
      const at = local(span, x, 0);
      expect(crossingLevel(at.x, at.z)).toBeCloseTo(deckHeight(span, x), 6);
    }
  });
  test(span.label + " can be walked and ridden in both directions", () => {
    for (const dir of [1, -1])
      for (const bike of [false, true]) {
        const start = local(span, -dir * (half + 1.64), 0);
        const finish = local(span, dir * (half + 1.64), 0);
        const journey = new Journey(nav);
        expect(journey.moveTo(start, Math.atan2(dir * span.a, -dir * span.b))).toBe(true);
        expect(distance(start, journey.eye)).toBeLessThan(0.01);
        if (bike) journey.ride();
        let high = 0;
        for (let i = 0; i < 1200 && distance(journey.eye, finish) > 0.25; i++) {
          journey.tick({ ...neutral(), forward: 1, run: !bike });
          high = Math.max(high, journey.feet);
        }
        expect(journey.mode).toBe(bike ? "bike" : "walk");
        expect(distance(journey.eye, finish)).toBeLessThan(0.27);
        expect(high).toBeCloseTo(deckHeight(span, 0), 2);
      }
  });
  test(span.label + " is a usable route for directions on a coarse grid", () => {
    const a = local(span, -half - 2.9, 0.35),
      b = local(span, half + 2.9, -0.37);
    const start = nav.nearest(a, 0)!;
    const search = planRoute(nav, start, b, true, 4);
    let result = search.next();
    while (!result.done) result = search.next();
    const route = result.value!;
    expect(route).toBeDefined();
    let length = 0;
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1]!,
        to = route[i]!;
      expect(crossing(nav, from, to, true)).toBeCloseTo(to.y, 4);
      length += distance(from, to);
    }
    expect(length).toBeLessThan(span.length + 11);
  });
}

test("shore stones meet and their outer faces point across the water", () => {
  const edges = shoreline(land);
  const starts = new Set(edges.map((e) => e.a)),
    ends = new Set(edges.map((e) => e.b));
  expect(starts.size).toBe(edges.length);
  expect(ends.size).toBe(edges.length);
  // Four open contours meet the boundary of the sampled area.
  expect(edges.filter((e) => !starts.has(e.b))).toHaveLength(4);
  expect(edges.filter((e) => !ends.has(e.a))).toHaveLength(4);
  let water = 0,
    dry = 0;
  for (const { a, b } of edges) {
    expect(Math.hypot(a.nx, a.nz)).toBeCloseTo(1, 5);
    expect(distance(a, b)).toBeGreaterThan(0.0001);
    if (land.at(a.x + a.nx * 1.34, a.z + a.nz * 1.34) === Surface.Water) water++;
    if (land.at(a.x - a.nx * 1.34, a.z - a.nz * 1.34) !== Surface.Water) dry++;
  }
  expect(water / edges.length).toBeGreaterThan(0.99);
  expect(dry / edges.length).toBeGreaterThan(0.99);
});
for (const bike of [false, true]) {
  test(
    (bike ? "ride" : "walk") + " the six bridges following live directions and resume halfway",
    () => {
      const alternate = new Navigation(land, plantings(land, 1321));
      let trip = new Journey(alternate);
      const guide = new Directions();
      trip.beginTrail();
      if (bike) trip.ride();
      const reached = new Set<number>();
      let restored = false;
      for (let i = 0; i < 18000 && trip.trail !== undefined; i++) {
        const arrow = guide.update(trip);
        if (!arrow || arrow.label === "规划中") continue;
        if (arrow.label === "直线") throw Error("No route to " + trip.next!.name);
        reached.add(trip.trail);
        trip.eye.yaw = Math.atan2(arrow.point.x - trip.eye.x, trip.eye.z - arrow.point.z);
        trip.tick({ ...neutral(), forward: 1, run: !bike });
        if (!restored && trip.bridgesVisited === 3) {
          const save = trip.serialize();
          trip = new Journey(alternate);
          expect(trip.restore(save)).toBe(true);
          expect(trip.mode).toBe(bike ? "bike" : "walk");
          expect(trip.bridgesVisited).toBe(3);
          guide.clear();
          restored = true;
        }
      }
      expect(trip.trail, JSON.stringify([trip.next?.name, trip.eye.x, trip.eye.z])).toBeUndefined();
      expect(restored).toBe(true);
      expect(reached.size).toBe(lakeTrail.length);
      expect(trip.stamps.has("lotus")).toBe(true);
    },
  );
}

test("bridge walk can be stopped, replaced, or left by takeoff", () => {
  const trip = new Journey(nav);
  trip.beginTrail();
  expect(trip.trail).toBe(0);
  trip.quit();
  expect(trip.next).toBeUndefined();
  trip.beginTrail();
  trip.fly();
  expect(trip.inAir).toBe(true);
  expect(trip.trail).toBeUndefined();
  trip.beginTrail();
  trip.start();
  expect(trip.trail).toBeUndefined();
  expect(trip.race).toBeDefined();
  trip.beginTrail();
  expect(trip.race).toBeUndefined();
  const other = new Journey(nav);
  expect(other.restore(JSON.stringify({ ...JSON.parse(trip.serialize()), trail: 100 }))).toBe(true);
  expect(other.trail).toBeUndefined();
});

test("a route may start on the span or end halfway across it", () => {
  for (const p of crossings) {
    const mid = local(p, p.length * 0.125, -0.23);
    for (const side of [-1, 1]) {
      const approach = local(p, side * (p.length * 0.5 + 3.1), 0.22);
      for (const [from, to] of [
        [mid, approach],
        [approach, mid],
      ] as const) {
        const start = nav.nearest(from, 0)!;
        const search = planRoute(nav, start, to, false, 4);
        let answer = search.next();
        while (!answer.done) answer = search.next();
        expect(answer.value, p.label).toBeDefined();
        const points = answer.value!;
        const length = points
          .slice(1)
          .reduce((sum, dest, i) => sum + distance(points[i]!, dest), 0);
        expect(length, p.label).toBeLessThan(distance(from, to) + 2);
        expect(distance(points.at(-1)!, to)).toBeLessThan(0.01);
      }
    }
  }
});
