import { expect, test } from "bun:test";
import survey from "../../../data/survey/terrain/ground.json" with { type: "json" };
import { groundDeltas } from "../../frontend-web-ux/src/pages/home/ground-transfer";
import { packGround, printDeltas } from "../ground";

test("the build preserves every surveyed elevation delta and reduces the module", () => {
  const packed = packGround(survey);
  const restored = groundDeltas(JSON.parse(JSON.stringify(packed)));
  const original = groundDeltas(survey);
  expect(restored.length).toBe(original.length);
  expect(Buffer.from(restored.buffer).equals(Buffer.from(original.buffer))).toBe(true);
  expect(packed.cm.length + packed.predictor.length).toBeLessThan(survey.cm.length);
});

test("short zero runs, long runs and signed multi-byte elevations round-trip", () => {
  const original = {
    grid: { cols: 3, rows: 1 },
    cm: btoa(String.fromCharCode(0, 0, 200, 1, 0, 1, 199, 1, 0, 2)),
  };
  const packed = packGround(original);
  expect([...groundDeltas(packed)]).toEqual([0, 100, 0, 0, -100, 0, 0, 0]);
  expect(() => groundDeltas({ ...packed, predictor: "" })).toThrow("地形预测表损坏");
  expect(() => groundDeltas({ ...packed, cm: packed.cm.slice(0, -1) })).toThrow();
  expect(() => groundDeltas({ ...packed, cm: packed.cm + "1" })).toThrow("地形网格尺寸不符");
  expect(() => groundDeltas({ ...packed, cm: "!" })).toThrow("地形数据损坏");
});

test("the sparse entrance decodes printable runs without scanning a prediction table", () => {
  const input = new Int32Array(1025 * 545);
  input.set([0, -1, 0, 0, 1, 0, 0, 0, 4096, -4096], 127);
  input[input.length - 1] = -512;
  const cm = printDeltas(input, 1025);
  const result = groundDeltas({ grid: { cols: 1024, rows: 544 }, cm, predictor: null });
  expect(Buffer.from(result.buffer).equals(Buffer.from(input.buffer))).toBe(true);
  expect(cm.length).toBeLessThan(40);
});
