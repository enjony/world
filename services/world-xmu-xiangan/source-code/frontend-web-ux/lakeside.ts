import * as T from "three";
import { drape } from "./terrain";

// Scene metres. The promenade follows the landward side of XA03's east bank.
export const shoreRoute = [
  [270, -204],
  [265, -228],
  [255, -261],
  [254, -290],
  [270, -297],
  [302, -302],
  [328, -311],
  [333, -328],
  [334, -357],
  [335, -366],
  [344, -378],
  [345, -412],
  [342, -428],
];
const links = [
  shoreRoute,
  [
    [255, -261],
    [295, -255],
    [332, -254],
    [358, -254],
    [358, -260],
  ],
  [
    [333, -328],
    [338, -329],
  ],
  [
    [344, -378],
    [350, -378],
  ],
];

// East lobe traced from z19 tiles 435204–435206, 251267–251269.
const bank = [
  [159, -431.5],
  [147, -456],
  [144, -481],
  [186, -487],
  [227, -493],
  [248, -489],
  [269, -476],
  [286, -454],
  [305, -431.5],
  [316, -415],
  [326, -389],
  [330, -369],
  [327, -346],
  [321, -326],
  [309, -316],
  [279, -308],
  [230.5, -299],
];
export function eastBank(model: T.Group) {
  const lake = model.getObjectByName("XA03_Lake") as T.Mesh;
  const p = lake.geometry.attributes.position;
  const outline = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getZ(i)]);
  if (outline[12][0] !== 112.5 || outline[15][0] !== 230.5) throw Error("Unexpected XA03 outline");
  outline.splice(12, 4, ...bank);
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
  lake.geometry = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.06, 0);
  const rim = model.getObjectByName("XA03_Lake001") as T.Mesh;
  rim.geometry = shorePaving(outline);
}

// Intersect the two offset edges at each bend. Adjacent slabs share their
// entire end edge, including the closing segment of the loop.
export function shorePaving(outline: number[][]) {
  const points: number[] = [],
    indices: number[] = [];
  const normals = outline.map(([x, z], i) => {
    const [u, v] = outline[(i + 1) % outline.length];
    return new T.Vector2(v - z, x - u).normalize();
  });
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i];
    const offset = normals[i]
      .clone()
      .add(normals[(i + outline.length - 1) % outline.length])
      .normalize();
    offset.multiplyScalar(1.5 / Math.max(0.4, offset.dot(normals[i])));
    for (const side of [1, -1]) points.push(x + side * offset.x, 0.18, z + side * offset.y);
    const a = 2 * i,
      b = 2 * ((i + 1) % outline.length);
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function lakeside(model: T.Group) {
  const vertices: number[] = [];
  for (const path of links) {
    const samples = new T.CatmullRomCurve3(
      path.map(([x, z]) => new T.Vector3(x, 0, z)),
    ).getSpacedPoints(100);
    const offset = vertices.length / 3;
    for (let i = 0; i < samples.length; i++) {
      const dir = samples[Math.min(i + 1, 100)]
        .clone()
        .sub(samples[Math.max(0, i - 1)])
        .normalize();
      for (const side of [-1, 1])
        vertices.push(
          samples[i].x + side * dir.z * 2,
          0.16 + offset * 0.00002,
          samples[i].z - side * dir.x * 2,
        );
    }
  }
  const indices: number[] = [];
  for (let k = 0; k < links.length; k++)
    for (let i = 0; i < 100; i++) {
      const a = k * 202 + i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  const mesh = new T.Mesh(
    drape(g),
    new T.MeshStandardMaterial({ name: "d9d1bc", color: 0xd9d1bc, side: T.DoubleSide }),
  );
  mesh.name = "LakesidePromenade";
  mesh.receiveShadow = true;
  model.add(mesh);
}

export function bankTrees() {
  const trees: number[][] = [];
  for (let j = 0; j < 30; j++)
    for (let i = 0; i < 16; i++) {
      const x = 242 + i * 6.2 + 1.8 * Math.sin(j * 57 + i),
        z = -404 + j * 6.5 + 2 * Math.sin(i * 21 + j);
      const edge =
        bank
          .slice(9)
          .concat([[255, -187.5]])
          .findIndex(([, v]) => v >= z) + 9;
      const [a, b] = bank[edge - 1],
        [u, v] = bank[edge] ?? [255, -187.5];
      if (x < a + ((u - a) * (z - b)) / (v - b) + 4 || x > 331 || z > -243) continue;
      const near = links.some((path) =>
        path.slice(1).some(([u, v], k) => {
          const [a, b] = path[k],
            dx = u - a,
            dz = v - b;
          const t = T.MathUtils.clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1);
          return Math.hypot(x - a - t * dx, z - b - t * dz) < 5;
        }),
      );
      if (!near) trees.push([x, z, 9 + 3 * Math.sin(i * 7 + j * 12)]);
    }
  return trees;
}

export const northPond = [
  [136, -511],
  [115, -532],
  [96, -558],
  [93, -575],
  [99, -587],
  [117, -598],
  [136, -614],
  [147, -648],
  [155, -639],
  [159, -612],
  [170, -593],
  [195, -577],
  [211, -558],
  [225, -521],
  [188, -515],
];
export function pondGeometry() {
  return new T.ShapeGeometry(new T.Shape(northPond.map(([x, z]) => new T.Vector2(x, -z)))).rotateX(
    -Math.PI / 2,
  );
}
function contains(points: number[][], x: number, z: number) {
  return points.reduce((inside, [a, b], i) => {
    const [u, v] = points[(i + 1) % points.length];
    return b > z !== v > z && x < a + ((u - a) * (z - b)) / (v - b) ? !inside : inside;
  }, false);
}
export function inPond(x: number, z: number) {
  return contains(northPond, x, z) || contains(bank, x, z);
}
