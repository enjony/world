import { expect, test } from "bun:test";
import { Group } from "three";
import { courts } from "../courts";
import { surface } from "../play";
import { elevation } from "../elevation";

test("XA14 singles sidelines and service boxes respect each sport's doubles alleys", () => {
  const model = new Group();
  courts(model);
  const height = surface(model);
  const level = (x: number, z: number) => height(x, z)! - elevation(x, z);
  for (const s of [-1, 1]) {
    expect(level(514 + s * 4.115, -316)).toBeCloseTo(0.525, 3);
    expect(level(516, -319 + s * 6.4)).toBeCloseTo(0.525, 3);
    expect(level(519, -319 + s * 6.4)).toBeCloseTo(0.51, 3);
    expect(level(514 + s * 2.59, -382)).toBeCloseTo(0.525, 3);
    for (const offset of [1.98, 5.94])
      expect(level(516, -385 + s * offset)).toBeCloseTo(0.525, 3);
    expect(level(514, -385 + s)).toBeCloseTo(0.51, 3);
    expect(level(514, -385 + s * 4)).toBeCloseTo(0.525, 3);
  }
});

test("XA14 court levels and clear space beneath all thirty backboards", () => {
  const model = new Group();
  courts(model);
  const height = surface(model);
  for (let i = -2; i <= 2; i++) {
    for (const z of [-319, -356, -385]) {
      const x = 514 + i * 17;
      expect(height(x + 2, z + 3)! - elevation(x, z)).toBeCloseTo(0.51);
      expect(height(x, z)! - elevation(x, z)).toBeGreaterThan(1.5);
    }
    for (const z of [-248, -216, -184]) {
      const x = 514 + i * 17.5;
      for (const s of [-1, 1]) {
        expect(height(x, z + s * 12.85)! - elevation(x, z)).toBeCloseTo(0.522);
        expect(height(x, z + s * 15.1)! - elevation(x, z)).toBeGreaterThan(3);
      }
    }
  }
});
