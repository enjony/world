import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fileURLToPath } from "node:url";
import { splitCampus } from "../split-campus";
import { startingGround } from "../starting-ground";
import { unpackSiming } from "../../frontend-web-ux/src/pages/home/siming-transfer";
import { gridHeights, unpack } from "../../frontend-web-ux/src/pages/home/heightmap";
import { gradeBuildings } from "../../frontend-web-ux/src/pages/home/building-grades";
import { roofMap } from "../../frontend-web-ux/src/pages/home/blender-buildings";
import {
  blockOutline,
  residencePlan,
  staffPlan,
} from "../../frontend-web-ux/src/pages/home/east-plan";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { Game } from "../../frontend-web-ux/src/pages/home/game";

const file = fileURLToPath(
  new URL("../../frontend-web-ux/public/assets/siming.glb", import.meta.url),
);
async function read(bytes: ArrayBuffer) {
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  const nodes: T.InstancedMesh[] = [];
  scene.traverse((child) => {
    if (child instanceof T.InstancedMesh) nodes.push(child);
  });
  return { scene, nodes };
}

test("gate and district preserve the complete graded GLB, including relocated roof surfaces", async () => {
  const full = await read(await Bun.file(file).arrayBuffer());
  const expected = gradeBuildings(full.scene);
  const { gate, district } = await splitCampus(file);
  const first = await read(unpackSiming(gate));
  const rest = await read(unpackSiming(district));
  const all = gridHeights.slice();
  const entrance = startingGround();
  const partial = unpack(entrance.cm, entrance.predictor);
  let kept = 0;
  try {
    gridHeights.set(partial);
    kept = gradeBuildings(first.scene, true);
  } finally {
    gridHeights.set(all);
  }
  expect(kept).toBeGreaterThan(0);
  expect(kept).toBeLessThan(expected / 4);
  expect(kept + gradeBuildings(rest.scene, true)).toBe(expected);
  const seen = new Set<number>();
  const roofs = roofMap();
  for (const node of [...first.nodes, ...rest.nodes]) {
    const index = node.userData.surveyGroup;
    expect(seen.has(index)).toBe(false);
    seen.add(index);
    const original = full.nodes[index]!;
    expect(node.userData.kind).toBe(original.userData.kind);
    expect(node.count).toBe(original.count);
    for (const attr of ["instanceMatrix", "instanceColor"] as const) {
      const a = node[attr]?.array,
        b = original[attr]?.array;
      expect(!!a).toBe(!!b);
      if (
        a &&
        b &&
        !Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(
          Buffer.from(b.buffer, b.byteOffset, b.byteLength),
        )
      )
        throw Error("Layer mismatch in " + index + " " + node.userData.kind + " " + attr);
    }
    roofs.index(node);
  }
  expect(seen.size).toBe(full.nodes.length);
  const game = new Game();
  game.roofHeight = roofs.height;
  game.roofSurface = roofs.surfaces.height;
  // A translation alone can leave the centre covered but the corners empty.
  for (const block of staffPlan) {
    for (const [x, z] of blockOutline(block)) {
      expect(roofs.surfaces.height(x, z), "residence corner " + [x, z]).toBeGreaterThan(
        terrainHeight(x, z) + 30,
      );
    }
  }
  for (const [x, z] of [residencePlan[3]!, residencePlan[10]!, ...staffPlan]) {
    const roof = roofs.surfaces.height(x, z)!;
    expect(roof).toBeGreaterThan(terrainHeight(x, z) + 5);
    game.reset();
    game.restore({ ...game.snapshot(), player: { x, z, yaw: 0 }, flightY: roof + 12 });
    game.toggleFlight();
    for (let i = 0; i < 550; i++) game.tick(1 / 60, 0, 0, false, false);
    expect(game.onRoof).toBe(true);
    game.restore(game.snapshot());
    expect(game.onRoof).toBe(true);
    expect(game.height).toBeCloseTo(roof, 2);
  }
}, 15000);
