import { beforeAll, expect, test } from "bun:test";
import { bank, bridges, findPlace, local, poseOf, tea } from "../src/geography";
import { clear, floor, styles } from "../src/park-plan";
import { grade, move, registerGarden, walkable } from "../src/walking";

beforeAll(() => registerGarden({ clear, floor }));

// Use the actual arrival heading throughout. A walker sliding along a rail can
// travel a long way while missing the intended shore, so check both axes.
function forward(id: string, metres: number) {
  const start = findPlace(id)!;
  const pose = poseOf(start);
  const heights = [grade(pose.x, pose.z)];
  const steps = Math.ceil(metres / 0.025);
  const stride = metres / steps;
  expect(walkable(pose.x, pose.z)).toBe(true);
  for (let i = 1; i <= steps; i++) {
    move(pose, 1, 0, stride);
    const d = i * stride;
    const x = start.x + Math.sin(start.yaw) * d;
    const z = start.z - Math.cos(start.yaw) * d;
    const h = grade(pose.x, pose.z);
    if (
      Math.hypot(pose.x - x, pose.z - z) > 1e-6 ||
      !walkable(pose.x, pose.z) ||
      Math.abs(h - heights.at(-1)!) >= 0.161
    ) {
      throw Error(
        start.name +
          " blocked or sliding after " +
          (d - stride).toFixed(3) +
          " m at " +
          JSON.stringify(pose),
      );
    }
    heights.push(h);
  }
  return { start, x: pose.x, z: pose.z, heights, height: heights.at(-1)! };
}

test("Pingjiang Road starts north along the east bank without sliding against the water", () => {
  const { start, x, z } = forward("canal", 18);
  expect(start.z - z).toBeGreaterThan(17);
  expect(x).toBeGreaterThan(bank(z).east);
  expect(Math.abs(x - bank(z).road)).toBeLessThan(3.5);
});

for (const [id, distance] of [
  ["bridge", 8],
  ["lane", 10.25],
] as const) {
  const bridge = bridges.find((b) => b.name === findPlace(id)!.name)!;
  test(bridge.name + " clears the parapet and continues onto dry land", () => {
    const { x, z, heights, height } = forward(id, distance);
    const [u] = local(x, z, bridge, bridge.axis);
    expect(Math.max(...heights)).toBeGreaterThan(bridge.rise);
    expect(Math.abs(u)).toBeGreaterThan(bridge.length / 2 + 0.75);
    expect(height).toBeLessThan(0.04);
    if (id === "lane" || u < 0) expect(x).toBeLessThan(bank(z).west);
    else expect(x).toBeGreaterThan(bank(z).east);
  });
}

test("the tea landing leads past the entrance posts into a furnished aisle", () => {
  const { x, z, height } = forward("tea", 6);
  const [u, v] = local(x, z, tea, tea.angle);
  expect(Math.abs(u)).toBeLessThan(tea.width / 2);
  expect(Math.abs(v)).toBeLessThan(tea.depth / 2 - 0.3);
  expect(height).toBeCloseTo(0.139, 3);
});

const hall = styles.find(({ major }) => major)!;
test("Xiaofeihong leads off the covered bridge and into Yuanxiang Hall", () => {
  const { x, z, heights, height } = forward("garden", 28);
  const [u, v] = local(x, z, hall.h, hall.h.angle);
  expect(heights[0]).toBeGreaterThan(0.4);
  expect(Math.min(...heights)).toBeLessThan(0.04);
  expect(Math.abs(u)).toBeLessThan(hall.h.width / 2);
  expect(Math.abs(v)).toBeLessThan(hall.h.depth / 2);
  expect(height).toBe(hall.base);
});

test("Yuanxiang Hall opens toward the pond between the pillars", () => {
  const { x, z, heights, height } = forward("hall", 6);
  const [, v] = local(x, z, hall.h, hall.h.angle);
  expect(heights[0]).toBe(hall.base);
  expect(v).toBeGreaterThan(hall.h.depth / 2);
  expect(height).toBeLessThan(hall.base);
});

test("Hefeng Simian Pavilion faces an open staircase down to the garden", () => {
  const { heights, height } = forward("lotus", 4);
  const levels = [...new Set(heights)];
  expect(levels.slice(0, 3)).toEqual([0.396, 0.264, 0.132]);
  expect(height).toBeLessThan(0.04);
});
