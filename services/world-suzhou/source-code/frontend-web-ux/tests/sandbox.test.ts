import { afterAll, beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { bank, bridges, deck, museumGate, places, tea, transform } from "../src/geography";
import { lanePanel } from "../src/lane-plan";
import { whiteModel } from "../src/massing";
import { halls } from "../src/park";
import { sandboxModel } from "../src/sandbox";

let sandbox: Awaited<ReturnType<typeof sandboxModel>>, white: T.Group;
beforeAll(async () => {
  white = whiteModel();
  sandbox = await sandboxModel();
  for (const root of [white, sandbox.root]) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh)) o.geometry.computeBoundingBox();
    });
  }
});
afterAll(() => {
  const resources = new Set<T.Material | T.BufferGeometry>();
  for (const root of [white, sandbox.root])
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o instanceof T.InstancedMesh) o.dispose();
      resources.add(o.geometry);
      resources.add(o.material);
    });
  for (const resource of resources) resource.dispose();
});

function heights(root: T.Group, x: number, z: number) {
  const ray = new T.Raycaster(new T.Vector3(x, 26, z), new T.Vector3(0, -1, 0));
  return ray
    .intersectObjects(root.children.filter((o) => o !== sandbox.vegetation))
    .map((hit) => hit.point.y);
}

test("both sky models follow the six deck profiles above the surveyed canal and pond", () => {
  for (const root of [white, sandbox.root]) {
    for (const q of bridges) {
      for (const t of [-0.46, -0.25, 0, 0.25, 0.46]) {
        const u = q.length * t;
        const [x, z] = transform(q.x, q.z, q.axis, u, 0);
        const hits = heights(root, x, z);
        const surface = deck(q, u) + 0.04;
        expect(
          hits.some((y) => Math.abs(y - surface) < 0.003),
          q.name + " deck",
        ).toBe(true);
        if (t === 0) {
          expect(
            hits.some((y) => Math.abs(y + (q.roof ? 0.52 : 1.08)) < 0.001),
            q.name + " water",
          ).toBe(true);
          if (q.roof) expect(hits[0]!).toBeGreaterThan(3);
        }
      }
    }
    expect(heights(root, bank(-510).center, -510)[0]).toBeCloseTo(-1.08, 3);
  }
});

test("both models retain the museum canopy, tea house, every garden roof and residential wings", () => {
  for (const root of [white, sandbox.root]) {
    expect(heights(root, museumGate.x, museumGate.z)[0]!).toBeGreaterThan(8);
    expect(heights(root, tea.x, tea.z)[0]!).toBeGreaterThan(6);
    for (const h of halls) expect(heights(root, h.x, h.z)[0]!, h.name).toBeGreaterThan(2);
    for (const z of [-1056, -656, -256, 232])
      for (const side of [-1, 1]) {
        const { rear } = lanePanel(z, side);
        expect(heights(root, rear.x, rear.z)[0]!).toBeGreaterThan(rear.height);
      }
    const bounds = new T.Box3().setFromObject(root);
    expect(bounds.max.x - bounds.min.x).toBeLessThan(1000);
    expect(bounds.max.z - bounds.min.z).toBeLessThan(1900);
    expect(bounds.min.y).toBeLessThan(-2);
    for (const p of places) expect(bounds.containsPoint(new T.Vector3(p.x, 0, p.z))).toBe(true);
  }
});

test("vegetation is independently removable and the white model uses only low resolution geometry", () => {
  const { root, vegetation } = sandbox;
  expect(vegetation.parent).toBe(root);
  const geometries = new Set<T.BufferGeometry>();
  let crowns = 0;
  vegetation.traverse((o) => {
    if (!(o instanceof T.InstancedMesh)) return;
    geometries.add(o.geometry);
    crowns += o.count;
  });
  expect(geometries.size).toBe(1);
  expect(crowns).toBeGreaterThan(2000);
  expect(vegetation.getObjectByName("树干")).toBeDefined();
  expect(vegetation.getObjectByName("荷叶")).toBeDefined();
  vegetation.visible = false;
  try {
    root.traverseVisible((o) => expect(o instanceof T.InstancedMesh).toBe(false));
    expect(heights(root, museumGate.x, museumGate.z)[0]!).toBeGreaterThan(8);
  } finally {
    vegetation.visible = true;
  }
  let faces = 0;
  white.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    expect(o instanceof T.InstancedMesh).toBe(false);
    faces += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3;
  });
  expect(faces).toBeLessThan(120000);
});
