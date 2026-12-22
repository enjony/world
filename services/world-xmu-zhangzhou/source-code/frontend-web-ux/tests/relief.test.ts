import { expect, test } from "bun:test";
import { Land, decode, across, down, height, width, resolution, xMin, zMin } from "../src/land";
import { regionalMesh, reliefGrid, regionSide, spacing } from "../src/relief";

const source = await Bun.file(new URL("../src/assets/relief.bin", import.meta.url)).arrayBuffer();
const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);

test("regional terrain closes all four campus edges with no overlap or flipped faces", () => {
  const { positions: p, indices } = regionalMesh(land, source);
  const step = (width * resolution) / across;
  const xMax = xMin + width * resolution,
    zMax = zMin + height * resolution;
  expect(p.length / 3).toBeLessThan(65536);
  const edge = new Set<number>();
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i]!,
      b = 3 * indices[i + 1]!,
      c = 3 * indices[i + 2]!;
    const normalY =
      (p[b + 2]! - p[a + 2]!) * (p[c]! - p[a]!) - (p[c + 2]! - p[a + 2]!) * (p[b]! - p[a]!);
    if (!(normalY > 0)) throw Error("Invalid triangle " + i / 3);
    area += normalY / 2;
    for (const k of [a, b, c]) {
      const x = p[k]!,
        z = p[k + 2]!;
      if (x > xMin && x < xMax && z > zMin && z < zMax)
        throw Error("Regional face crosses campus terrain");
      if (x < xMin || x > xMax || z < zMin || z > zMax) continue;
      const v = (x - xMin) / step + ((z - zMin) / step) * (across + 1);
      if (land.heights[v] !== p[k + 1]) throw Error("Unmatched height at " + [x, z]);
      edge.add(v);
    }
  }
  expect(edge.size).toBe((across + down) * 2);
  expect(area).toBe(((regionSide - 1) * spacing) ** 2 - width * height * resolution ** 2);
  expect(() => reliefGrid(source.slice(1))).toThrow();
});
