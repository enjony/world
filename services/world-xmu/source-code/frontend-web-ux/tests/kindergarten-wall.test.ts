import { expect, test } from "bun:test";
import { Mesh, PlaneGeometry, Raycaster, Vector3 } from "three";
import { bank, edgeZ } from "../src/pages/home/kindergarten-bank";
import { bankGeometry, cutBank } from "../src/pages/home/kindergarten-ground";
import { wallGeometry } from "../src/pages/home/kindergarten-wall";
import { grid, road, terrainHeight } from "../src/pages/home/relief";

test("the bank replaces only the affected four-metre cells", () => {
  const { west, north, east, south } = bank;
  const { step, x, z } = grid;
  expect([(west - x) % step, (east - x) % step, (north - z) % step, (south - z) % step]).toEqual([
    0, 0, 0, 0,
  ]);
  const columns = (east - west) / step + 2,
    rows = (south - north) / step + 2;
  const tile = new PlaneGeometry(columns * step, rows * step, columns, rows);
  cutBank(tile, west - step, north - step, columns, rows);
  const faces = tile.index!.array;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const outer = col === 0 || col === columns - 1 || row === 0 || row === rows - 1;
      const index = 6 * (row * columns + col);
      expect(faces.subarray(index, index + 6).some(Boolean)).toBe(outer);
    }
  }
});

test("the planted returns and both streets support the player on the rendered surface", () => {
  const bank = bankGeometry();
  const points = bank.getAttribute("position"),
    normals = bank.getAttribute("normal");
  const indices = bank.index!.array;
  let error = 0;
  let minUp = 1;
  for (let i = 0; i < indices.length; i += 3) {
    let x = 0,
      z = 0,
      y = 0;
    for (let j = 0; j < 3; j++) {
      const k = indices[i + j]!;
      x += points.getX(k) / 3;
      z += points.getZ(k) / 3;
      y += points.getY(k) / 3;
      minUp = Math.min(minUp, normals.getY(k));
    }
    error = Math.max(error, Math.abs(y + 0.034 - terrainHeight(x, z)));
  }
  expect(minUp).toBeGreaterThan(0);
  expect(error).toBeLessThan(0.03);
});

test("the terrain mesh and wall enclose the estimated ten-metre change of level", () => {
  const ground = new Mesh(bankGeometry());
  const wall = new Mesh(wallGeometry());
  const ray = new Raycaster(),
    down = new Vector3(0, -1, 0),
    north = new Vector3(0, 0, -1);
  const level = (x: number, z: number) => {
    ray.set(new Vector3(x, 40, z), down);
    const hits = ray.intersectObject(ground);
    expect(hits.length).toBeGreaterThan(0);
    const y = hits[0]!.point.y + 0.034;
    expect(Math.abs(y - terrainHeight(x, z))).toBeLessThan(0.03);
    return y;
  };
  // Sparse ICESat-2 bands on the west shoulder and carriageway below.
  expect(terrainHeight(-188.6, 213.22)).toBeCloseTo(16.12, 0);
  expect(terrainHeight(-186.87, 231.66)).toBeCloseTo(5.89, 0);
  for (const x of [-191.75, -185.4, -181.1, -168.3, -156.4, -149.7, -142.3, -134.28]) {
    const z = edgeZ(x);
    const high = level(x, z - 0.12),
      low = level(x, z + 0.12);
    expect(high - low).toBeCloseTo(10, 0);
    // A horizontal ray at either road edge and halfway up must hit the
    // wall, including inside the curved part of the alignment.
    for (const y of [low, (high + low) / 2, high - 0.07]) {
      ray.set(new Vector3(x, y, z + 5), north);
      expect(ray.intersectObject(wall)[0]?.point.z).toBeCloseTo(z, 3);
    }
  }
  for (const id of [129281220, 1329802045]) {
    const path = road(id);
    let checked = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const len = Math.hypot(u - x, v - z);
      for (let d = 0; d < len; d += 3) {
        const px = x + ((u - x) * d) / len,
          pz = z + ((v - z) * d) / len;
        if (px < bank.west || px > bank.east || pz < bank.north || pz > bank.south) continue;
        level(px, pz);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(30);
  }
});
