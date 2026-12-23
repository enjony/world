import * as T from "three";
import { elevation } from "./elevation";

// Schematic switchbacks and ridge walk from the university plan. The ends
// meet the west approach, the north road and the southern perimeter path.
const routes = [
  [
    [-1044, 60],
    [-1012, 78],
    [-983, 60],
    [-969, 14],
    [-935, 6],
    [-920, 34],
    [-957, 85],
    [-949, 124],
    [-911, 152],
    [-878, 126],
    [-865, 68],
    [-894, 28],
    [-885, -34],
    [-869, -75],
  ],
  [
    [-911, 152],
    [-882, 190],
    [-907, 231],
    [-959, 246],
    [-978, 300],
    [-1038, 355],
    [-1090, 384],
    [-1130, 442.0],
  ],
  [
    [-978, 300],
    [-923, 311],
    [-875, 283],
    [-858, 206],
    [-804, 213],
  ],
];
export const trails = routes.map((points) =>
  new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z))).getSpacedPoints(360),
);

export function hillPaths(model: T.Group) {
  const vertices: number[] = [],
    indices: number[] = [];
  for (const path of trails) {
    for (let i = 0; i < path.length; i++) {
      const p = path[i],
        n = vertices.length / 3;
      const d = path[Math.min(path.length - 1, i + 1)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize();
      for (const side of [-1.6, 0, 1.6]) {
        const x = p.x + d.z * side,
          z = p.z - d.x * side;
        vertices.push(x, elevation(x, z) + 0.19, z);
      }
      if (i) for (const k of [n, n + 1]) indices.push(k - 3, k, k - 2, k - 2, k, k + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color: 0xdec8a2, roughness: 1 }));
  mesh.name = "SouthwestTrails";
  mesh.receiveShadow = true;
  model.add(mesh);
}
