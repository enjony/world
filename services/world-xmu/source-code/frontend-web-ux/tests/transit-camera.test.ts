import { expect, test } from "bun:test";
import { ChaseMotion, walkingFov } from "../src/pages/home/chase-motion";
import { coachGap, passingClearance } from "../src/pages/home/transit-camera";

const shuttle = (x: number, z = 3) => ({
  pose: { x, y: 5, z, dx: 1, dz: 0, half: 3.65, width: 0.92 },
  speed: 6.3,
  away: 0,
  scale: 0.69,
});
const ideal = 5.78;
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
