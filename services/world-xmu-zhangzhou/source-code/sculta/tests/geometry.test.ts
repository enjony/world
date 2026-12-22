import { expect, test } from "bun:test";
import { compile, out } from "../compile";
test("The browser uses the complete strict Sculta kit at the authored metre scale", async () => {
  const { bytes, count } = await compile();
  expect(count).toBeGreaterThanOrEqual(18);
  expect(Buffer.from(bytes).equals(await Bun.file(out).bytes())).toBe(true);
});
