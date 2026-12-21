import * as T from "three";
import { Campus, round } from "./campus";
import { type Pair, inside } from "./geography";
import { Form, detailRange } from "./nature-geometry";
import { lakeLevel, reservoir } from "./relief";
import { onLakeWalk } from "./reservoir-loop";
import { nearBoatYard } from "./training-dock";

// The ring's outward normal in east/south coordinates is (-dz, dx). A small
// strip of wet earth rounds the waterline without moving the boat boundary.
// Use the original corner positions at segment joins to avoid little gaps.
export function reservoirShore(c: Campus) {
  const { base, seed } = c;
  c.base = lakeLevel;
  c.seed = 37248;
  const random = () => c.rnd();
  const water = 0.018;
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const stone = ["#827765", "#786858", "#8c886e", "#918878", "#666151"];
  const grass = ["#929947", "#8a9a40", "#657630", "#82944e", "#526731"];
  const pads = ["#808d48", "#6e8136", "#627b3c"];
  const normal = (a: Pair, b: Pair): Pair => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz);
    return [-dz / len, dx / len];
  };
  const rim = reservoir.map((a, i) => {
    const prev = reservoir[(i + reservoir.length - 1) % reservoir.length]!;
    const left = normal(prev, a),
      right = normal(a, reservoir[(i + 1) % reservoir.length]!);
    const dx = left[0] + right[0],
      dz = left[1] + right[1],
      len = Math.max(0.1, Math.hypot(dx, dz));
    return [dx / len, dz / len] as const;
  });
  // Keep small leaves close to their local origin and cull them in groups.
  const beds = new Map<number, { form: Form; x: number; z: number }>();
  const tuft = (x: number, z: number) => {
    const i = Math.floor(x / 64),
      j = Math.floor(z / 64),
      key = 32 * i + j;
    if (!beds.has(key)) beds.set(key, { form: new Form(c.high), x: 64 * i + 32, z: 64 * j + 32 });
    return beds.get(key)!;
  };
  let run = 0;
  for (const [i, a] of reservoir.entries()) {
    const next = (i + 1) % reservoir.length,
      b = reservoir[next]!;
    const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const [nx, nz] = normal(a, b);
    const count = Math.ceil(length / (c.high ? 1.18 : 1.8));
    for (let j = 0; j < count; j++) {
      const t = j / count,
        x = a[0] + (b[0] - a[0]) * t,
        z = a[1] + (b[1] - a[1]) * t;
      run += length / count;
      const ax = T.MathUtils.lerp(rim[i]![0], rim[next]![0], t);
      const az = T.MathUtils.lerp(rim[i]![1], rim[next]![1], t);
      const patch =
        Math.sin(0.347 * run) + 0.7 * Math.sin(0.82 * run + 2) + 0.45 * Math.cos(0.109 * run);
      const height = 0.053 + 0.014 * patch;
      const width = 0.25 + random() * 0.17;
      const tone = 0.88 + random() * 0.21;
      const section: [number, number, string][] = [
        [-0.08, -0.067, "#443d29"],
        [0.022, height, "#675339"],
        [width * 0.45, height + 0.019, "#938058"],
        [width, 0.004, "#829042"],
        [width + 0.17, -0.065, "#788842"],
      ];
      for (const [side, y, color] of section) {
        vertices.push(x + ax * side, y, z + az * side);
        const tint = new T.Color(color).multiplyScalar(tone);
        colors.push(tint.r, tint.g, tint.b);
      }
      if (nearBoatYard(x, z, 4.6)) continue;
      // Low stones sit partly under the water. Leave gaps between outcrops,
      // especially along the timber walk and at the launch.
      if (patch < -0.17 && random() < 0.74) {
        const r = 0.17 + 0.34 * random();
        c.add(
          round,
          x + nx * 0.06,
          0.018,
          z + nz * 0.06,
          r,
          0.08 + 0.25 * r,
          r * 0.72,
          stone[i % stone.length]!,
          Math.atan2(-nx, nz) + 0.4 * random(),
          0.17 * random(),
        );
      }
      if (patch < 0.51 || onLakeWalk(x, z)) continue;
      const bed = tuft(x, z),
        px = x - bed.x,
        pz = z - bed.z;
      const scale = 0.22 + random() * 0.53;
      for (let k = 0; k < (c.high ? 13 : 6); k++) {
        const angle = random() * Math.PI * 2,
          d = 0.07 + random() * 0.41;
        const sx = px + Math.sin(angle) * d,
          sz = pz + Math.cos(angle) * d;
        const len = scale * (0.48 + random() * 0.65);
        bed.form.leaf(
          grass[k % grass.length]!,
          [sx, -0.049, sz],
          [sx + 0.56 * d * Math.sin(angle), len, sz + 0.56 * d * Math.cos(angle)],
          0.024 + 0.023 * random(),
          angle * 0.57,
        );
      }
      if (patch > 1.02 && z < -399)
        for (let k = 0; k < (c.high ? 11 : 5); k++) {
          const side = -0.48 - random() * 1.84,
            shift = random() * 2 - 1;
          const cx = x + nx * side + nz * shift,
            cz = z + nz * side - nx * shift;
          if (!inside(reservoir, cx, cz)) continue;
          const yaw = 6.28 * random(),
            r = 0.075 + random() * 0.095;
          const dx = r * Math.cos(yaw),
            dz = r * Math.sin(yaw);
          const y = water + 0.017 + random() * 0.017;
          bed.form.leaf(
            pads[k % 3]!,
            [cx - bed.x - dx, y, cz - bed.z - dz],
            [cx - bed.x + dx, y, cz - bed.z + dz],
            r * 0.83,
          );
        }
    }
  }
  const count = vertices.length / 3;
  for (let i = 0; i < count; i += 5)
    for (let j = 0; j < 4; j++) {
      const a = i + j,
        b = ((i + 5) % count) + j;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const soil = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  soil.position.y = lakeLevel;
  soil.receiveShadow = soil.userData.ground = true;
  soil.name = "思源谷 · 水岸";
  c.scene.add(soil);
  for (const { form, x, z } of beds.values()) {
    const plants = form.mesh("思源谷 · 岸草与浮叶", [x, lakeLevel, z]);
    plants.castShadow = false;
    c.scene.add(detailRange(plants, c.high ? 118 : 82));
  }
  c.base = base;
  c.seed = seed;
}
