import { expect, test } from "bun:test";
import * as T from "three";
import { aerialForest, planting } from "../src/pages/home/aerial-forest";
import { Game } from "../src/pages/home/game";
import { grid } from "../src/pages/home/relief";
import { overviewShade } from "../src/pages/home/terrain";

test("leaving before the aerial chunk resolves skips all forest work", async () => {
  const scene = new T.Scene();
  const previous = overviewShade.siteMap.value;
  const result = await aerialForest(scene, new Game(), true, () => false);
  expect(result).toBeUndefined();
  expect(scene.children).toHaveLength(0);
  expect(overviewShade.siteMap.value).toBe(previous);
});

// A small rectangle on the northern ridge. These are the tree counts and
// endpoints of the original synchronous layout for this same mask and seed.
for (const [high, count, x, z, variant, last] of [
  [false, 38, 3.93625, -997.4862, 1, 55.63182],
  [true, 70, 1.11033, -999.97052, 4, 57.68432],
] as const) {
  test(`the ${high ? "high" : "mobile"} canopy keeps its seed through pauses`, () => {
    const width = (grid.cols * grid.step) / 2;
    const height = (grid.rows * grid.step) / 2;
    const data = new Uint8ClampedArray(width * height * 4);
    const rgba = new Uint8ClampedArray(data.length).fill(255);
    function pixel(x: number, z: number) {
      return 4 * (Math.floor((x - grid.x) / 2) + Math.floor((z - grid.z) / 2) * width);
    }
    for (let z = -1000; z < -950; z += 2) for (let x = 0; x < 60; x += 2) data[pixel(x, z)] = 255;
    const work = planting({ width, height, data, rgba }, high);
    let step = work.next();
    expect(step.done).toBe(false);
    while (!step.done) step = work.next();
    const region = step.value;
    expect(region.count).toBe(count);
    expect(region.centres.length).toBe(count * 4);
    expect(region.traits.length).toBe(count * 2);
    expect(region.centres[0]!).toBeCloseTo(x, 4);
    expect(region.centres[2]!).toBeCloseTo(z, 4);
    expect(region.centres.at(-4)!).toBeCloseTo(last, 4);
    expect(region.traits[1]).toBe(variant);
    // Tree shade affects only red. The other channels encode the shoreline.
    const k = pixel(x, z);
    expect(rgba[k]!).toBeLessThan(255);
    expect(rgba.slice(k + 1, k + 4)).toEqual(new Uint8ClampedArray([255, 255, 255]));
    const { width: atlasWidth, height: atlasHeight } = region.atlas.image;
    expect([atlasWidth, atlasHeight]).toEqual([480, 480]);
  });
}
