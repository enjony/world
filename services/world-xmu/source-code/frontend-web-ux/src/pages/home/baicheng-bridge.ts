import * as T from "three";
import { Campus } from "./campus";
import { terrainHeight } from "./relief";

import { BaichengWalk, segments as steps, stairs } from "./baicheng-walk";

export function baichengBridge(c: Campus) {
  const walk = new BaichengWalk();
  c.game.footbridge = walk;
  const deck = walk.curve;
  const radius = 1.26;
  const white = "#f1f2ed",
    metal = "#9aadb2",
    rail = "#c6d2d4";
  const tube = new T.CylinderGeometry(1, 1, 1, 10);
  const column = new T.CylinderGeometry(0.86, 1, 1, 22);
  const mast = new T.CylinderGeometry(0.3, 1, 1, 32);
  const tangent = new T.Vector3();
  function at(t: number, side = 0, offset = 0) {
    const p = deck.getPointAt(t);
    deck.getTangentAt(t, tangent);
    p.x -= tangent.z * side;
    p.z += tangent.x * side;
    p.y = walk.level(t) + offset;
    return p;
  }
  function beam(a: T.Vector3, b: T.Vector3, r: number, color: string, shape = tube) {
    const mid = a.clone().lerp(b, 0.5);
    const d = b.clone().sub(a);
    c.add(
      shape,
      mid.x,
      mid.y,
      mid.z,
      r,
      d.length(),
      r,
      color,
      Math.atan2(d.x, d.z),
      0,
      Math.atan2(Math.hypot(d.x, d.z), d.y),
    );
  }
  c.place();
  c.base = 0;

  const pos: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  // Cross section of the white box girder. Each side has its own normals,
  // shared longitudinally so the sun follows the bend rather than facets.
  const section = [
    [-radius, 0.0],
    [radius, 0.0],
    [radius, -0.19],
    [1.17, -0.19],
    [1.08, -0.93],
    [-1.08, -0.93],
    [-1.17, -0.19],
    [-radius, -0.19],
  ] as const;
  for (let j = 0; j < section.length; j++) {
    const a = section[j]!,
      b = section[(j + 1) % section.length]!;
    const color = new T.Color(j === 0 ? "#ad6e50" : j === 4 ? "#b4c1c2" : white);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const k = pos.length / 3;
      for (const [x, y] of [a, b]) {
        pos.push(...at(u, x, y).toArray());
        colors.push(...color.toArray());
      }
      if (i) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = mesh.castShadow = true;
  c.scene.add(mesh);

  // Join tread corners on the actual curved cross sections. Overlapping
  // axis-aligned boxes would poke through the inside of the first bend.
  const treadVertices: number[] = [],
    treadColors: number[] = [],
    treadIndex: number[] = [];
  const clay = new T.Color("#a75b41"),
    nose = new T.Color("#d59768"),
    sideTone = new T.Color("#854b37");
  function face(a: T.Vector3, b: T.Vector3, d: T.Vector3, e: T.Vector3, tint: T.Color) {
    const start = treadVertices.length / 3;
    for (const v of [a, b, d, e]) {
      treadVertices.push(v.x, v.y, v.z);
      treadColors.push(tint.r, tint.g, tint.b);
    }
    treadIndex.push(start, start + 1, start + 2, start + 2, start + 3, start);
  }
  for (const direction of [1, -1]) {
    const t = (s: number) => (direction > 0 ? s : 1 - s);
    for (let i = 0; i < stairs; i++) {
      const a = t(i / steps),
        b = t((i + 1) / steps);
      const y = walk.tread(direction === 1 ? i : steps - i - 1);
      const low = walk.level(a) - 0.014;
      const left = at(a, -1.14).setY(y),
        right = at(a, 1.14).setY(y);
      const leftEnd = at(b, -1.14).setY(y),
        rightEnd = at(b, 1.14).setY(y);
      const l = left.clone().lerp(leftEnd, 0.16),
        r = right.clone().lerp(rightEnd, 0.16);
      // Keep the upper normals on both flights pointing up.
      if (direction === 1) face(left, right, r, l, nose);
      else face(right, left, l, r, nose);
      if (direction === 1) face(l, r, rightEnd, leftEnd, clay);
      else face(r, l, leftEnd, rightEnd, clay);
      const ll = left.clone().setY(low),
        rr = right.clone().setY(low);
      face(ll, rr, right, left, sideTone);
      face(ll, left, leftEnd, leftEnd.clone().setY(low), sideTone);
      face(rr, right, rightEnd, rightEnd.clone().setY(low), sideTone);
    }
    // Keep the seaward support on the verge, beyond the 12 m carriageway.
    const base = t(direction === 1 ? 0.174 : 0.13),
      support = at(base, 0, -0.89);
    beam(
      support.clone().setY(terrainHeight(support.x, support.z) - 0.24),
      support,
      0.41,
      white,
      column,
    );
    c.solid(support.x, support.z, 0.82, 0.82, support.y - terrainHeight(support.x, support.z));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(treadVertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(treadColors, 3));
  geometry.setIndex(treadIndex);
  geometry.computeVertexNormals();
  const flights = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  flights.castShadow = flights.receiveShadow = true;
  c.scene.add(flights);

  const highRail = new T.MeshLambertMaterial({ color: rail });
  for (const side of [-1, 1]) {
    const offset = side * 1.2;
    for (const h of [0.23, 1.085, 1.2]) {
      const spine = new T.CatmullRomCurve3(
        Array.from({ length: 56 }, (_, j) => at(j / 55, offset, h)),
      );
      const railMesh = new T.Mesh(
        new T.TubeGeometry(spine, 133, h === 1.2 ? 0.048 : 0.029, 7, false),
        highRail,
      );
      railMesh.castShadow = true;
      c.scene.add(railMesh);
    }
    const spacing = c.high ? 360 : 240;
    for (let i = 0; i <= spacing; i++) {
      const foot = at(i / spacing, offset);
      const strong = i % (spacing / 40) === 0;
      c.box(
        foot.x,
        foot.y + 0.59,
        foot.z,
        strong ? 0.069 : 0.025,
        1.206,
        strong ? 0.069 : 0.025,
        strong ? metal : rail,
      );
      if (strong) c.box(foot.x, foot.y + 0.077, foot.z, 0.163, 0.146, 0.135, white);
    }
  }
  const root = new T.Vector3(-268.4, terrainHeight(-268.4, 198.96) - 0.25, 198.96);
  const tip = new T.Vector3(-269.83, root.y + 26.8, 200.81);
  beam(root, tip, 1.26, white, mast);
  c.solid(root.x, root.z, 2.5, 2.5, 26.8);
  for (const t of [0.11, 0.34, 0.57, 0.8, 0.947]) {
    beam(
      root.clone().lerp(tip, t),
      root.clone().lerp(tip, t + 0.0025),
      1.274 * (1 - 0.7 * t),
      rail,
    );
  }
  // The stays land on the inside of the bend, outside the pedestrian width.
  for (const u of [0.195, 0.275, 0.36, 0.45, 0.535, 0.625, 0.71, 0.797]) {
    const base = at(u, radius + 0.09, -0.13);
    const top = root.clone().lerp(tip, 0.945 + 0.014 * Math.cos(u * 8.8));
    const anchor = base.clone().lerp(top, 0.036);
    beam(base, top, 0.035, "#5e7078");
    beam(base, anchor, 0.074, metal);
    beam(base, at(u, 1, -0.23), 0.132, white);
  }
  c.base = undefined;
  c.place();
}
