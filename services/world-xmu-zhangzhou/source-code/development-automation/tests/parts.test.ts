import { expect, test } from "bun:test";
import { blockSize, ceiling, digest, split } from "../parts";

test("hashed blocks preserve the last byte and change only when their contents change", () => {
  for (const size of [
    1,
    blockSize - 1,
    blockSize,
    blockSize + 1,
    2 * blockSize,
    3 * blockSize + 3,
  ]) {
    const bytes = Buffer.alloc(size, 77);
    bytes[size - 1] = 151;
    const parts = split(bytes, "place.bin");
    expect(parts).toHaveLength(Math.ceil(size / blockSize));
    expect(new Set(parts.map((part) => part.url)).size).toBe(parts.length);
    expect(Buffer.concat(parts.map((part) => part.data)).equals(bytes)).toBe(true);
    for (const part of parts) {
      expect(part.data.length).toBeLessThan(ceiling);
      expect(part.url).toEndWith("-" + digest(part.data).slice(0, 8) + ".bin");
    }
    const next = Buffer.from(bytes);
    next[size - 1] = 152;
    const update = split(next, "place.bin");
    expect(update.at(-1)!.url).not.toBe(parts.at(-1)!.url);
    expect(update.slice(0, -1).map((p) => p.url)).toEqual(parts.slice(0, -1).map((p) => p.url));
  }
  expect(() => split(Buffer.alloc(0), "invalid.bin")).toThrow();
});
