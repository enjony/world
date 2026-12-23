import { expect, test } from "bun:test";
import * as T from "three";
import { teachingHalls } from "../src/academic";
import { Finish, Model, readComponents } from "../src/kit";
import { blocks, local, offset, type Pose } from "../src/survey";

const m = new Model();
teachingHalls(m);
const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const wings = m.build(await readComponents(bytes), new T.MeshBasicMaterial({ side: T.FrontSide }));
const ray = new T.Raycaster();
function sample(f: Pose, x: number, y: number, z = 3, down = false) {
  const p = local(f, x, z);
  ray.ray.origin.set(p.x, y, p.z);
  if (down) ray.ray.direction.set(0, -1, 0);
  else ray.ray.direction.set(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
  const hit = ray.intersectObject(wings.root, true)[0]!;
  const mesh = hit.object as T.Mesh;
  const finish = mesh.geometry.getAttribute("illustration").getW(hit.instanceId ?? hit.face!.a);
  return { finish, depth: hit.distance - z, height: hit.point.y };
}

test("teaching halls have deep semicircular stair heads and recessed corner galleries", () => {
  for (const { front, width } of blocks) {
    const centre = sample(front, 0.22, 25.08);
    expect(centre.finish).toBe(Finish.RecessedGlass);
    expect(centre.depth).toBeGreaterThan(1.65);
    expect(sample(front, 1.33, 25.08).depth).toBeLessThan(0.4);
    expect(sample(front, 1.33, 24.31).depth).toBeGreaterThan(1.6);
    const classroom = sample(front, 3.97, 11),
      gallery = sample(front, width * 0.34, 11);
    expect(classroom.finish).toBe(Finish.RecessedGlass);
    expect(classroom.depth).toBeGreaterThan(0.65);
    expect(gallery.depth).toBeGreaterThan(classroom.depth + 0.8);
    expect(sample(front, 2.41, 1.69).depth).toBeCloseTo(-1.95, 1);
  }
});

test("all four mirrored roof panels face the sky and terminate under the flight limit", () => {
  for (const { base, width, d } of blocks) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const roof = sample(base, i * width * 0.214, 42, j * d * 0.214, true);
        expect(roof.finish).toBe(Finish.Tile);
        expect(roof.height).toBeGreaterThan(26);
        expect(roof.height).toBeLessThan(36);
      }
    const side = offset(base, width / 2, 0, Math.PI / 2);
    expect(sample(side, 0.28, 33.03).depth).toBeGreaterThan(0.1);
    expect(sample(side, 0, 33.03).depth).toBeLessThan(0.02);
    expect(sample(side, 0, 42, 0, true).height).toBeLessThan(37.5);
  }
});

// The dark roof terrace and the bottom of the open court are distinct
// slabs. Probe from above with back faces culled, as well as from below.
test("all teaching roof terraces and court floors face up and clear the eaves", () => {
  const misses: string[] = [];
  for (const { id, base, width, d } of blocks) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const lower = sample(base, i * 3, 44, j * 3, true);
        const upper = sample(base, i * width * 0.38, 44, j * d * 0.38, true);
        if (Math.abs(lower.height - 23.62) > 0.01 || Math.abs(upper.height - 25.51) > 0.01)
          misses.push(
            `${id} ${i},${j} at ${lower.height.toFixed(2)} and ${upper.height.toFixed(2)}`,
          );
      }
  }
  expect(misses).toEqual([]);
});

const panels = wings.root.children.find(
  (mesh): mesh is T.Mesh => mesh instanceof T.Mesh && mesh.name === "Surfaces 0",
)!;

test("each eave support meets a terrace and the timber lining without poking through a tile", () => {
  const matrix = new T.Matrix4();
  const post = new T.Vector3();
  let supports = 0;
  for (const mesh of wings.root.children) {
    if (!(mesh instanceof T.InstancedMesh) || !mesh.name.startsWith("pole/")) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      post.setFromMatrixPosition(matrix);
      if (
        post.y <= 25.5 ||
        post.y >= 28 ||
        Math.abs(new T.Vector3().setFromMatrixScale(matrix).x - 0.29) > 0.001
      )
        continue;
      const half = new T.Vector3().setFromMatrixScale(matrix).y / 2;
      const contact = (dir: number) => {
        ray.ray.origin.copy(post);
        ray.ray.direction.set(0, dir, 0);
        return ray.intersectObject(panels, false)[0]!;
      };
      const head = contact(1),
        foot = contact(-1);
      expect(head?.face?.normal.y).toBeLessThan(-0.6);
      expect(panels.geometry.getAttribute("illustration").getW(head.face!.a)).toBe(Finish.Wood);
      for (const { distance } of [head, foot]) {
        expect(distance).toBeLessThanOrEqual(half + 0.001);
        expect(half - distance).toBeLessThan(0.15);
      }
      supports++;
    }
  }
  expect(supports).toBe(32);
});

test("copings, rail ends and corner pavilions clear the flight collision ceiling", () => {
  const top = new T.Box3().setFromObject(wings.root, true).max.y;
  expect(top).toBeGreaterThan(37);
  expect(top).toBeLessThan(37.5);
});

test("mirrored roof fans keep continuous tile courses across every triangle edge", () => {
  const geometry = panels.geometry;
  const positions = geometry.getAttribute("position");
  const paint = geometry.getAttribute("illustration");
  const uv = geometry.getAttribute("uv");
  const corners = new Map<string, string>();
  const breaks = new Set<string>();
  let triangles = 0;
  for (let i = 0; i < positions.count; i += 3) {
    if (paint.getW(i) !== Finish.Tile) continue;
    const vertices = [i, i + 1, i + 2].map((j) => {
      const key = new T.Vector3().fromBufferAttribute(positions, j).toArray().join(",");
      const edge = new T.Vector2(uv.getX(j), uv.getY(j));
      const station = edge.toArray().join(",");
      if (corners.has(key) && corners.get(key) !== station) breaks.add(key);
      corners.set(key, station);
      return edge;
    });
    const [a, b, c] = vertices as [T.Vector2, T.Vector2, T.Vector2];
    // A reflected quadrant changes the vertex order and the U direction
    // together. A flipped texture patch reverses this signed area.
    if (b.sub(a).cross(c.sub(a)) <= 0) breaks.add("triangle " + i / 3);
    triangles++;
  }
  expect(triangles).toBeGreaterThan(16 * 100);
  expect([...breaks].slice(0, 8)).toEqual([]);
});

test("classroom reveals return from each stone pier to a recessed window", () => {
  for (const { front } of blocks) {
    for (const s of [-1, 1]) {
      for (const h of [6.4, 11, 15.7, 20.6]) {
        const pier = sample(front, 2.32 * s, h);
        const metal = sample(front, 2.84 * s, h);
        const glass = sample(front, 3.13 * s, h);
        expect(pier.finish).toBe(Finish.WindowPier);
        expect(metal.finish).toBe(Finish.WindowLiner);
        expect(glass.finish).toBe(Finish.RecessedGlass);
        expect(metal.depth - pier.depth).toBeGreaterThan(0.22);
        expect(glass.depth - metal.depth).toBeGreaterThan(0.56);
      }
    }
  }
});
