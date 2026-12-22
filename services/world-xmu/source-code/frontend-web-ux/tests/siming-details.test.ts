import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { southHall } from "../src/pages/home/jiannan";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { simingDetails } from "../src/pages/home/siming-details";
import { detailInRange } from "../src/pages/home/siming-range";
import { hall, stand } from "../src/pages/home/shangxian";
import { fieldLevel } from "../src/pages/home/heightmap";

const loader = new GLTFLoader();
async function model(name: string) {
  const file = Bun.file(new URL("../public/assets/" + name + ".glb", import.meta.url));
  if (name !== "siming") expect(file.size).toBeLessThan(100000);
  return (await loader.parseAsync(await file.arrayBuffer(), "")).scene;
}

const families = {
  "jiannan-eaves": ["Pendant", "Beam", "Tile"],
  "qunxian-carvings": ["Roundel", "Corbel", "Ridge"],
  "songen-bays": ["Sash", "Curtain", "Rosette"],
  "furong-arcade": ["Casement", "Pier", "Celadon"],
} as const;

for (const [name, parts] of Object.entries(families)) {
  test(name + " keeps local geometry, shares instances and drops distant detail", async () => {
    const source = await model(name);
    const group = simingDetails(source, name);
    const names = new Set<string>();
    const geometry = new Set<T.BufferGeometry>();
    let triangles = 0;
    group.traverse((o) => {
      if (!(o instanceof T.InstancedMesh)) return;
      names.add(o.name);
      geometry.add(o.geometry);
      const pos = o.geometry.getAttribute("position");
      expect(o.geometry.getAttribute("color").count).toBe(pos.count);
      expect(Array.from(pos.array).every(Number.isFinite)).toBe(true);
      expect(o.geometry.index!.count % 3).toBe(0);
      const m = new T.Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        expect(m.determinant()).toBeGreaterThan(0);
      }
      triangles += (o.count * o.geometry.index!.count) / 3;
    });
    expect([...names].sort()).toEqual([...parts].sort());
    expect(geometry.size).toBe(parts.length);
    expect(triangles).toBeLessThan(name === "furong-arcade" ? 116000 : 20000);
    const camera = new T.PerspectiveCamera();
    group.updateMatrixWorld();
    for (const site of group.children) {
      if (!(site instanceof T.LOD)) throw Error("Expected independent building ranges");
      const { x, y, z } = site.position;
      // Approach from the sky, then from an adjacent street at ground level.
      // At each approach the loader should agree with the actual LOD.
      for (const [height, offset, zoom, visible] of [
        [330, 0, 1, false],
        [2, 32, 1, true],
        [2, 220, 1, false],
        [2, 200, 2, true],
      ] as const) {
        camera.position.set(x, y + height, z + offset);
        camera.zoom = zoom;
        camera.updateMatrixWorld();
        site.update(camera);
        expect(site.levels[0]!.object.visible).toBe(visible);
        expect(detailInRange(camera, name, x, z)).toBe(visible);
      }
    }
    if (name === "jiannan-eaves")
      expect(group.children[0]!.position.toArray()).toEqual([
        hall.x,
        fieldLevel + stand.top - 3.48,
        hall.z,
      ]);
    if (name === "jiannan-eaves" || name === "qunxian-carvings") {
      const bracket = name === "jiannan-eaves" ? "Pendant" : "Corbel";
      expect((group.getObjectByName(bracket) as T.InstancedMesh).count).toBe(10);
    }
    const removed = source.getObjectByName(parts[0]!)!;
    removed.removeFromParent();
    expect(() => simingDetails(source, name)).toThrow("Missing architectural detail");
  });
}

test("all 896 celadon sleeves align with the graded Siming balcony posts", async () => {
  const base = await model("siming");
  gradeBuildings(base);
  base.updateMatrixWorld();
  const m = new T.Matrix4();
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    size = new T.Vector3();
  const centers: T.Vector3[] = [];
  base.traverse((o) => {
    if (!(o instanceof T.InstancedMesh)) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      m.premultiply(o.matrixWorld).decompose(p, q, size);
      if (
        Math.abs(size.x - 0.126) < 0.001 &&
        Math.abs(size.y - 0.88) < 0.001 &&
        Math.abs(size.z - 0.132) < 0.001
      )
        centers.push(p.clone());
    }
  });
  const group = simingDetails(await model("furong-arcade"), "furong-arcade");
  group.updateMatrixWorld();
  let matched = 0;
  group.traverse((o) => {
    if (!(o instanceof T.InstancedMesh) || o.name !== "Celadon") return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      p.set(0, 0.52 - 0.091, 0)
        .applyMatrix4(m)
        .applyMatrix4(o.matrixWorld);
      const hit = centers.findIndex((pt) => pt.distanceToSquared(p) < 0.002 ** 2);
      if (hit < 0) throw Error("Missing original post at " + p.toArray());
      centers.splice(hit, 1);
      matched++;
    }
  });
  expect(matched).toBe(896);
});

test("Jiannan tile ends touch the fascia on both sides of the recessed gallery", async () => {
  const campus = new Campus(new T.Scene(), new Game());
  campus.sign = () => {};
  southHall(campus);
  const strips = campus.bins.get(cube)!.filter(({ color }) => color.getHex() === 0x697761);
  const group = simingDetails(await model("jiannan-eaves"), "jiannan-eaves");
  group.updateMatrixWorld();
  const tiles = group.getObjectByName("Tile") as T.InstancedMesh;
  const positions = tiles.geometry.getAttribute("position");
  const faces = strips.map(({ matrix }) => matrix.clone().invert().multiply(tiles.matrixWorld));
  const m = new T.Matrix4(),
    p = new T.Vector3();
  const box = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5));
  for (let i = 0; i < tiles.count; i++) {
    tiles.getMatrixAt(i, m);
    const touching = faces.some((face) => {
      for (let j = 0; j < positions.count; j++)
        if (
          box.containsPoint(p.fromBufferAttribute(positions, j).applyMatrix4(m).applyMatrix4(face))
        )
          return true;
      return false;
    });
    if (!touching) throw new Error("Detached tile at " + p.setFromMatrixPosition(m).toArray());
  }
  expect(tiles.count).toBeGreaterThan(0);
});

test("Song’en glazing stays recessed on all four faces and meets above the eighth ledge", async () => {
  const group = simingDetails(await model("songen-bays"), "songen-bays");
  const m = new T.Matrix4();
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1));
  for (const name of ["Sash", "Curtain"]) {
    const windows = group.getObjectByName(name) as T.InstancedMesh;
    expect(windows.count).toBe(32);
    windows.geometry.computeBoundingBox();
    const bounds = windows.geometry.boundingBox!;
    let top = 0;
    for (let i = 0; i < windows.count; i++) {
      windows.getMatrixAt(i, m);
      const box = bounds.clone().applyMatrix4(m);
      const { min, max } = box;
      // Front face of the existing stone piers in songen.ts.
      expect(Math.max(Math.abs(min.x), Math.abs(min.z), max.x, max.z)).toBeLessThan(15.28);
      if (name === "Curtain" && i % 8 !== 0) expect(Math.abs(top - min.y)).toBeLessThan(0.00001);
      if (name === "Sash") expect(min.y).toBeCloseTo(16.62 + (i % 8) * 3.86, 4);
      top = max.y;
    }
    // Probe the panes between the upright bars, including the head and sill.
    const face = new T.Mesh(windows.geometry, windows.material);
    for (const x of [0.09, 0.48, 1.19]) {
      for (let y = bounds.min.y + 0.005; y < bounds.max.y; y += 0.01) {
        ray.ray.origin.set(x, y, 2);
        if (!ray.intersectObject(face).length) throw new Error("Gap in " + name + " at " + [x, y]);
      }
    }
  }
});

test("Qunxian ridge covers the twelve posts on the existing graded roof", async () => {
  const base = await model("siming");
  gradeBuildings(base);
  base.updateMatrixWorld();
  const group = simingDetails(await model("qunxian-carvings"), "qunxian-carvings");
  group.updateMatrixWorld();
  const ridge = group.getObjectByName("Ridge") as T.InstancedMesh;
  expect(ridge.count).toBe(1);
  const toHall = ridge.matrixWorld.clone().invert();
  const local = new T.Matrix4();
  ridge.getMatrixAt(0, local);
  const mesh = new T.Mesh(ridge.geometry, ridge.material);
  mesh.applyMatrix4(local);
  mesh.updateMatrixWorld();
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 1);
  const p = new T.Vector3();
  let covered = 0;
  base.traverse((o) => {
    if (!(o instanceof T.InstancedMesh) || !o.name.startsWith("post_")) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, local);
      p.setFromMatrixPosition(local).applyMatrix4(o.matrixWorld).applyMatrix4(toHall);
      if (Math.abs(p.x) > 7 || Math.abs(p.z + 7.41) > 0.15 || p.y < 21 || p.y > 23) continue;
      ray.ray.origin.copy(p);
      ray.ray.origin.z += 0.5;
      if (!ray.intersectObject(mesh).length) throw new Error("Gap at " + p.toArray());
      covered++;
    }
  });
  expect(covered).toBe(12);
});
