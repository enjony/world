import { expect, test } from "bun:test";
import * as T from "three";
import { Game } from "../src/pages/home/game";
import { Campus, type FoliageMaterials } from "../src/pages/home/campus";
import { canopy, flowers } from "../src/pages/home/plants";
import { groundMap } from "../src/pages/home/grades";
import { grid } from "../src/pages/home/heightmap";
import { buildGate } from "../src/pages/home/opening";
import { worldSections } from "../src/pages/home/scenery";
import { releaseGate } from "../src/pages/home/stream-campus";

function mappedTiles(scene: T.Scene) {
  type Tile = T.Mesh<T.BufferGeometry, T.Material & { map: T.CanvasTexture }>;
  return scene.children.filter(
    (mesh): mesh is Tile =>
      mesh instanceof T.Mesh &&
      mesh.userData.ground &&
      mesh.material.map instanceof T.CanvasTexture,
  );
}

test("gate, district staging and retry share one road painting within a visit", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  let paintings = 0;
  const ctx = {
    fillRect() {
      paintings++;
    },
    scale() {},
    translate() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    fill() {},
    setLineDash() {},
    stroke() {},
    ellipse() {},
  };
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => ({ getContext: () => ctx }) },
    configurable: true,
  });
  try {
    const roadMap = groundMap(false);
    const version = roadMap.version;
    let disposals = 0;
    roadMap.addEventListener("dispose", () => disposals++);
    const gate = new T.Scene();
    buildGate(gate, new Game(), false, roadMap);
    // From the near side of the hill, a view toward the back of Nanqiang 2
    // must meet masonry under the roof even on a data-saving connection.
    gate.updateMatrixWorld();
    for (const y of [10, 15, 20]) {
      const ray = new T.Raycaster(new T.Vector3(-835, y, -405), new T.Vector3(0, 0, 1), 8, 14);
      expect(ray.intersectObjects(gate.children).length, "wall at " + y).toBeGreaterThan(0);
    }
    const tiles = mappedTiles(gate);
    expect(tiles).toHaveLength(4);
    for (const tile of tiles) expect(tile.material.map).toBe(roadMap);
    let materials = 0;
    tiles[0]!.material.addEventListener("dispose", () => materials++);
    const sign = new T.CanvasTexture({} as HTMLCanvasElement);
    let signs = 0;
    sign.addEventListener("dispose", () => signs++);
    gate.add(new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ map: sign })));

    function district(high: boolean, existing?: T.CanvasTexture) {
      const scene = new T.Scene();
      worldSections(scene, new Game(), high, existing).next();
      return mappedTiles(scene)[0]!.material;
    }
    expect(district(false, roadMap).map).toBe(roadMap);
    const retry = district(false, roadMap);
    releaseGate({ objects: gate.children.slice(), roadMap }, "replaced");
    expect(gate.children).toHaveLength(0);
    expect(materials).toBe(1);
    expect(signs).toBe(1);
    expect(disposals).toBe(0);
    expect(retry.map).toBe(roadMap);
    expect(roadMap.version).toBe(version);
    expect(paintings).toBe(1);

    const other = district(false).map;
    expect(other).not.toBe(roadMap);
    expect(other.image.width).toBe((grid.cols * grid.step) / 2);
    expect(district(true).map.image.width).toBe(grid.cols * grid.step);
    expect(paintings).toBe(3);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("a failed gate releases the road map once, even before attaching its first tile", () => {
  for (const count of [0, 4]) {
    const roadMap = new T.CanvasTexture({} as HTMLCanvasElement);
    let disposals = 0;
    roadMap.addEventListener("dispose", () => disposals++);
    const material = new T.MeshBasicMaterial({ map: roadMap });
    const objects = Array.from(
      { length: count },
      () => new T.Mesh(new T.PlaneGeometry(), material),
    );
    releaseGate({ objects, roadMap }, "failed");
    expect(disposals).toBe(1);
  }
});

test("trees and flowers keep the same materials through staging, including a failed attempt", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  let painted = 0;
  const ctx = {
    beginPath() {},
    ellipse() {},
    fill() {
      painted++;
    },
  };
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => ({ getContext: () => ctx }) },
    configurable: true,
  });
  try {
    const foliage: FoliageMaterials = new Map();
    const roadMap = new T.CanvasTexture({} as HTMLCanvasElement);
    function planting(shared: FoliageMaterials) {
      const scene = new T.Scene();
      const campus = Campus.forWorld(scene, new Game(), false);
      for (const shape of [flowers, canopy]) campus.add(shape, 1, 1, 1, 1, 1, 1, "#fff");
      campus.flush(shared);
      for (const mesh of scene.children) {
        if (!(mesh instanceof T.InstancedMesh)) throw Error("Expected a foliage batch");
        expect(mesh.material).toBe(shared.get(mesh.geometry)!);
      }
      return scene.children.slice();
    }
    const objects = planting(foliage);
    const fills = painted;
    expect(fills).toBeGreaterThan(0);
    expect(foliage.size).toBe(2);
    expect(foliage.get(flowers)).not.toBe(foliage.get(canopy));
    let materials = 0;
    let maps = 0;
    for (const material of foliage.values()) {
      material.addEventListener("dispose", () => materials++);
      material.map!.addEventListener("dispose", () => maps++);
    }
    planting(foliage);
    planting(foliage);
    releaseGate({ objects, roadMap, foliage }, "replaced");
    expect(painted).toBe(fills);
    expect([materials, maps]).toEqual([0, 0]);
    const other: FoliageMaterials = new Map();
    planting(other);
    expect(painted).toBe(2 * fills);
    expect(other.get(flowers)).not.toBe(foliage.get(flowers));
    releaseGate({ objects: [], roadMap, foliage }, "failed");
    expect([materials, maps]).toEqual([2, 2]);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
