import * as T from "three";

// Longitudinal sections of a fastback, in metres. Each section stores half
// width, shoulder height, roof height and the width at the roof rail.
const sections = [
  [-2.32, 0.63, 0.58, 0.63, 0.34],
  [-2.22, 0.85, 0.67, 0.71, 0.52],
  [-1.94, 0.953, 0.794, 0.78, 0.62],
  [-1.43, 1.004, 0.866, 0.861, 0.68],
  [-1.14, 0.975, 0.879, 0.931, 0.71],
  [-0.91, 0.956, 0.89, 1.083, 0.733],
  [-0.49, 0.936, 0.93, 1.335, 0.724],
  [-0.29, 0.935, 0.95, 1.406, 0.715],
  [-0.1, 0.941, 0.965, 1.45, 0.7],
  [0.44, 0.96, 1.003, 1.453, 0.692],
  [0.73, 0.98, 1.026, 1.42, 0.683],
  [1.04, 1.012, 1.052, 1.329, 0.665],
  [1.46, 1.04, 1.039, 1.164, 0.637],
  [1.78, 1.029, 1.02, 1.052, 0.65],
  [2.077, 0.981, 0.98, 0.989, 0.71],
  [2.243, 0.89, 0.92, 0.958, 0.72],
  [2.298, 0.714, 0.83, 0.895, 0.58],
];
const profile = new T.CatmullRomCurve3(sections.map(([z, w, h]) => new T.Vector3(w, h, z)));
const hood = new T.CatmullRomCurve3(sections.map(([z, , , y, r]) => new T.Vector3(r, y, z)));
function frame(t: number) {
  const { x: w, y: h, z } = profile.getPoint(t);
  const { x: r, y } = hood.getPoint(t);
  const distance = Math.min(Math.abs(z + 1.42), Math.abs(z - 1.4));
  const fender = Math.sqrt(Math.max(0, 0.423 ** 2 - distance ** 2));
  const sill = distance < 0.423 ? 0.375 + fender : 0.199;
  const shoulder = Math.max(h - 0.137, sill + 0.027);
  const crown = Math.max(h + 0.018, y);
  return [
    [0, crown],
    [r * 0.65, crown - 0.008],
    [r * 0.926, crown - 0.023],
    [r, crown - 0.049],
    [w * 0.876, h + 0.02],
    [w * 0.899, h + 0.009],
    [w * 0.952, h],
    [w * 0.994, h - 0.046],
    [w, shoulder],
    [w * 0.963, 0.33 * shoulder + 0.67 * sill],
    [w * 0.928, sill],
    [w * 0.68, sill],
    [0, sill],
  ].map(([x, y]) => new T.Vector3(x, y, z));
}
function finish(body: T.Group, vertices: number[], indices: number[], mat: T.Material) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  body.add(mesh);
}
function glazing(z: number, i: number) {
  if (i === 3) return z > -0.983 && z < 1.28 && Math.abs(z - 0.174) > 0.047;
  return i < 3 && ((z > -1.09 && z < -0.29) || (z > 0.658 && z < 1.705));
}
export function coachwork(car: T.Group, paint: T.Material, glass: T.Material) {
  const vertices: number[] = [],
    panels: number[] = [],
    windows: number[] = [];
  const count = 132;
  for (let j = 0; j <= count; j++) {
    const line = frame(j / count);
    const row = line
      .slice(1, -1)
      .reverse()
      .map((p) => new T.Vector3(-p.x, p.y, p.z))
      .concat(line);
    const width = row.length;
    for (const p of row) vertices.push(p.x, p.y, p.z);
    if (j === count) break;
    for (let i = 0; i < width; i++) {
      const a = j * width + i,
        b = j * width + ((i + 1) % width);
      const zone = Math.floor(Math.abs(i - (line.length - 2) + 0.5));
      const strip = glazing(row[i]!.z, zone) ? windows : panels;
      strip.push(a, a + width, b, b, a + width, b + width);
    }
  }
  finish(car, vertices, panels, paint);
  finish(car, vertices, windows, glass);
  const ends: number[] = [];
  for (const j of [0, count]) {
    for (let i = 1; i < 23; i++) {
      const a = j * 24;
      if (j) ends.push(a, a + i + 1, a + i);
      else ends.push(a, a + i, a + i + 1);
    }
  }
  finish(car, vertices, ends, paint);
}
