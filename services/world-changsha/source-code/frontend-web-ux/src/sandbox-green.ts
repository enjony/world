import * as T from "three";
import { Bark } from "./finishes";
import { islandLevel, sample, local, type Vec } from "./geography";
import { beds, orchard, reserveIsland } from "./island-plan";
import { Batch, tone } from "./mesh";
import { trees, type Crown } from "./planting";
import { sheet } from "./survey-sheet";

// Closed, staggered rings remain solid when looking straight down. Each
// instance has a different rotation, height, crown spread and leaf colour.
function specimen(willow: boolean, material: T.Material) {
  const b = new Batch(),
    count = 8;
  b.pole(0, 0, 0, 0.21, 4.37, 0x795c41, 5, 0.106);
  const ring = (level: number, i: number): Vec => {
    const k = i % count,
      a = (k * 2 * Math.PI) / count + 0.31 * level;
    const r =
      (level === 1 ? 3.36 : level === 0 ? (willow ? 2.97 : 2.28) : 2.39) *
      (0.82 + sample(k * 34 + level) * 0.31);
    const height =
      (level === 0 ? (willow ? 1.75 : 3.02) : level === 1 ? 4.82 : 6.91) +
      (sample(k * 61 + level) - 0.5) * 0.95;
    return [Math.cos(a) * r + level * 0.11, height, Math.sin(a) * r];
  };
  const shade = willow ? 0x668548 : 0x537742,
    sun = willow ? 0xa5b865 : 0x8ba74e;
  for (let i = 0; i < count; i++) {
    const l = (row: number) => ring(row, i),
      r = (row: number) => ring(row, i + 1);
    const tint = 0.76 + 0.41 * sample(217 + i);
    b.tri([0, 2.51, 0], l(0), r(0), tone(shade, 0.59));
    b.quad(r(0), l(0), l(1), r(1), tone(shade, tint), tone(shade, 0.55));
    b.quad(r(1), l(1), l(2), r(2), tone(sun, tint), tone(shade, tint));
    b.tri(l(2), [0.35, 7.83, -0.16], r(2), tone(sun, 1.09 * tint));
  }
  return b.finish("香樟与柳", material).geometry;
}

export function groves() {
  const vegetation = new T.Group();
  vegetation.name = "江岸林带与花木";
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  const types = [specimen(false, material), specimen(true, material)];
  const cells = new Map<string, Crown[]>();
  for (const tree of trees) {
    const { x, z, willow } = tree;
    if (z < sheet.north + 9 || z > sheet.south - 9 || reserveIsland(x, z)) continue;
    const key = [willow, Math.floor((z - sheet.north) / 650), x < -950 ? 0 : x < -198 ? 1 : 2].join(
      "/",
    );
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(tree);
  }
  const matrix = new T.Object3D();
  for (const list of cells.values()) {
    const willow = list[0]!.willow;
    const crowns = new T.InstancedMesh(types[Number(willow)]!, material, list.length);
    crowns.name = willow ? "垂柳" : "香樟";
    list.forEach(({ x, z, size, id }, i) => {
      matrix.position.set(x, x < -198 && x > -950 ? islandLevel : 0, z);
      matrix.rotation.y = sample(id + 19) * 2 * Math.PI;
      matrix.scale.set(
        size,
        size * (0.87 + 0.24 * sample(id + 5)),
        size * (0.77 + sample(id + 16) * 0.43),
      );
      matrix.updateMatrix();
      crowns.setMatrixAt(i, matrix.matrix);
      const warm = sample(id + 35);
      crowns.setColorAt(
        i,
        new T.Color(0.72 + warm * 0.48, 0.8 + sample(id) * 0.32, 1.1 - warm * 0.32),
      );
    });
    crowns.castShadow = crowns.receiveShadow = true;
    crowns.computeBoundingSphere();
    vegetation.add(crowns);
  }
  return vegetation;
}

// The island generator puts stems, citrus and blossoms into the same static
// batch as the buildings. Share its vertex buffers but toggle their indices
// with the leaves, leaving the stone planters and paths on the base.
export function separateGarden(group: T.Group, vegetation: T.Group, leaf: T.Material) {
  for (const o of [...group.children]) {
    if (!(o instanceof T.Mesh)) continue;
    if (o.material === leaf) {
      vegetation.add(o);
      continue;
    }
    const geo: T.BufferGeometry = o.geometry,
      index = geo.getIndex()!;
    const pos = geo.getAttribute("position"),
      finish = geo.getAttribute("finish");
    const plants: number[] = [],
      stone: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const j = index.getX(i),
        kind = finish.getX(j);
      const x = pos.getX(j),
        z = pos.getZ(j);
      const growing =
        kind === Bark ||
        (kind === 0 &&
          (orchard.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < 4.5) ||
            beds.some((b) => {
              if (Math.abs(x - b.x) > 6 || Math.abs(z - b.z) > 6) return false;
              const [u, v] = local(x, z, b, b.angle);
              return Math.abs(u) < b.width / 2 + 0.2 && Math.abs(v) < b.depth / 2;
            })));
      (growing ? plants : stone).push(j, index.getX(i + 1), index.getX(i + 2));
    }
    if (!plants.length) continue;
    const stems = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(geo.attributes))
      stems.setAttribute(name, attribute);
    stems.setIndex(plants);
    geo.setIndex(stone);
    const fruit = new T.Mesh(stems, o.material);
    fruit.name = "橘园与花坛";
    fruit.castShadow = fruit.receiveShadow = true;
    vegetation.add(fruit);
  }
}
