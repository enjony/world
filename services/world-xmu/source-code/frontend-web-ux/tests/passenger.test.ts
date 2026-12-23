import { expect, test } from "bun:test";
import { Scene, InstancedMesh } from "three";
import { cabin } from "../src/pages/home/ride-cabin";
import { Fleet, carBody, coachPose, overlaps } from "../src/pages/home/transit-fleet";
import { onWalk, routes as walks } from "../src/pages/home/walking-routes";
import { sample, transitNetwork } from "../src/pages/home/transit-path";
import { Game } from "../src/pages/home/game";
import { directions, Ride, findDeparture, type Leg } from "../src/pages/home/ride-journey";

const { routes, stops } = transitNetwork();
const coast = () => directions(routes, "huliBack").find((o) => o.route.line.number === "2")!;
const setup = (leg: Leg) => {
  const g = new Game();
  const car = carBody(g.car.x, g.car.z, g.car.yaw);
  const fleet = new Fleet([leg.route], [car]);
  const wait = (seconds: number) => fleet.advance(seconds, [car]);
  const departure = findDeparture(leg, fleet.buses, {
    bodies: () => [car],
    advance: () => wait(0.1),
  });
  let coach = departure.next();
  while (!coach.done) coach = departure.next();
  return { g, fleet, wait, bus: coach.value! };
};
test("tickets only offer a stop with a reachable successor, in the right direction", () => {
  const choices = [...stops.keys()].flatMap((id) => directions(routes, id));
  expect(choices).toHaveLength(217);
  expect(new Set(choices.map((c) => c.from.id)).size).toBe(40);
  expect(new Set(choices.map((c) => c.route.line.number)).size).toBe(34);
  for (const c of choices) {
    expect(c.route.line.service).not.toBe("限行绕行");
    expect(c.next.id).not.toBe(c.from.id);
    expect(c.distance).toBeGreaterThan(160);
    expect(c.distance).toBeLessThan(c.route.length + 1);
  }
  expect(coast().next.id).toBe("baicheng");
  expect(directions(routes, "baicheng").some((c) => c.route.line.number === "29")).toBe(false);
  const end = directions(routes, "scienceWest").find(
    (c) => c.route.line.number === "思明校区环线",
  )!;
  expect(end.next.id).toBe("gym");
  expect(end.distance).toBeCloseTo(453, 0);
});
test("the bell picks the next actual halt and never drops a passenger on the moving bus", () => {
  const leg = coast(),
    { bus, wait } = setup(leg);
  const ride = new Ride(bus);
  expect(bus.wait).toBeGreaterThan(0);
  expect(ride.next?.id).toBe("baicheng");
  expect(ride.current).toBeUndefined();
  ride.toggle();
  expect(ride.requested).toBe(true);
  for (let i = 0; i < 1400 && !ride.current; i++) {
    wait(0.1);
    ride.update();
    if (bus.speed > 0) expect(ride.current).toBeUndefined();
  }
  expect(bus.speed).toBe(0);
  expect(ride.current?.id).toBe("baicheng");
  expect(ride.mustLeave).toBe(true);
  expect(ride.next?.id).toBe("hospitalBack");
  expect(ride.terminal).toBe(false);
});
test("the passenger may stay on, cancel a request and leave before a route goes off map", () => {
  const leg = directions(routes, "huliBack").find((c) => c.route.line.number === "29")!;
  const { bus, wait } = setup(leg);
  const ride = new Ride(bus);
  ride.toggle();
  ride.toggle();
  expect(ride.requested).toBe(false);
  for (let i = 0; i < 1200 && !ride.current; i++) {
    wait(0.1);
    ride.update();
  }
  expect(ride.terminal).toBe(true);
  expect(ride.mustLeave).toBe(true);
  expect(ride.current?.id).toBe("baicheng");
  expect(ride.next).toBeUndefined();
  expect(bus.away).toBe(0);
});
test("an interval with no available bus yields in bounded steps and allows canceling", () => {
  let elapsed = 0;
  const leg = coast(),
    fleet = new Fleet([leg.route]);
  const result = findDeparture(leg, fleet.buses, {
    bodies: () => [coachPose(leg.route, leg.from.s, 1)],
    advance: () => {
      elapsed += 0.1;
    },
  });
  expect(result.next().done).toBe(false);
  expect(elapsed).toBeLessThan(1);
  result.return(undefined);
  expect(result.next().done).toBe(true);
  expect(elapsed).toBeLessThan(1);
});

test("WebKit can draw every cabin fixture with the available instance buffers", () => {
  const { room } = cabin(new Scene());
  let count = 0;
  room.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh)) return;
    expect(mesh.instanceMatrix.count).toBeGreaterThanOrEqual(mesh.count);
    expect(mesh.instanceColor?.count).toBeGreaterThanOrEqual(mesh.count);
    expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite)).toBe(true);
    count += mesh.count;
  });
  expect(count).toBeGreaterThan(220);
});

test("a blocked berth clears before a coach arrives, without creating a second bus", () => {
  const leg = coast(),
    fleet = new Fleet([leg.route]);
  const blocker = coachPose(leg.route, leg.from.s, 1);
  let n = 0;
  const search = findDeparture(leg, fleet.buses, {
    bodies: () => {
      fleet.nearby(blocker.x, blocker.z, 18);
      return n < 12 ? [blocker] : [];
    },
    moved: () => fleet.invalidatePositions(),
    advance() {
      n++;
      fleet.advance(0.1);
    },
  });
  let result = search.next();
  while (!result.done) result = search.next();
  expect(n).toBeGreaterThanOrEqual(12);
  expect(fleet.buses).toHaveLength(3);
  const b = result.value!;
  expect(b.wait).toBeGreaterThan(0);
  expect(b.pose).toEqual(blocker);
  expect(fleet.nearby(blocker.x, blocker.z, 18)).toContain(b);
  expect(
    fleet.buses.some((other) => other !== b && !other.away && overlaps(other.pose, b.pose)),
  ).toBe(false);
});

test("a parked vehicle occupying a platform is never replaced by the passenger coach", () => {
  const leg = coast(),
    fleet = new Fleet([leg.route]);
  const blocker = coachPose(leg.route, leg.from.s, 1);
  const search = findDeparture(leg, fleet.buses, {
    bodies: () => [blocker],
    advance() {
      fleet.advance(0.1, [blocker]);
    },
  });
  let result = search.next();
  while (!result.done) result = search.next();
  expect(result.value).toBeUndefined();
  expect(fleet.buses.some((other) => !other.away && overlaps(other.pose, blocker))).toBe(false);
});

test("campus walks leave the shuttle lane free even at the ends of their turns", () => {
  const paths = walks
    .filter((w) => w.place !== "sand" && w.place !== "tunnel")
    .map((w) => {
      const pts = [];
      for (let d = 0; d < 2 * w.half; d += 0.25) {
        const point = { x: 0, z: 0 };
        onWalk(w, d, point);
        pts.push(point);
      }
      return { w, pts };
    });
  let closest = Infinity;
  for (const r of routes) {
    if (r.line.service !== "校内") continue;
    for (let s = 0; s < r.length; s += 0.4) {
      const p = sample(r, s);
      for (const { w, pts } of paths) {
        if (Math.abs(p.x - w.x) > w.span / 2 + 6 || Math.abs(p.z - w.z) > w.span / 2 + 6) continue;
        for (const q of pts) closest = Math.min(closest, (q.x - p.x) ** 2 + (q.z - p.z) ** 2);
      }
    }
  }
  // 0.92 m half width plus 0.31 m for a person and room to yield.
  expect(Math.sqrt(closest)).toBeGreaterThan(1.95);
});
