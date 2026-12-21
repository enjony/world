import { expect, test } from "bun:test";
import { InstancedMesh, Mesh, MeshBasicMaterial, Scene, Vector3 } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { inside, type Outline } from "../src/pages/home/geography";
import { road, terrainHeight } from "../src/pages/home/relief";
import { roofMap } from "../src/pages/home/blender-buildings";
import { publicMap, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { galleryPoint, rangeOutline } from "../src/pages/home/golf-plan";
import { gallery } from "../src/pages/home/golf-grade";
import { golfRange } from "../src/pages/home/golf";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";
import { wallRuns } from "../src/pages/home/perimeter";

function create(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  const signs: string[] = [];
  c.sign = (text) => {
    signs.push(text);
  };
  c.base = 34;
  c.lot = "previous";
  c.place(5, 3, 0.5);
  const seed = c.seed;
  golfRange(c);
  expect([c.base, c.lot, c.ox, c.oz, c.axis, c.seed, c.rooftop]).toEqual([
    34,
    "previous",
    5,
    3,
    0.5,
    seed,
    false,
  ]);
  expect(signs).toContain("高尔夫教学练习场");
  return c;
}

test("official Siming record and everyday golf names reach the same playable destination", () => {
  for (const name of ["高尔夫球场", "厦大高尔夫球练习场", "高尔夫教学练习场", "高尔夫练习场"]) {
    const rows = searchPlaces(name, "运动");
    expect(rows.map((p) => p.key)).toEqual(["b390057"]);
    const p = rows[0]!;
    expect(publicMap(p)).toBe("https://map.xmu.edu.cn/#/detail/fireBound/390057");
    expect(p.view).toBe("?scene=golf");
    expect(inside(rangeOutline, p.x, p.z)).toBe(true);
    const start = walkStart(p);
    expect(inside(rangeOutline, start.x, start.z)).toBe(true);
  }
  expect(guideEntries.get("scene-golf")?.entry.name).toBe("高尔夫教学练习场");
});

test("the inferred perimeter cannot cut across the surveyed range again", () => {
  const failures = [];
  for (const { x, z, yaw, length } of wallRuns()) {
    if (z - length / 2 > -650 || z + length / 2 < -840) continue;
    for (let u = -length / 2; u <= length / 2; u += 0.25) {
      const px = x + Math.cos(yaw) * u,
        pz = z - Math.sin(yaw) * u;
      if (inside(rangeOutline, px, pz)) failures.push([px, pz]);
    }
  }
  expect(failures).toEqual([]);
});

function route(g: Game, line: Outline) {
  for (let k = 1; k < line.length; k++) {
    const [x, z] = line[k - 1]!,
      [u, v] = line[k]!;
    const n = Math.ceil(Math.hypot(u - x, v - z) * 5);
    for (let i = 0; i <= n; i++) {
      const px = x + ((u - x) * i) / n,
        pz = z + ((v - z) * i) / n;
      if (g.solid(px, pz, 0.4)) throw Error("Blocked at " + [px, pz]);
    }
  }
}

// Test actual drawn triangles, not a point count or a free teleport.
// A concave outline must not create a giant flat slab across the gully.
function lawnArea(scene: Scene) {
  let area = 0;
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  for (const mesh of scene.children) {
    if (!(mesh instanceof Mesh) || !mesh.userData.ground) continue;
    const { index, attributes } = mesh.geometry;
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(attributes.position, index.getX(i));
      b.fromBufferAttribute(attributes.position, index.getX(i + 1));
      c.fromBufferAttribute(attributes.position, index.getX(i + 2));
      const x = (a.x + b.x + c.x) / 3,
        z = (a.z + b.z + c.z) / 3;
      const lift = (a.y + b.y + c.y) / 3 - terrainHeight(x, z);
      if (Math.abs(lift) > 0.001) continue;
      const normal = b.sub(a).cross(c.sub(a));
      if (normal.y < -0.0001) throw Error("Downward turf face");
      area += normal.y / 2;
    }
  }
  return area;
}
for (const high of [false, true]) {
  test("the two decks and the sloped, walkable fairway exist at high=" + high, () => {
    const c = create(high);
    const g = c.game;
    const signed = rangeOutline.reduce((a, [x, z], i) => {
      const [u, v] = rangeOutline[(i + 1) % rangeOutline.length]!;
      return a + x * v - z * u;
    }, 0);
    expect(Math.abs(signed) / 2).toBeGreaterThan(8000);
    expect(lawnArea(c.scene)).toBeCloseTo(Math.abs(signed) / 2, 0);
    expect(lawnArea(new Scene())).toBe(0);
    expect(terrainHeight(-148, -797) - terrainHeight(-75, -674)).toBeGreaterThan(8);
    const parts = [...c.bins.values()].flat();
    const mats = parts.filter((p) => p.color.getHexString() === "1a6548");
    for (const y of [gallery.floor, gallery.floor + 4.26])
      expect(
        mats.filter((p) => Math.abs(p.matrix.elements[13]! - y) < 0.07).length,
      ).toBeGreaterThanOrEqual(16);
    for (const p of parts) if (!(p.matrix.determinant() > 0)) throw Error("Invalid golf instance");
    for (let a = gallery.start; a < gallery.end; a += 0.03) {
      for (const r of [64, 69, 74])
        expect(terrainHeight(...galleryPoint(a, r))).toBeCloseTo(gallery.floor, 3);
    }
    const spine = Array.from({ length: 42 }, (_, i) => galleryPoint(-0.04 + i * 0.019, 70.4));
    route(g, [...road(152570609).slice(0, 5).reverse(), [-83.3, -664.3], ...spine]);
    route(g, [
      [-86, -672],
      [-79, -674],
      [-75, -674.4],
      [-90, -716],
      [-92, -739],
      [-102, -760],
      [-130, -782],
    ]);
    const scene = guideEntries.get("scene-golf")!.entry;
    for (const i of [0, 1, 2]) {
      const [p, yaw, pitch] = walkFromScene(scene, i);
      expect(g.teleport(p, yaw, pitch)).toBe(true);
      expect(g.player).toMatchObject(p);
      const saved = g.snapshot();
      expect(isSaveData(saved)).toBe(true);
      g.restore(saved);
      expect(g.snapshot()).toEqual(saved);
    }
  });
  test("the curved canopy supports an unmounted descent, save and takeoff at high=" + high, () => {
    const c = create(high);
    const roofs = roofMap();
    const g = c.game;
    for (const [shape, batch] of c.bins) {
      const slabs = batch.filter((item) => item.rooftop);
      if (!slabs.length) continue;
      const mesh = new InstancedMesh(shape, new MeshBasicMaterial(), slabs.length);
      slabs.forEach((item, i) => mesh.setMatrixAt(i, item.matrix));
      roofs.index(mesh);
    }
    g.roofHeight = roofs.height;
    g.roofSurface = roofs.surfaces.height;
    for (const a of [0.025, 0.345, 0.68]) {
      const [x, z] = galleryPoint(a);
      const y = g.roofSurface(x, z, true);
      expect(y).toBeCloseTo(gallery.floor + 8.88, 2);
      g.reset();
      g.restore({ ...g.snapshot(), player: { x, z, yaw: 0 }, view: 0, flightY: y! + 20 });
      g.toggleFlight();
      for (let k = 0; k < 40; k++) g.tick(1 / 60, 0, 0, true, false);
      expect(g.falling && g.canopy > 0 && !g.biking && !g.driving).toBe(true);
      for (let k = 0; k < 1300 && !g.onRoof; k++) g.tick(1 / 60, 0, 0, true, false);
      expect(g.onRoof).toBe(true);
      g.restore(g.snapshot());
      expect(g.onRoof).toBe(true);
      expect(g.height).toBeCloseTo(y!, 2);
      g.toggleFlight();
      expect(g.flying).toBe(true);
    }
  });
}
