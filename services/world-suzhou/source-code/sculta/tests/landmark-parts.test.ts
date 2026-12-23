import { commuteRecipes } from "../region/commute";
import { components } from "../region/components";
import { expect, test } from "bun:test";
import { gateRecipes } from "../region/orient";
import { solids } from "../region/detail";
import { resolve } from "node:path";
import { readdir } from "node:fs/promises";

const recipes: Record<string, () => string> = { ...gateRecipes, ...components, ...commuteRecipes };
const folder = resolve(import.meta.dir, "../../../data/survey/landmarks");
test("every compiled landmark has an editable source", async () => {
  expect((await readdir(folder)).filter((f) => f.endsWith(".json")).sort()).toEqual(
    Object.keys(recipes)
      .map((f) => f + ".json")
      .sort(),
  );
});
for (const [key, build] of Object.entries(recipes)) {
  test(
    "Sculta and shipped geometry agree after millimetre conversion: " + key,
    async () => {
      const { bytes, geometry } = await solids(build());
      expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("glTF");
      const json = JSON.stringify(geometry) + "\n";
      expect(Buffer.byteLength(json)).toBeLessThan(92000);
      const file = await Bun.file(resolve(folder, key + ".json")).text();
      expect(file === json).toBe(true);
    },
    30000,
  );
}
