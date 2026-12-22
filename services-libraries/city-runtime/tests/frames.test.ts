import { expect, test } from "bun:test";
import { renderCadence } from "../src/frames";

function scene() {
  const p = { x: 0, z: 0, yaw: 0, pitch: 0 };
  const view = { aerial: false, yaw: 0, tilt: 0.68, radius: 42 };
  return { p, view, draw: renderCadence(p, view) };
}

test("ambient motion keeps 30 draws per second at rest, with no limit while walking", () => {
  for (const hz of [30, 60, 90, 120]) {
    const { draw, p } = scene();
    let idle = 0;
    for (let i = 0; i < hz; i++) {
      if (draw(Math.floor((1000 * i) / hz), false)) idle++;
    }
    expect(idle).toBe(30);
    for (let i = 0; i < hz; i++) {
      p.x += 2.53 / hz;
      expect(draw(1000 + (1000 * i) / hz, false)).toBe(true);
    }
  }
});

test("camera and scene changes render on the very next frame", () => {
  const { draw, p, view } = scene();
  expect(draw(0, false)).toBe(true);
  expect(draw(1, false)).toBe(false);
  p.z++;
  expect(draw(2, false)).toBe(true);
  p.pitch++;
  expect(draw(3, false)).toBe(true);
  p.yaw++;
  expect(draw(4, false)).toBe(true);
  view.aerial = true;
  expect(draw(5, false)).toBe(true);
  view.yaw++;
  expect(draw(6, false)).toBe(true);
  view.tilt++;
  expect(draw(7, false)).toBe(true);
  view.radius++;
  expect(draw(8, false)).toBe(true);
  expect(draw(9, true)).toBe(true);
  expect(draw(10, false)).toBe(false);
  expect(draw(10000, false)).toBe(true);
});
