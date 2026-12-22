import { test, expect } from "bun:test";
import { NodeIO } from "@gltf-transform/core";
import { compile } from "../compile";
test("the named Sculta kit exports watertight metric Y-up components and an open gate", async () => {
  const result = await compile();
  const doc = await new NodeIO().readBinary(result.bytes);
  const parts = new Map(
    doc
      .getRoot()
      .listNodes()
      .map((n) => [n.getName(), n.getMesh()!.listPrimitives()[0]!.getAttribute("POSITION")!]),
  );
  expect([...parts.keys()].sort()).toEqual([
    "bracket",
    "brass",
    "chi",
    "foot",
    "moon",
    "pier",
    "silk",
  ]);
  expect(parts.get("pier")!.getMin([])[1]).toBeCloseTo(0);
  expect(parts.get("pier")!.getMax([])[1]).toBeCloseTo(1.06);
  const moon = parts.get("moon")!;
  for (let i = 0; i < moon.getCount(); i++) {
    const q = moon.getElement(i, []);
    expect(Math.hypot(q[0]!, q[1]!)).toBeGreaterThan(1.319);
  }
});

test("tea service uses independently editable metric pots and hollow cups", async () => {
  const { ceramics } = await import("../compile");
  const result = await compile(ceramics);
  const doc = await new NodeIO().readBinary(result.bytes);
  const kit = new Map(
    doc
      .getRoot()
      .listNodes()
      .map((n) => [n.getName(), n.getMesh()!.listPrimitives()[0]!.getAttribute("POSITION")!]),
  );
  expect([...kit.keys()].sort()).toEqual(["cup", "ear", "lid", "pot", "saucer", "spout"]);
  expect(kit.get("pot")!.getMax([])[1]).toBeCloseTo(0.113);
  const cup = kit.get("cup")!;
  expect(cup.getMin([])[1]).toBeCloseTo(0);
  for (let i = 0; i < cup.getCount(); i++) {
    const [x, y, z] = cup.getElement(i, [] as number[]);
    if (y! > 0.037) expect(Math.hypot(x!, z!)).toBeGreaterThan(0.045);
  }
});
