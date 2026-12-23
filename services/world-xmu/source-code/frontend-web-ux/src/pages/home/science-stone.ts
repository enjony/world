import { studyLight } from "./light-study";
import * as T from "three";
import type { Campus } from "./campus";
import { science } from "./science-plan";
import { walks } from "./walk-surfaces";

const returnLength = 0.87;

// The 2021 campus map photograph shows a continuous carved coping, with
// shorter arcs at the foot. Sweep the round-over along the side wall. Both
// faces share the very same arc endpoints, including the return into paving.
function parapet(c: Campus, low: number, top: number) {
  const { half, front, lip } = science;
  const sections: [number, number][] = [];
  // Read off the six unequal arcs in the west photograph. Entries give
  // distance along the wall as a fraction, height above the square, and
  // the bulge of the arc ending there. The double scallop at the foot
  // continues onto the paving beyond the first stone.
  const joins = [
    [0, top - low + 0.83, 0],
    [0.32, 3.85, 0.535],
    [0.473, 3.38, 0.39],
    [0.775, 1.82, 0.68],
    [0.89, 0.99, 0.385],
    [0.95, 0.635, 0.222],
    [1, -0.17, 0.106],
  ] as const;
  for (let i = 1; i < joins.length; i++) {
    const [a, left] = joins[i - 1]!,
      [b, right, bulge] = joins[i]!;
    for (let n = i === 1 ? 0 : 1; n <= 16; n++) {
      const t = n / 16,
        f = a + (b - a) * t;
      sections.push([
        lip + f * (front - lip + returnLength),
        low + left + (right - left) * t + bulge * Math.sin(t * Math.PI) ** 0.86,
      ]);
    }
  }
  function sweep(cap: boolean) {
    const geometry = new T.BufferGeometry();
    const vertices: number[] = [],
      faces: number[] = [];
    // Cross section in local x/y. The bottom of the masonry continues
    // below the sloping ground. The cap is a half-round stone moulding.
    const points = cap ? 12 : 4;
    for (const [i, [v, h]] of sections.entries()) {
      if (cap) {
        for (let j = 0; j < points; j++) {
          const a = (j * Math.PI) / (points - 1);
          vertices.push(0.51 * Math.cos(a), h - 0.22 + 0.34 * Math.sin(a), v);
        }
      } else {
        vertices.push(
          -0.47,
          low - 0.54,
          v,
          0.47,
          low - 0.54,
          v,
          0.47,
          h - 0.2,
          v,
          -0.47,
          h - 0.2,
          v,
        );
      }
      const base = i * points;
      if (i === 0 || i === sections.length - 1) {
        for (let j = 1; j < points - 1; j++) {
          if (i === 0) faces.push(base, base + j + 1, base + j);
          else faces.push(base, base + j, base + j + 1);
        }
      }
      if (!i) continue;
      for (let j = 0; j < points; j++) {
        const a = base + j,
          b = base + ((j + 1) % points);
        faces.push(a - points, b - points, b, a - points, b, a);
      }
    }
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(faces);
    const mesh = cap ? geometry : geometry.toNonIndexed();
    mesh.computeVertexNormals();
    for (const side of [-1, 1])
      c.add(mesh, side * (half + 0.47), 0, 0, 1, 1, 1, cap ? "#deddd5" : "#babbb5");
  }
  sweep(false);
  sweep(true);
}

// The front and top of one cut block with a narrow bevel catching the light.
// Hidden faces meet the masonry core. Reuse this six-triangle shape for
// every course, including the paired bands leading out across the paving.
const block = new T.BufferGeometry();
const strip = [
  [0, 0.5],
  [0.92, 0.5],
  [1, 0.46],
  [1, -0.5],
] as const;
const faces: number[] = [];
for (let i = 1; i < strip.length; i++) {
  const [a, b] = strip[i - 1]!,
    [y, z] = strip[i]!;
  faces.push(-0.5, a, b, 0.5, a, b, 0.5, y, z, -0.5, a, b, 0.5, y, z, -0.5, y, z);
}
block.setAttribute("position", new T.Float32BufferAttribute(faces, 3));
block.computeVertexNormals();
const granite = ["#b1a48f", "#b8ad99", "#b6aa96", "#b3a792", "#b9ad98"];

export function westStone(c: Campus, top: number) {
  const { lip, front, half, risers, run, nosings, bands } = science;
  const base = c.base!,
    low = science.apron,
    rise = (top - low) / risers;
  const width = 2 * half;
  walks(c).flight(c, 0, front, width, run, risers, top, rise, 0, undefined, nosings);
  const bottom = low - base - 0.42;
  // The middle line is a longitudinal mortar joint. Leave the mortar
  // just below the surface, including the long intermediate landing.
  const recess = 0.005;
  const [inner, outer] = bands;
  const limits = [
    -half,
    -outer - 0.17,
    -outer + 0.17,
    -inner - 0.17,
    -inner + 0.17,
    inner - 0.17,
    inner + 0.17,
    outer - 0.17,
    outer + 0.17,
    half,
  ];
  for (const [j, end] of nosings.entries()) {
    const h = top - base - j * rise;
    const d = end - (nosings[j - 1] ?? 0),
      v = lip + end - d / 2;
    c.box(0, (h + bottom - recess) / 2, v - 0.002, width, h - bottom - recess, d, "#837867");
    for (let i = 1; i < limits.length; i++) {
      const start = limits[i - 1]!,
        length = limits[i]! - start;
      const band = i % 2 === 0;
      const n = band ? 1 : Math.round(length / 1.28);
      for (let k = 0; k < n; k++) {
        const u = start + (length * (k + 0.5)) / n;
        const tint = band
          ? j % 3
            ? "#908778"
            : "#958c7f"
          : granite[(j * 3 + i + k * 2) % granite.length]!;
        c.add(block, u, h - rise, v, length / n - 0.009, rise, d, tint);
      }
    }
  }
  // The bottom tread carries a grating. Keep every bar flush underfoot.
  const toe = front - (nosings.at(-1)! - nosings.at(-2)!) / 2;
  c.box(0, low - base + rise + 0.001, toe, width, 0.004, 0.42, "#736e63");
  for (let j = -4; j <= 4; j++)
    c.box(0, low - base + rise + 0.004, toe + j * 0.046, width, 0.005, 0.017, "#59564f");
  // Carry the darker masonry around the two outer corners. Each course
  // ends before the curved section thins out. The bottom two reach the
  // paving even on the downhill side of the square.
  const extent = front + returnLength - 0.1;
  for (const side of [-1, 1]) {
    c.solid(side * (half + 0.47), (lip + extent) / 2, 0.95, extent - lip, top - low + 1);
    const courses = [8, 8, 7, 6, 5, 3, 2, 1];
    const h = (top - low) / 9;
    for (const [j, count] of courses.entries()) {
      for (let i = 0; i < count; i++) {
        const d = 1.025;
        c.box(
          side * (half + 0.945),
          low - base + (j + 0.5) * h,
          lip + (i + 0.5) * d,
          0.028,
          h - 0.02,
          d - 0.019,
          (i + j) % 3 ? "#726b64" : "#79736b",
        );
      }
    }
  }
  parapet(c, low - base, top - base);
  westSpill(c, top);
}

// Reflected light from the portico fades towards the square. Give the
// upward-facing stone and each cut edge more sky than the recessed riser.
// Use the real profile so there is no floating stripe at the wide step.
function westSpill(c: Campus, top: number) {
  const { lip, rise, half, nosings, door, yaw, x, z } = science;
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const samples = 14;
  function row(v: number, y: number, energy: number, join = true) {
    const light = 1 / (1 + ((v - lip + 2) / 6) ** 2);
    for (let k = 0; k <= samples; k++) {
      const u = half * ((k * 2) / samples - 1);
      const warm = light * (0.83 - Math.cos(u * 0.59) * 0.17);
      const spill = energy * Math.min(1, (half - Math.abs(u)) / 2);
      const j = pos.length / 3;
      pos.push(u, y, v);
      colors.push(
        spill * (0.73 + warm),
        spill * (0.77 + warm * 0.68),
        spill * (0.88 + warm * 0.36),
      );
      if (join && k) {
        const i = j - samples - 1;
        indices.push(i - 1, i, j, i - 1, j, j - 1);
      }
    }
  }
  for (const [i, distance] of nosings.entries()) {
    const h = top - i * rise,
      v = lip + distance;
    const back = lip + (nosings[i - 1] ?? 0);
    row(v + 0.002, h - rise, 0.018, false);
    row(v + 0.002, h - 0.029, 0.056);
    row(v + 0.002, h - 0.012, 0.16);
    row(v - (v - back) * 0.04, h + 0.002, 0.175);
    row(back, h + 0.002, 0.084);
  }
  row(lip, top + 0.002, 0.084, false);
  row(door, top + 0.002, 0.025);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.setDrawRange(0, 0);
  const m = new T.MeshBasicMaterial({
    blending: T.AdditiveBlending,
    vertexColors: true,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const fill = new T.Mesh(g, m);
  fill.userData.ground = true;
  fill.name = "西阶 · 门廊反光";
  fill.rotation.y = yaw;
  fill.position.set(x, 0, z);
  // Never issue a second stone draw in daylight. A camera can switch
  // times of day without rebuilding this district.
  const count = indices.length;
  fill.onBeforeRender = () => {
    g.setDrawRange(0, studyLight.nightWeight.value ? count : 0);
  };
  c.scene.add(fill);
}
