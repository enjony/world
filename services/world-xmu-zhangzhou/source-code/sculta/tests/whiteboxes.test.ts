import { expect, test } from "bun:test";
import { whiteboxes } from "../whiteboxes";

test("the fifteen Sculta whiteboxes reproduce all forty survey wings at world scale", async () => {
  const compiled = await whiteboxes();
  expect(new Set(compiled.map((b) => b.id)).size).toBe(15);
  expect(compiled.reduce((n, b) => n + b.wings, 0)).toBe(40);
  for (const b of compiled) {
    expect(b.solids).toBeGreaterThanOrEqual(b.wings);
    expect(b.bytes).toBeGreaterThan(1000);
  }
});
