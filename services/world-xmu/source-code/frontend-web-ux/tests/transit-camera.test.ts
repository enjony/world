import { expect, test } from "bun:test";
import {
  cameraReach,
  ChaseMotion,
  groundCameraLift,
  ridingTarget,
  walkingFov,
} from "../src/pages/home/chase-motion";
import { coachGap, passingClearance } from "../src/pages/home/transit-camera";

const shuttle = (x: number, z = 3) => ({
  pose: { x, y: 5, z, dx: 1, dz: 0, half: 3.65, width: 0.92 },
  speed: 6.3,
  away: 0,
  scale: 0.69,
});
const ideal = 5.78;
const riderLift = (back: number, blocked: (rise: number) => boolean) =>
  groundCameraLift(back, blocked, true, false);
test("a dismount stays on the clear side of a parked coach before lifting the camera", () => {
  // The terminal has a parking edge 51 cm behind the rider. The ray is
  // clear at 50 cm and blocked at the next sample, 74 cm.
  for (const portrait of [true, false]) {
    for (const edge of [0.501, 0.51, 0.519, 0.749, 0.99, 1.221, 1.478, 1.701, 2.25]) {
      const blocked = (back: number) => back >= edge;
      const back = cameraReach(4.89, "walk", blocked);
      expect(back).toBeLessThan(edge);
      expect(back).toBeGreaterThanOrEqual(edge - 0.24 - 1e-6);
      const lift = groundCameraLift(back, (up) => blocked(back) && up < 1.73, false, portrait);
      expect(Math.hypot(back, lift)).toBeGreaterThan(1.85);
    }
  }
});

test("the camera samples narrow stair rails and keeps the last clear shoulder position", () => {
  expect(cameraReach(3.06, "stairs", () => true)).toBeCloseTo(0.22);
  expect(cameraReach(3.06, "stairs", (d) => d > 0.6 && d < 0.72)).toBeCloseTo(0.52);
  for (const edge of [0.33, 0.69, 0.77, 1.2, 2.02, 2.65]) {
    const back = cameraReach(3.06, "stairs", (d) => d >= edge);
    expect(back).toBeLessThan(edge);
    expect(back).toBeGreaterThanOrEqual(edge - 0.1 - 1e-6);
  }
});

test("the rider keeps nose room and unrestricted views retain their original distance", () => {
  for (const mode of ["bike", "walk", "stairs", undefined] as const) {
    expect(cameraReach(0, mode, () => true)).toBe(0);
    expect(cameraReach(5.78, mode, () => false)).toBe(5.78);
  }
  expect(cameraReach(5.78, "bike", (d) => d > 0.51)).toBeCloseTo(0.48);
  expect(cameraReach(5.78, "bike", () => true)).toBeCloseTo(0.24);
  expect(cameraReach(5.78, undefined, (d) => d > 0.51)).toBeCloseTo(0.52);
  expect(cameraReach(5.78, "walk", () => true)).toBeCloseTo(0.48);
});

test("dismounting beside a coach keeps the view clear, normal walking retains its pitch", () => {
  for (const portrait of [false, true]) {
    for (const gap of [0.08, 0.24, 0.48, 0.76, 1.12, 1.88, 2.3]) {
      const lift = groundCameraLift(gap, () => false, false, portrait);
      expect(Math.hypot(gap, lift)).toBeGreaterThan(1.85);
    }
    expect(groundCameraLift(3.06, () => true, false, portrait)).toBe(0);
  }
});
test("the camera clears a rider even between a parked bus and the gate", () => {
  const clear = () => false;
  let previous = Infinity;
  for (let n = 0; n <= 70; n++) {
    const d = n / 10;
    const lifted = riderLift(d, clear);
    expect(Math.hypot(lifted, d)).toBeGreaterThan(2.1);
    expect(lifted).toBeLessThanOrEqual(previous);
    previous = lifted;
  }
  expect(riderLift(4.27, clear)).toBe(0);
  expect(riderLift(0.48, clear)).toBeGreaterThan(3);
});

test("a low beam, bridge or tunnel cap takes precedence over raising the view", () => {
  // A thin slab is clear again above 2.1 m. Do not go through it.
  const y = riderLift(0.48, (h) => h >= 1.75 && h < 2.1);
  expect(y).toBeLessThan(1.75);
  expect(y).toBeGreaterThan(1.48);
  expect(riderLift(1, () => true)).toBe(0);
  expect(
    riderLift(4.27, () => {
      throw new Error("clear road");
    }),
  ).toBe(0);
});

test("the bike anticipates a coach across its line of sight without stored zoom", () => {
  for (const hz of [20, 60, 120]) {
    const motion = new ChaseMotion();
    let d = ideal;
    for (let i = 0; i <= hz * 2; i++) {
      const x = (i / hz - 1) * 16;
      const crossing = x >= 0 && x < 2.5;
      const target = ridingTarget(
        ideal,
        16,
        (away, ahead) => x + ahead >= 0 && x + ahead < 2.5 && away > 0.28,
      );
      const last = d;
      d = motion.clearance(ideal, crossing ? 0.24 : ideal, 1 / hz, true, target);
      if (crossing) expect(d).toBeLessThanOrEqual(0.24);
      if (i === hz - 1) expect(d).toBeLessThan(1.3);
      expect(d - last).toBeLessThanOrEqual(13.01 / hz);
    }
    expect(d).toBe(ideal);
  }
  expect(
    ridingTarget(ideal, 0, () => {
      throw new Error("stationary");
    }),
  ).toBe(ideal);
  expect(ridingTarget(ideal, 39, () => false)).toBe(ideal);
});
const aim = (bus: ReturnType<typeof shuttle>) =>
  passingClearance([bus], 0, 6.56, 0, 0, -1, -0.2, ideal);

test("walking gives the inscription and both shoulders room on tall screens", () => {
  for (const ratio of [320 / 844, 360 / 872, 390 / 844, 1, 1.8]) {
    const base = ratio < 1 ? 66 : 61;
    const fov = walkingFov(ratio, base);
    expect(fov).toBeLessThanOrEqual(80);
    expect(Math.tan((fov * Math.PI) / 360) * ratio).toBeGreaterThan(0.28);
    if (ratio >= 0.46) expect(fov).toBe(base);
  }
});

test("another deck, departing coach or layover doesn't push into the player", () => {
  expect(aim(shuttle(-20))).toBe(ideal);
  expect(aim(shuttle(-6))).toBeLessThan(ideal);
  expect(aim(shuttle(6))).toBe(ideal);
  expect(aim(shuttle(0, -3))).toBe(ideal);
  const bus = shuttle(-6);
  bus.away = 1;
  expect(aim(bus)).toBe(ideal);
  bus.away = 0;
  bus.pose.y = 0;
  expect(aim(bus)).toBe(ideal);
  bus.pose.y = 9;
  expect(aim(bus)).toBe(ideal);
  bus.pose.y = 5;
  bus.speed = 0;
  expect(aim(bus)).toBe(ideal);
});

test("only the camera anticipates the shuttle, contact still uses the current body", () => {
  const bus = shuttle(-4.3);
  expect(coachGap(bus, 0, 5, 3, 0.34, false)).toBeGreaterThan(0);
  expect(coachGap(bus, 0, 6.5, 3, 0.16, true)).toBeLessThan(0);
  expect(coachGap(bus, 0, 8, 3, 0.16, true)).toBe(Infinity);
  expect(coachGap(bus, -10, 6.5, 3, 0.16, true)).toBe(Infinity);
  bus.pose.dx = 0;
  bus.pose.dz = 1;
  expect(coachGap(bus, -4.3, 5, 6, 0.34, false)).toBeLessThan(0);
  expect(coachGap(bus, -2.6, 5, 6, 0.34, false)).toBe(Infinity);
});

for (const hz of [30, 60, 120]) {
  test("a 10 Hz crossing never costs a whole camera length at " + hz + " fps", () => {
    const motion = new ChaseMotion();
    let last = ideal;
    let nearest = ideal;
    for (let i = 0; i < hz * 5; i++) {
      const bus = shuttle(-12 + Math.floor((i * 10) / hz) * 0.63);
      const safe = Math.abs(bus.pose.x) < 3.65 + 0.16 + 0.79 ? 1.48 : ideal;
      const d = motion.clearance(ideal, safe, 1 / hz, true, aim(bus));
      expect(d).toBeLessThanOrEqual(safe);
      expect(Math.abs(last - d)).toBeLessThanOrEqual(13.01 / hz);
      nearest = Math.min(nearest, d);
      last = d;
    }
    expect(nearest).toBeCloseTo(1.48);
    expect(last).toBe(ideal);
    expect(motion.clearance(ideal, 0.8, 1 / hz, true, 2)).toBe(0.8);
    expect(motion.clearance(ideal, ideal, 1 / hz, false, 1.1)).toBe(ideal);
  });
}
