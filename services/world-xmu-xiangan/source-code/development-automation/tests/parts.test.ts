import { expect, test } from "bun:test";
import { block, hash, split } from "../parts";

test("model parts are ordered and hashed independently on both sides of a boundary", () => {
  for (const length of [1, block - 1, block, block + 1, block * 3 + 7]) {
    const input = Buffer.alloc(length);
    for (let i = 0; i < length; i++) input[i] = i % 251;
    const { entry, parts } = split("campus.glb", input);
    expect(entry.urls.length).toBe(Math.ceil(length / block));
    expect(entry.hash).toBe(hash(input));
    expect(Buffer.concat(entry.urls.map((url) => parts.get(url)!))).toEqual(input);
    for (const [url, data] of parts) {
      expect(url).toContain("-" + hash(data).slice(0, 8) + ".bin");
      expect(data.length).toBeLessThan(100_000);
    }
  }
  expect(() => split("campus.glb", Buffer.alloc(0))).toThrow("Empty resource");
});
