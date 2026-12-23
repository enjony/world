import { expect, test } from "bun:test";
import { compile, out } from "../compile";
import { NodeIO } from "@gltf-transform/core";

test("XMUM's editable kit and browser scene are identical, with a 4.44 by 8.8 m arcade", async () => {
  const { bytes, count } = await compile();
  expect(count).toBe(22);
  expect(Buffer.from(bytes).equals(await Bun.file(out).bytes())).toBe(true);
  const nodes = (await new NodeIO().readBinary(bytes)).getRoot().listNodes();
  const a = nodes
    .find((n) => n.getName() === "arcade")!
    .getMesh()!
    .listPrimitives()[0]!
    .getAttribute("POSITION")!;
  const hi = a.getMax([]),
    lo = a.getMin([]);
  for (const [i, dim] of [4.44, 8.8, 0.64].entries()) expect(hi[i]! - lo[i]!).toBeCloseTo(dim, 4);
});
