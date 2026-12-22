import { beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { bank, bridges, dongbei, entryWay, tea, transform, type Point } from "../src/geography";
import { buildBridge } from "../src/bridges";
import * as park from "../src/park";
import { clear, floor, styles } from "../src/park-plan";
import { building } from "../src/pavilions";
import { land } from "../src/terrain";
import { teahouse } from "../src/townhouses";
import { grade, registerGarden, walkable } from "../src/walking";
import { Work } from "../src/workshop";

beforeAll(() => registerGarden({ clear, floor }));

// Test the physical triangles rather than re-evaluating the generator's profile.
// Start below overhanging eaves, but above every step and coping course.
function support(mesh: T.Mesh, [x, z]: Point, tolerance = 0.002) {
  expect(walkable(x, z)).toBe(true);
  const height = grade(x, z);
  const ray = new T.Raycaster(new T.Vector3(x, height + 0.55, z), new T.Vector3(0, -1, 0), 0, 1);
  const hit = ray.intersectObject(mesh, false)[0];
  if (!hit || Math.abs(hit.point.y - height) > tolerance)
    throw Error(
      mesh.name + " floor at " + [x, z].join(",") + " expected " + height + " hit " + hit?.point.y,
    );
}

test("foot support matches each arch at its apex, both slopes and both sides", () => {
  for (const b of bridges) {
    const work = new Work();
    buildBridge(work, b);
    const mesh = work.finish(b.name);
    for (let i = -24; i <= 24; i++) {
      const u = (i / 24) * (b.length / 2 - 0.008);
      for (const v of [-0.434, 0, 0.434]) support(mesh, transform(b.x, b.z, b.axis, u, v), 0.009);
    }
  }
});

test("Pingjiang, Dongbei and the garden connector meet actual paving", () => {
  const { landMesh } = land(park);
  for (let z = -1147; z < 335; z += 15.713) support(landMesh, [bank(z).road, z], 0.004);
  const approaches = park.paths.filter(([id]) => id === 485084780 || id === 685088117);
  for (const line of [dongbei, entryWay, ...approaches.map(([, , points]) => points)]) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]!,
        [u, v] = line[i]!;
      support(landMesh, [(x + u) / 2, (z + v) / 2]);
    }
  }
  support(landMesh, [-214.2, -1164.4]);
});

test("the tea room and each hall have a solid central floor at walking height", () => {
  const teaWork = new Work();
  teahouse(teaWork);
  const table = teaWork.finish("teahouse");
  for (const u of [-0.935, 0.935])
    for (const v of [-0.87, 0.625, 1.526]) support(table, transform(tea.x, tea.z, tea.angle, u, v));
  for (const plan of styles) {
    if (plan.gate) continue;
    const { h } = plan;
    const work = new Work();
    building(work, plan, true);
    support(work.finish(h.name!), [h.x + 0.001, h.z + 0.002]);
  }
});

test("each hexagonal stair lands on the rendered tread without skipping a riser", () => {
  const plan = styles.find(({ h }) => h.id === 485084751)!;
  const { h, radius, walls } = plan;
  const work = new Work();
  building(work, plan, true);
  const mesh = work.finish("Hefeng Simian");
  for (let k = 1; k < walls; k += 2) {
    const a = h.angle + ((k + 0.5) * 2 * Math.PI) / walls;
    for (const d of [0.01, 0.3, 0.62])
      support(mesh, transform(h.x, h.z, a, (radius + d) * Math.cos(Math.PI / walls), 0));
  }
});

test("the circular portal is a through-opening, with real walls beside it", () => {
  const plan = styles.find((p) => p.gate)!;
  const { h } = plan;
  const work = new Work();
  building(work, plan, true);
  const mesh = work.finish("moon-gate");
  const direction = new T.Vector3(-Math.sin(h.angle), 0, Math.cos(h.angle));
  for (const side of [-1, 1]) {
    for (const offset of [0.45, 1.9]) {
      const [x, z] = transform(h.x, h.z, h.angle, side * offset, -0.77);
      for (const y of [0.06, 0.9, 1.84]) {
        const ray = new T.Raycaster(new T.Vector3(x, y, z), direction, 0, 1.54);
        expect(ray.intersectObject(mesh, false).length > 0).toBe(offset > 1);
      }
    }
  }
});
