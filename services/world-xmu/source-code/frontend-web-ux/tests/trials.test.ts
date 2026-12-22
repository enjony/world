import { test, expect } from "bun:test";
import { Game, distance } from "../src/pages/home/game";
import { isSaveData } from "../../backend-service/save";
import { courses, line, startCourse, lengthOf, type Course } from "../src/pages/home/trial-courses";
import { TrialRun, medal, maxSeconds } from "../src/pages/home/trial-run";
import { Fleet, coachPose, carBody, overlaps } from "../src/pages/home/transit-fleet";
import { network } from "../src/pages/home/transit-path";

const [track, drive, tunnel, flight] = courses as [Course, Course, Course, Course];
test("the four local events use real travel modes and start where their first marker points", () => {
  const g = new Game();
  expect(courses.map(lengthOf)).toEqual([100, 290, 517, 755]);
  for (const c of courses) {
    const home = g.snapshot();
    const back = g.suspendTrip();
    expect(startCourse(g, c)).toBe(true);
    expect(g.flying).toBe(c === flight);
    expect(g.driving).toBe(c === drive);
    expect(g.biking).toBe(c === tunnel || c === flight);
    expect(distance(g.subject, c.origin)).toBeLessThan(0.01);
    const n = line(c, 0);
    expect(Math.sin(c.yaw) * n.x - Math.cos(c.yaw) * n.z).toBeGreaterThan(0.99);
    const run = new TrialRun(c);
    for (let i = 0; i < 120; i++) {
      g.tick(1 / 60, 0, 0, false, false);
      run.step(1 / 60, g.subject, g.height, g.speed);
    }
    expect(run.elapsed).toBe(0);
    for (let i = 0; i < 240 && !run.index; i++) {
      g.tick(1 / 60, 0, 1, true, false);
      run.step(1 / 60, g.subject, g.height, g.speed);
    }
    expect(run.index).toBe(1);
    expect(g.visited.size).toBe(0);
    back();
    expect(g.snapshot()).toEqual(home);
  }
});

for (const mode of ["car", "foot", "bike", "wing", "chute"]) {
  test("restore the waiting " + mode + " after repeat attempts and a mode change", () => {
    const game = new Game();
    if (mode === "car") game.interact();
    if (mode === "wing" || mode === "chute" || mode === "bike") game.toggleBike();
    if (mode === "wing" || mode === "chute") game.toggleFlight();
    for (let n = 0; n < 100; n++) game.tick(1 / 60, 0, 1, false, false);
    if (mode === "chute") {
      game.toggleFlight();
      for (let n = 0; n < 8; n++) game.tick(1 / 60, 0.2, 0, false, false);
      expect(game.falling).toBe(true);
    }
    game.visited.add(12);
    game.daylight = 2;
    const original = game.snapshot();
    expect(isSaveData(original)).toBe(true);
    const resume = game.suspendTrip();
    for (const c of [track, track, tunnel, drive, flight]) {
      expect(startCourse(game, c)).toBe(true);
      for (let i = 0; i < 230; i++) game.tick(1 / 60, 0, 1, true, false);
      expect([...game.visited]).toEqual(original.visited);
    }
    resume();
    expect(game.snapshot()).toEqual(original);
    if (game.driving) expect(game.speed).toBe(0);
    if (mode === "chute") {
      for (let i = 0; i < 1200 && game.flying; i++) game.tick(1 / 60, 0, 0, false, false);
      expect(game.flying).toBe(false);
    }
  });
}
test("a sprint can start after a long wait and earns a different time for a tighter line", () => {
  const g = new Game();
  const r = new TrialRun(track);
  startCourse(g, track);
  r.step(200, g.subject, g.height, 0);
  expect(r.score).toBe(0);
  for (let i = 0; i < 1000 && !r.finished; i++) {
    g.tick(1 / 60, 0, 1, true, false);
    r.step(1 / 60, g.subject, g.height, g.speed);
  }
  expect(r.finished).toBe(true);
  expect(r.centers).toBe(3);
  expect(r.penalty).toBe(700);
  expect(r.result()!.splits.at(-1)).toBe(r.score);
  expect(medal(track, r.score)).toBe("银牌");
  expect(medal(track, 10550)).toBe("金牌");
  expect(medal(track, 14010)).toBe("铜牌");
});

const small: Course = {
  ...track,
  origin: { x: 0, z: 0 },
  yaw: 0,
  gates: [
    { x: 0, z: -5 },
    { x: 0, z: -12 },
  ],
  width: 2,
};
test("a miss cannot skip a gate and backing up through it recovers exactly one split", () => {
  const r = new TrialRun(small);
  r.step(1, { x: 6, z: -7 }, 0, 6);
  expect(r.missed).toBe(true);
  r.step(1, { x: 0, z: -13 }, 0, 6);
  expect(r.index).toBe(0);
  r.step(1, { x: 0, z: -3 }, 0, -10);
  expect(r.missed).toBe(false);
  expect(r.splits).toEqual([2800]);
  r.step(1, { x: 0, z: -13 }, 0, 10, 1);
  expect(r.result()).toEqual({ time: 5900, splits: [2800, 5900], centers: 2, contacts: 1 });
  r.step(1, { x: 0, z: -14 }, 0, 12);
  expect(r.score).toBe(5900);
});
test("check a wing crossing at the actual plane, including its height and elliptical edges", () => {
  const airborne = {
    ...small,
    id: flight.id,
    origin: { x: 0, z: 0, altitude: 20 },
    gates: [{ x: 0, z: -5, altitude: 30 }],
  };
  const perfect = new TrialRun(airborne);
  perfect.step(0.2, { x: 0, z: -10 }, 40, 86);
  expect(perfect.score).toBe(100);
  expect(perfect.centers).toBe(1);
  const off = new TrialRun(airborne);
  off.step(0.2, { x: 3.4, z: -10 }, 26, 86);
  expect(off.missed).toBe(true);
  expect(off.result()).toBeUndefined();
  off.step(0.2, { x: 1.5, z: -5 }, 30, 20);
  expect(off.finished).toBe(true);
  expect(off.penalty).toBe(350);
});
test("the final parking gate needs a sustained stop inside the box, including in reverse", () => {
  const r = new TrialRun({ ...small, id: "drive" });
  r.step(1, { x: 0, z: -6 }, 0, 8);
  r.step(1, { x: 0, z: -20 }, 0, 15);
  expect(r.missed).toBe(true);
  r.step(1, { x: 0, z: -12 }, 0, -3);
  expect(r.result()).toBeUndefined();
  r.step(0.2, { x: 0, z: -12 }, 0, 0);
  r.step(0.02, { x: 0, z: -12 }, 0, -1);
  r.step(0.2, { x: 0, z: -12 }, 0, 0);
  expect(r.finished).toBe(false);
  r.step(0.13, { x: 0, z: -12 }, 0, 0);
  expect(r.finished).toBe(true);
});
test("timeouts never create records and a new attempt starts clean", () => {
  const r = new TrialRun(small);
  r.step(1, { x: 0, z: -6 }, 0, 8, 1);
  r.step(maxSeconds, { x: 0, z: -9 }, 0, 0);
  r.step(1, { x: 0, z: -13 }, 0, 4);
  expect(r.expired).toBe(true);
  expect(r.result()).toBeUndefined();
  const retry = new TrialRun(small);
  expect(retry.index).toBe(0);
  expect(retry.score).toBe(0);
});

test("a car at the rear of a stopped Keli shuttle leaves room for it to depart", () => {
  const route = network().routes.find(
    (r) => r.line.number === "思明校区环线" && r.calls.some((c) => c.id === "keli"),
  )!;
  const stop = route.calls.find((c) => c.id === "keli")!;
  for (const extra of [0, 0.04, 0.1]) {
    const fleet = new Fleet([route]);
    fleet.buses.splice(1);
    const bus = fleet.buses[0]!;
    bus.s = bus.previous = stop.s;
    bus.next = route.calls.indexOf(stop) + 1;
    bus.pose = coachPose(route, bus.s, bus.scale);
    bus.speed = 0;
    const p = bus.pose;
    const game = new Game();
    game.interact();
    game.car = { x: p.x - p.dx * 12, z: p.z - p.dz * 12, yaw: Math.atan2(p.dx, -p.dz) + extra };
    game.busAt = (x, z, r) =>
      Math.abs((x - p.x) * p.dx + (z - p.z) * p.dz) < p.half + r &&
      Math.abs((z - p.z) * p.dx - (x - p.x) * p.dz) < p.width + r;
    game.coachBlocksCar = fleet.blocksCar.bind(fleet);
    for (let t = 0; t < 240; t++) game.tick(1 / 60, 0, 1, false, false);
    const { x, z, yaw } = game.car;
    const car = carBody(x, z, yaw);
    expect(distance(car, p)).toBeLessThan(p.half + car.half + 0.5);
    expect(overlaps(p, car, 0.02)).toBe(false);
    fleet.advance(6, [car]);
    expect(bus.s - stop.s).toBeGreaterThan(20);
  }
});
