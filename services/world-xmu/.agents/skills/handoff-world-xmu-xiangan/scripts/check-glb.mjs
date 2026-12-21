// Only for check-whitebox.py's synthetic fixture. Positions are in game metres.
import assert from "node:assert/strict";
import { Box3, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const data = await Bun.file(process.argv[2]).arrayBuffer();
const { scene } = await new GLTFLoader().parseAsync(data, "");
const bounds = new Box3().setFromObject(scene);
assert.ok(bounds.min.distanceTo(new Vector3(10, 4, -36)) < 0.001, "check east, ground and north");
assert.ok(bounds.max.distanceTo(new Vector3(30, 16, -20)) < 0.001, "check top height and scale");
assert.ok(scene.getObjectByProperty("isMesh", true)?.userData.source_id === "test-court");

function down(x, z) {
  return new Raycaster(new Vector3(x, 30, z), new Vector3(0, -1, 0)).intersectObject(scene, true);
}

assert.equal(down(20, -28).length, 0, "the courtyard must be open");
assert.ok(Math.abs(down(12, -27)[0]?.point.y - 16) < 0.001, "a downward ray must hit the roof");
console.log("PASS test-court | 1 source, open courtyard, Y-up, roof at 16 m");
