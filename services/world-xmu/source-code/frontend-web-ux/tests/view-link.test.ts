import { expect, test } from "bun:test";
import { readView, writeView, sandbox } from "../src/campus/view-link";
test("only an explicit sandbox mode opts into color on sky-view, including a gate or a topic", () => {
  for (const path of [
    "/sky-view",
    "/sky-view?gate=danan",
    "/sky-view?mode=whitebox&topic=arts",
    "/sky-view?mode=unknown",
  ]) {
    expect(sandbox(new URL(path, "https://example.test"), true)).toBe(false);
  }
  for (const path of ["/sky-view?mode=sandbox", "/campus?gate=danan", "/campus.html?topic=arts"]) {
    expect(sandbox(new URL(path, "https://example.test"), true)).toBe(true);
  }
});
test("only complete, finite camera views inside the campus bounds can be restored", () => {
  const camera = writeView([-250.76, 64, 98, 1.68129, 1.19, 1099.2]);
  expect(readView(camera)).toEqual([-250.76, 64, 98, 1.68129, 1.19, 1099.2]);
  for (const value of [
    null,
    "",
    "0,,,0,0,50",
    "0,0,0,1,1",
    "0,0,0,1,1,1,3",
    "Infinity,0,0,0,0,1",
    "0,0,0,0,NaN,90",
    "0,0,0,0,0,-2",
    "0,0,0,4,0,1",
    "0,0,-999999,0,0,1",
  ])
    expect(readView(value)).toBeUndefined();
});
