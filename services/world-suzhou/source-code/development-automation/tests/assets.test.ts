import { expect, test } from "bun:test";
import { split } from "../assets";
test("large models have stable, independent sub-100 KB chunks", () => {
  const original = new Uint8Array(199995);
  const group = split("table", original);
  expect(group.map((p) => p.chunk.length)).toEqual([96000, 96000, 7995]);
  expect(Buffer.concat(group.map((p) => p.chunk)).equals(original)).toBe(true);
  const names = group.map((p) => p.filename);
  original[500] = 3;
  const revised = split("table", original).map((p) => p.filename);
  expect(revised[0]).not.toBe(names[0]);
  expect(revised.slice(1)).toEqual(names.slice(1));
  expect(() => split("empty", new Uint8Array())).toThrow();
});
