import { expect, test } from "bun:test";
import * as T from "three";
import { hostels, hostelArms, towers } from "../src/districts";
import { canFollow, footpath } from "../src/footpath";
import { Finish, Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { findPlace } from "../src/places";
import { plantSchedule } from "../src/planting";
import { entranceCourt } from "../src/residence-fronts";
import { residences } from "../src/residences";
import { offset, type Pose } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const nav = navigation(plantSchedule(plan).obstacles);
const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const model = new Model();
residences(model);
const { root } = model.build(
  await readComponents(bytes),
  new T.MeshBasicMaterial({ side: T.FrontSide }),
);

async function approach(id: string, face: Pose) {
  const standing = offset(face, 0, 1.57);
  expect(nav.walk(standing.x, standing.z, 0.46)).toBe(true);
  const line = await footpath(nav, findPlace(id)!.spawn, standing);
  if (!line) throw Error("No path to " + id + " entry");
  for (let i = 1; i < line.length; i++)
    expect(canFollow(nav, line[i - 1]!, line[i]!, 0.34)).toBe(true);

  // Look through the gap between grille bars or above the door's pull.
  const eye = offset(standing, 0.42, 0);
  const ray = new T.Raycaster(
    new T.Vector3(eye.x, 1.62, eye.z),
    new T.Vector3(-Math.sin(face.yaw), 0, -Math.cos(face.yaw)),
    0,
    2,
  );
  const hit = ray.intersectObject(root, true)[0];
  if (!hit || !(hit.object instanceof T.InstancedMesh) || hit.instanceId === undefined)
    throw Error("Missing entrance at " + id);
  const finishes = hit.object.geometry.getAttribute("illustration");
  expect(finishes.getW(hit.instanceId)).toBe(Finish.RecessedGlass);
  expect(hit.distance).toBeGreaterThan(1.35);
  expect(nav.walk(hit.point.x, hit.point.z, 0)).toBe(false);
}

test("Furong short-wing grilles can be reached from the courtyards and stay closed", async () => {
  for (const { id, base } of hostels) {
    for (const arm of hostelArms(base)) {
      if (!arm.end) continue;
      const z = arm.z + (arm.end * arm.d) / 2;
      await approach(id, offset(base, arm.x, z, z > 0 ? 0 : Math.PI));
    }
  }
});

test("Ling Yun glazing sits behind the walkable porch and clear of the column", async () => {
  for (const { id, base, width } of towers) {
    const court = entranceCourt(id);
    const wing = offset(base, 0, 0, (court * Math.PI) / 2);
    const doorway = offset(wing, width / 2, width / 2 + 3.04, Math.PI / 2);
    await approach(id, doorway);
    const post = offset(wing, 9.25, 9.25);
    expect(nav.walk(post.x, post.z)).toBe(false);
    const inside = offset(wing, width / 2 + 0.96, width / 2 + 0.96);
    expect(nav.walk(inside.x, inside.z, 0.46)).toBe(true);
    const ray = new T.Raycaster(
      new T.Vector3(inside.x, 0.05, inside.z),
      new T.Vector3(0, 1, 0),
      0,
      6,
    );
    const hit = ray.intersectObject(root, true)[0];
    if (!hit) throw Error("Missing canopy above " + id);
    expect(hit.point.y).toBeGreaterThan(4.5);
  }
});

test("Furong wings have continuous clay slopes, closed soffits and solid air columns", () => {
  const panels = root.children.filter((child) => child.name === "Surfaces 0");
  const ray = new T.Raycaster();
  for (const { id, base } of hostels) {
    const wings = hostelArms(base);
    expect(wings.length).toBe(4);
    expect(wings.filter((wing) => wing.end !== 0).length).toBe(2);
    for (const wing of wings) {
      const centre = offset(base, wing.x, wing.z);
      expect(nav.air(centre.x, centre.z, 18)).toBe(false);
      expect(nav.air(centre.x, centre.z, 33)).toBe(true);
      for (const side of [-1, 1]) {
        const point = wing.end ? offset(centre, side * 3, 0) : offset(centre, 0, side * 3);
        ray.ray.origin.set(point.x, 32, point.z);
        ray.ray.direction.set(0, -1, 0);
        const tile = ray.intersectObjects(panels)[0];
        if (!tile?.face || !(tile.object instanceof T.Mesh)) throw Error("Missing slope on " + id);
        expect(tile.face.normal.y).toBeGreaterThan(0.6);
        expect(tile.point.y).toBeGreaterThan(26.28);
        expect(tile.point.y).toBeLessThan(29.16);
        expect(tile.object.geometry.getAttribute("illustration").getW(tile.face.a)).toBe(
          Finish.Tile,
        );
        ray.ray.origin.y = 25;
        ray.ray.direction.set(0, 1, 0);
        const soffit = ray.intersectObjects(panels)[0];
        if (!soffit?.face) throw Error("Missing underlay on " + id);
        expect(soffit.face.normal.y).toBeLessThan(-0.6);
        expect(tile.point.y - soffit.point.y).toBeCloseTo(0.16, 3);
      }
    }
  }
});
